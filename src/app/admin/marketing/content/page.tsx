import { db } from "@/db/client";
import { contentPages, categories, countries, suppliers } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import GenerateContentForm from "@/components/GenerateContentForm";
import ContentDraftRow from "@/components/ContentDraftRow";
import ManualContentForm from "@/components/ManualContentForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Content drafts" };

export default async function AdminContentPage({ searchParams }: { searchParams: { status?: string } }) {
  const rows = await db
    .select()
    .from(contentPages)
    .where(searchParams.status ? eq(contentPages.status, searchParams.status) : undefined)
    .orderBy(desc(contentPages.createdAt))
    .limit(100);

  const [cats, countryList, supplierList] = await Promise.all([
    db.select({ id: categories.id, name: categories.name }).from(categories),
    db.select({ id: countries.id, name: countries.name }).from(countries),
    db.select({ id: suppliers.id, name: suppliers.businessName }).from(suppliers).limit(200),
  ]);

  return (
    <div>
      <h1 className="section-heading">Content &amp; SEO drafts</h1>
      <p className="mt-2 text-sm text-charcoal-600">Generated from real directory data. Nothing publishes without your approval.</p>

      <div className="mt-6 space-y-3">
        <GenerateContentForm categories={cats} countries={countryList} suppliers={supplierList} />
        <ManualContentForm />
      </div>

      <div className="mt-6 space-y-3">
        {rows.map((page) => (
          <ContentDraftRow key={page.id} page={page} />
        ))}
        {rows.length === 0 && <p className="text-charcoal-500">No content drafts yet — generate one above.</p>}
      </div>
    </div>
  );
}
