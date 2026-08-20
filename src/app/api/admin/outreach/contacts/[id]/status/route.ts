import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { campaignContacts, campaignEvents } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { addToSuppressionList } from "@/lib/email/provider";
import { z } from "zod";

const schema = z.object({ status: z.enum(["replied", "registered", "opted_out", "not_interested"]) });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  const [contact] = await db.select().from(campaignContacts).where(eq(campaignContacts.id, params.id)).limit(1);
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.update(campaignContacts).set({ status: parsed.data.status, nextSendAt: null, updatedAt: new Date() }).where(eq(campaignContacts.id, params.id));
  await db.insert(campaignEvents).values({ campaignId: contact.campaignId, contactId: contact.id, type: parsed.data.status });

  if (parsed.data.status === "opted_out" && contact.email) {
    await addToSuppressionList(contact.email, "unsubscribed");
  }

  return NextResponse.json({ ok: true });
}
