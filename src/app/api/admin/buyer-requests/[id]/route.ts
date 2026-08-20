import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { buyerRequests } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { BUYER_REQUEST_STATUSES } from "@/lib/constants";
import { z } from "zod";

const schema = z.object({
  status: z.enum(BUYER_REQUEST_STATUSES).optional(),
  internalNotes: z.string().optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  await db.update(buyerRequests).set({ ...parsed.data, updatedAt: new Date() }).where(eq(buyerRequests.id, params.id));
  await logAudit({ actorUserId: admin.id, action: "buyer_request.update", entityType: "buyer_request", entityId: params.id, meta: parsed.data });

  return NextResponse.json({ ok: true });
}
