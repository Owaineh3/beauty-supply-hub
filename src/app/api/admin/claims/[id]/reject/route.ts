import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { supplierClaims } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({ reason: z.string().optional() });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  const reason = parsed.success ? parsed.data.reason : undefined;

  await db
    .update(supplierClaims)
    .set({ status: "rejected", internalReason: reason, reviewedByUserId: admin.id, reviewedAt: new Date() })
    .where(eq(supplierClaims.id, params.id));

  await logAudit({ actorUserId: admin.id, action: "claim.reject", entityType: "supplier_claim", entityId: params.id, meta: { reason } });

  return NextResponse.json({ ok: true });
}
