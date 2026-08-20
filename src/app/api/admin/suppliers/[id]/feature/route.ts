import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { suppliers, featuredPlacements } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { createCharge } from "@/lib/payments/provider";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({ days: z.coerce.number().int().positive().default(30), amountCents: z.coerce.number().int().min(0).default(0) });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, params.id)).limit(1);
  if (!supplier) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const payment = await createCharge({
    supplierId: params.id,
    userId: supplier.ownerUserId || undefined,
    type: "featured_listing",
    amountCents: parsed.data.amountCents,
  });

  const endDate = new Date(Date.now() + parsed.data.days * 24 * 60 * 60 * 1000);

  await db.insert(featuredPlacements).values({
    supplierId: params.id,
    paymentId: payment.id,
    endDate,
    status: "active",
  });

  await db.update(suppliers).set({ isFeatured: true, featuredUntil: endDate, status: "featured", updatedAt: new Date() }).where(eq(suppliers.id, params.id));

  await logAudit({ actorUserId: user.id, action: "supplier.feature", entityType: "supplier", entityId: params.id, meta: { days: parsed.data.days, testMode: payment.testMode } });

  return NextResponse.json({ ok: true, testMode: payment.testMode });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const user = await requireRole("admin");
  await db.update(suppliers).set({ isFeatured: false, featuredUntil: null, updatedAt: new Date() }).where(eq(suppliers.id, params.id));
  await logAudit({ actorUserId: user.id, action: "supplier.unfeature", entityType: "supplier", entityId: params.id });
  return NextResponse.json({ ok: true });
}
