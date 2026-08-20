import { db } from "@/db/client";
import { categories, countries, regions } from "@/db/schema";
import { eq } from "drizzle-orm";
import SupplierCard from "@/components/SupplierCard";
import { searchSuppliers, type SupplierSort } from "@/lib/queries/suppliers";
import { SUPPLIER_TYPES, SUPPLIER_TYPE_LABELS } from "@/lib/constants";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata = { title: "Browse suppliers" };

function bool(v?: string) {
  return v === "1" || v === "true";
}

export default async function SuppliersPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const [cats, countryList, regionList] = await Promise.all([
    db.select().from(categories).where(eq(categories.isActive, true)).orderBy(categories.sortOrder),
    db.select().from(countries).orderBy(countries.name),
    db.select().from(regions).orderBy(regions.name),
  ]);

  const categoryId = cats.find((c) => c.slug === searchParams.category)?.id || searchParams.categoryId;
  const countryId = countryList.find((c) => c.code === searchParams.country)?.id || searchParams.countryId;

  const filters = {
    q: searchParams.q,
    categoryId,
    countryId,
    regionId: searchParams.regionId,
    supplierType: searchParams.type,
    privateLabel: bool(searchParams.privateLabel),
    whiteLabel: bool(searchParams.whiteLabel),
    customFormulation: bool(searchParams.customFormulation),
    sampleAvailable: bool(searchParams.sampleAvailable),
    hasCatalogue: bool(searchParams.hasCatalogue),
    verifiedOnly: bool(searchParams.verified),
    featuredOnly: bool(searchParams.featured),
    maxMoq: searchParams.maxMoq ? Number(searchParams.maxMoq) : undefined,
  };
  const sort = (searchParams.sort as SupplierSort) || "relevance";
  const page = searchParams.page ? Number(searchParams.page) : 1;

  const { results, total } = await searchSuppliers(filters, sort, { page, pageSize: 20 });
  const totalPages = Math.max(1, Math.ceil(total / 20));

  const paramsWithout = (key: string) => {
    const p = new URLSearchParams(searchParams as Record<string, string>);
    p.delete(key);
    return p;
  };

  return (
    <div className="container-page py-10">
      <div className="flex flex-col gap-2">
        <h1 className="section-heading">Browse suppliers</h1>
        <p className="text-charcoal-600">{total} supplier{total === 1 ? "" : "s"} match your filters.</p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[280px_1fr]">
        <form method="get" className="card h-fit space-y-5 p-5">
          <div>
            <label className="label">Search</label>
            <input name="q" defaultValue={searchParams.q || ""} placeholder="Products, brands, keywords" className="input" />
          </div>
          <div>
            <label className="label">Category</label>
            <select name="category" defaultValue={searchParams.category || ""} className="input">
              <option value="">All categories</option>
              {cats.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Country</label>
            <select name="country" defaultValue={searchParams.country || ""} className="input">
              <option value="">All countries</option>
              {countryList.map((c) => (
                <option key={c.id} value={c.code}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Shipping region</label>
            <select name="regionId" defaultValue={searchParams.regionId || ""} className="input">
              <option value="">Any region</option>
              {regionList.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Supplier type</label>
            <select name="type" defaultValue={searchParams.type || ""} className="input">
              <option value="">Any type</option>
              {SUPPLIER_TYPES.map((t) => (
                <option key={t} value={t}>{SUPPLIER_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Max minimum order qty</label>
            <input name="maxMoq" type="number" min={1} defaultValue={searchParams.maxMoq || ""} className="input" placeholder="e.g. 500" />
          </div>
          <div className="space-y-2">
            {[
              ["privateLabel", "Private label available"],
              ["whiteLabel", "White label available"],
              ["customFormulation", "Custom formulation"],
              ["sampleAvailable", "Samples available"],
              ["hasCatalogue", "Catalogue available"],
              ["verified", "Verified only"],
              ["featured", "Featured only"],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-charcoal-700">
                <input type="checkbox" name={key} value="1" defaultChecked={bool(searchParams[key])} className="h-4 w-4 rounded border-charcoal-700/30" />
                {label}
              </label>
            ))}
          </div>
          <div>
            <label className="label">Sort by</label>
            <select name="sort" defaultValue={sort} className="input">
              <option value="relevance">Relevance</option>
              <option value="recently_checked">Recently checked</option>
              <option value="profile_completeness">Profile completeness</option>
              <option value="response_rate">Response rate</option>
              <option value="lowest_moq">Lowest minimum order</option>
              <option value="featured">Featured suppliers</option>
            </select>
          </div>
          <button type="submit" className="btn-primary w-full">Apply filters</button>
          <Link href="/suppliers" className="block text-center text-sm text-charcoal-500 hover:text-charcoal-700">Clear all</Link>
        </form>

        <div>
          {results.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="text-lg font-semibold text-charcoal-900">No suppliers match yet</p>
              <p className="mt-2 text-charcoal-600">
                Try widening your filters, or submit a sourcing request and we'll research suppliers for you.
              </p>
              <Link href="/sourcing-request" className="btn-primary mt-5 inline-flex">Submit a sourcing request</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((row) => (
                <SupplierCard key={row.supplier.id} supplier={row.supplier} countryName={row.countryName} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              {Array.from({ length: totalPages }).map((_, i) => {
                const p = new URLSearchParams(searchParams as Record<string, string>);
                p.set("page", String(i + 1));
                return (
                  <Link
                    key={i}
                    href={`/suppliers?${p.toString()}`}
                    className={`rounded-lg px-3 py-1.5 text-sm ${page === i + 1 ? "bg-accent-500 text-white" : "text-charcoal-600 hover:bg-cream-200"}`}
                  >
                    {i + 1}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
