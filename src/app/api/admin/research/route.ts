import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { researchQueueItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { fetchPublicPage, extractSupplierProfile } from "@/lib/research";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({
  inputType: z.enum(["url", "search"]),
  inputUrl: z.string().optional(),
  searchTerms: z.string().optional(),
  countryHint: z.string().optional(),
  categoryHint: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const data = parsed.data;

  const [item] = await db
    .insert(researchQueueItems)
    .values({
      requestedByUserId: user.id,
      inputType: data.inputType,
      inputUrl: data.inputUrl,
      searchTerms: data.searchTerms,
      countryHint: data.countryHint,
      categoryHint: data.categoryHint,
      status: "queued",
    })
    .returning();

  // "search" inputType has no single page to fetch — the admin is queuing a
  // category/country research task to work manually or via Claude's own
  // browsing, so we leave it queued rather than pretending to crawl results.
  if (data.inputType !== "url" || !data.inputUrl) {
    await db.update(researchQueueItems).set({ status: "needs_review" }).where(eq(researchQueueItems.id, item.id));
    await logAudit({ actorUserId: user.id, action: "research.queue", entityType: "research_queue_item", entityId: item.id });
    return NextResponse.json({ ok: true, id: item.id });
  }

  const page = await fetchPublicPage(data.inputUrl);
  if (!page.ok || !page.text || !page.html) {
    await db
      .update(researchQueueItems)
      .set({ status: "failed", errorMessage: page.error, sourceUrl: data.inputUrl, researchDate: new Date() })
      .where(eq(researchQueueItems.id, item.id));
    return NextResponse.json({ ok: true, id: item.id, error: page.error });
  }

  const result = await extractSupplierProfile({ url: data.inputUrl, text: page.text, html: page.html });

  await db
    .update(researchQueueItems)
    .set({
      status: result.ok ? "researched" : "needs_review",
      extracted: result.extracted ? JSON.stringify(result.extracted) : undefined,
      confidenceScores: result.confidenceScores ? JSON.stringify(result.confidenceScores) : undefined,
      rawExcerpt: result.rawExcerpt,
      sourceUrl: data.inputUrl,
      researchDate: new Date(),
      errorMessage: result.error,
    })
    .where(eq(researchQueueItems.id, item.id));

  await logAudit({ actorUserId: user.id, action: "research.run", entityType: "research_queue_item", entityId: item.id, meta: { usedAi: result.usedAi } });

  return NextResponse.json({ ok: true, id: item.id });
}
