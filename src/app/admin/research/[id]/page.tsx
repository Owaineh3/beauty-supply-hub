import { db } from "@/db/client";
import { researchQueueItems, categories, regions, countries } from "@/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import ResearchReviewForm from "@/components/ResearchReviewForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Review research" };

export default async function AdminResearchDetailPage({ params }: { params: { id: string } }) {
  const [item] = await db.select().from(researchQueueItems).where(eq(researchQueueItems.id, params.id)).limit(1);
  if (!item) notFound();

  const [cats, regionList, countryList] = await Promise.all([
    db.select().from(categories),
    db.select().from(regions),
    db.select().from(countries),
  ]);

  let extracted: Record<string, any> = {};
  try {
    extracted = item.extracted ? JSON.parse(item.extracted) : {};
  } catch {}
  let confidence: Record<string, number> = {};
  try {
    confidence = item.confidenceScores ? JSON.parse(item.confidenceScores) : {};
  } catch {}

  return (
    <div>
      <h1 className="section-heading">Review research result</h1>
      <p className="mt-2 text-sm text-charcoal-600">
        Source: {item.sourceUrl || item.inputUrl || item.searchTerms || "—"} · Researched {item.researchDate ? new Date(item.researchDate).toLocaleString() : "not yet"}
      </p>
      {item.errorMessage && <p className="mt-2 text-sm text-amber-700">Note: {item.errorMessage}</p>}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <ResearchReviewForm itemId={item.id} extracted={extracted} confidence={confidence} categories={cats} regions={regionList} countries={countryList} />

        {item.rawExcerpt && (
          <div className="card h-fit p-5">
            <p className="text-sm font-semibold text-charcoal-900">Original page text (excerpt)</p>
            <p className="mt-2 max-h-[600px] overflow-y-auto whitespace-pre-wrap text-xs text-charcoal-600">{item.rawExcerpt}</p>
          </div>
        )}
      </div>
    </div>
  );
}
