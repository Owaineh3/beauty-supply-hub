import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { researchQueueItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await requireRole("admin");
  const body = await req.json().catch(() => ({}));
  await db.update(researchQueueItems).set({ status: "rejected", adminNotes: body?.reason, updatedAt: new Date() }).where(eq(researchQueueItems.id, params.id));
  await logAudit({ actorUserId: user.id, action: "research.reject", entityType: "research_queue_item", entityId: params.id });
  return NextResponse.json({ ok: true });
}
