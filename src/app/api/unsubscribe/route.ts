import { NextResponse } from "next/server";
import { z } from "zod";
import { addToSuppressionList } from "@/lib/email/provider";
import { db } from "@/db/client";
import { newsletterSubscribers } from "@/db/schema";
import { eq } from "drizzle-orm";

const schema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid email" }, { status: 400 });

  const email = parsed.data.email.toLowerCase().trim();
  await addToSuppressionList(email, "unsubscribed");
  await db.update(newsletterSubscribers).set({ unsubscribedAt: new Date() }).where(eq(newsletterSubscribers.email, email));

  return NextResponse.json({ ok: true });
}
