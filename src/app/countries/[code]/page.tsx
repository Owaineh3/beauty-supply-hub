import { db } from "@/db/client";
import { countries, contentPages } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { searchSuppliers } from "@/lib/queries/suppliers";
import SupplierCard from "@/components/SupplierCard";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { code: string } }): Promise<Metadata> {
  const [country] = await db.select().from(countries).where(eq(countries.code, params.code.toUpperCase())).limit(1);
  if (!country) return {};
  return { title: `Beauty suppliers in ${country.name}`, description: `Low-MOQ private-label skincare and haircare suppliers based in ${country.name}.` };
}

export default async function CountryPage({ params }: { params: { code: string } }) {
  const [country] = await db.select().from(countries).where(eq(countries.code, params.code.toUpperCase())).limit(1);
  if (!country) notFound();

  const [{ results }, [page]] = await Promise.all([
    searchSuppliers({ countryId: country.id }, "relevance", { pageSize: 24 }),
    db
      .select()
      .from(contentPages)
      .where(and(eq(contentPages.relatedCountryId, country.id), eq(contentPages.status, "published"), eq(contentPages.type, "country_page")))
      .limit(1),
  ]);

  return (
    <div className="container-page py-10">
      <h1 className="section-heading">Beauty suppliers in {country.name}</h1>

      {page && (
        <article className="card mt-6 max-w-3xl p-6 text-sm leading-relaxed text-charcoal-700 whitespace-pre-wrap">{page.body}</article>
      )}

      <div className="mt-8">
        {results.length === 0 ? (
          <p className="text-charcoal-600">No suppliers listed in {country.name} yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((row) => (
              <SupplierCard key={row.supplier.id} supplier={row.supplier} countryName={row.countryName} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
