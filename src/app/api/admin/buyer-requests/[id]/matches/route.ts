import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { matches, suppliers } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({ supplierId: z.string().min(1) });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, parsed.data.supplierId)).limit(1);
  if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

  await db
    .insert(matches)
    .values({
      buyerRequestId: params.id,
      supplierId: parsed.data.supplierId,
      score: 0,
      reasons: JSON.stringify([{ factor: "Manually added", weight: 0, points: 0, explanation: "Added directly by an admin." }]),
      source: "manual",
      status: "sent",
      notifiedAt: new Date(),
    })
    .onConflictDoNothing();

  await db.update(suppliers).set({ leadsReceived: supplier.leadsReceived + 1 }).where(eq(suppliers.id, parsed.data.supplierId));

  await logAudit({ actorUserId: admin.id, action: "match.add_manual", entityType: "buyer_request", entityId: params.id, meta: { supplierId: parsed.data.supplierId } });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const admin = await requireRole("admin");
  const { supplierId } = await req.json().catch(() => ({}));
  if (!supplierId) return NextResponse.json({ error: "supplierId required" }, { status: 400 });

  await db.delete(matches).where(and(eq(matches.buyerRequestId, params.id), eq(matches.supplierId, supplierId)));
  await logAudit({ actorUserId: admin.id, action: "match.remove", entityType: "buyer_request", entityId: params.id, meta: { supplierId } });

  return NextResponse.json({ ok: true });
}
