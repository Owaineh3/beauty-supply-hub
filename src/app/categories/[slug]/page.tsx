import { db } from "@/db/client";
import { categories, contentPages } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { searchSuppliers } from "@/lib/queries/suppliers";
import SupplierCard from "@/components/SupplierCard";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const [category] = await db.select().from(categories).where(eq(categories.slug, params.slug)).limit(1);
  if (!category) return {};
  return { title: `${category.name} suppliers`, description: `Low-MOQ ${category.name.toLowerCase()} suppliers for new beauty brands.` };
}

export default async function CategoryPage({ params }: { params: { slug: string } }) {
  const [category] = await db.select().from(categories).where(eq(categories.slug, params.slug)).limit(1);
  if (!category) notFound();

  const [{ results }, [page]] = await Promise.all([
    searchSuppliers({ categoryId: category.id }, "relevance", { pageSize: 24 }),
    db
      .select()
      .from(contentPages)
      .where(and(eq(contentPages.relatedCategoryId, category.id), eq(contentPages.status, "published"), eq(contentPages.type, "category_page")))
      .limit(1),
  ]);

  return (
    <div className="container-page py-10">
      <h1 className="section-heading">{category.name} suppliers</h1>
      {category.description && <p className="mt-3 max-w-2xl text-charcoal-600">{category.description}</p>}

      {page && (
        <article className="card mt-6 max-w-3xl p-6 text-sm leading-relaxed text-charcoal-700 whitespace-pre-wrap">{page.body}</article>
      )}

      <div className="mt-8">
        {results.length === 0 ? (
          <p className="text-charcoal-600">No suppliers listed in this category yet.</p>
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
