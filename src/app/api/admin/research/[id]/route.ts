import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { researchQueueItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { z } from "zod";

const patchSchema = z.object({
  extracted: z.record(z.any()).optional(),
  adminNotes: z.string().optional(),
  status: z.enum(["saved_for_later", "needs_review"]).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  await requireRole("admin");
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  await db
    .update(researchQueueItems)
    .set({
      ...(parsed.data.extracted ? { extracted: JSON.stringify(parsed.data.extracted) } : {}),
      ...(parsed.data.adminNotes !== undefined ? { adminNotes: parsed.data.adminNotes } : {}),
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      updatedAt: new Date(),
    })
    .where(eq(researchQueueItems.id, params.id));

  return NextResponse.json({ ok: true });
}
