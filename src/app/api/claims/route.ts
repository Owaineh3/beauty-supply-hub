import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { supplierClaims } from "@/db/schema";
import { claimSchema } from "@/lib/validation/schemas";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";
import { getSession } from "@/lib/session";
import { notifyAdmin } from "@/lib/notify";

export async function POST(req: Request) {
  const { allowed } = checkRateLimit(rateLimitKeyFromRequest(req, "claim"), { limit: 5, windowMs: 10 * 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const parsed = claimSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the form for errors." }, { status: 400 });

  const session = await getSession();
  const [claim] = await db
    .insert(supplierClaims)
    .values({
      supplierId: parsed.data.supplierId,
      userId: session?.user?.id,
      contactName: parsed.data.contactName,
      contactEmail: parsed.data.contactEmail,
      contactPhone: parsed.data.contactPhone || undefined,
      role: parsed.data.role || undefined,
      proofDetails: parsed.data.proofDetails || undefined,
      status: "pending",
    })
    .returning();

  await notifyAdmin({
    type: "claim_submitted",
    title: `New claim request from ${parsed.data.contactName}`,
    link: `/admin/claims/${claim.id}`,
  });

  return NextResponse.json({ ok: true, id: claim.id });
}
