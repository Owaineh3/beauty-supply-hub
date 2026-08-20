import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { contentPages } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const patchSchema = z.object({
  title: z.string().optional(),
  body: z.string().optional(),
  seoTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  action: z.enum(["approve", "publish", "unpublish", "reject"]).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const admin = await requireRole("admin");
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });
  const { action, ...fields } = parsed.data;

  const updates: Record<string, unknown> = { ...fields, updatedAt: new Date() };
  if (action === "approve") {
    updates.status = "approved";
    updates.approvedByUserId = admin.id;
    updates.approvedAt = new Date();
  } else if (action === "publish") {
    updates.status = "published";
    updates.publishedAt = new Date();
  } else if (action === "unpublish" || action === "reject") {
    updates.status = "draft";
  }

  await db.update(contentPages).set(updates).where(eq(contentPages.id, params.id));
  await logAudit({ actorUserId: admin.id, action: `content.${action || "edit"}`, entityType: "content_page", entityId: params.id });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const admin = await requireRole("admin");
  await db.delete(contentPages).where(eq(contentPages.id, params.id));
  await logAudit({ actorUserId: admin.id, action: "content.delete", entityType: "content_page", entityId: params.id });
  return NextResponse.json({ ok: true });
}
