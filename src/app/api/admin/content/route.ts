import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { contentPages } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/queries/suppliers";
import { eq } from "drizzle-orm";
import { CONTENT_TYPES } from "@/lib/constants";
import { z } from "zod";

const schema = z.object({
  type: z.enum(CONTENT_TYPES),
  title: z.string().min(3),
  body: z.string().min(20),
  seoTitle: z.string().optional(),
  metaDescription: z.string().optional(),
});

async function uniqueSlug(base: string): Promise<string> {
  let slug = slugify(base) || `page-${Date.now()}`;
  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const candidate = attempt === 0 ? slug : `${slug}-${attempt}`;
    const [existing] = await db.select({ id: contentPages.id }).from(contentPages).where(eq(contentPages.slug, candidate)).limit(1);
    if (!existing) return candidate;
    attempt += 1;
  }
}

export async function POST(req: Request) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the form for errors." }, { status: 400 });

  const slug = await uniqueSlug(parsed.data.title);
  const [page] = await db
    .insert(contentPages)
    .values({ ...parsed.data, slug, status: "draft" })
    .returning();

  await logAudit({ actorUserId: admin.id, action: "content.create_manual", entityType: "content_page", entityId: page.id });

  return NextResponse.json({ ok: true, id: page.id });
}
