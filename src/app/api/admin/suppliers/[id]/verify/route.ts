import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { suppliers, verificationEvents } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({
  type: z.enum(["contact_verified", "business_verified", "rechecked", "flagged"]),
  notes: z.string().optional(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  await db.insert(verificationEvents).values({
    supplierId: params.id,
    type: parsed.data.type,
    notes: parsed.data.notes,
    performedByUserId: user.id,
  });

  const statusMap: Record<string, string> = {
    contact_verified: "contact_verified",
    business_verified: "business_verified",
    rechecked: "recently_verified",
  };
  const newStatus = statusMap[parsed.data.type];

  await db
    .update(suppliers)
    .set({
      ...(newStatus ? { status: newStatus } : {}),
      lastCheckedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(suppliers.id, params.id));

  await logAudit({ actorUserId: user.id, action: `supplier.${parsed.data.type}`, entityType: "supplier", entityId: params.id, meta: { notes: parsed.data.notes } });

  return NextResponse.json({ ok: true });
}
