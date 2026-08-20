import type { MetadataRoute } from "next";
import { db } from "@/db/client";
import { suppliers, categories, countries, contentPages } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { PUBLIC_SUPPLIER_STATUSES } from "@/lib/constants";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.PUBLIC_APP_URL || "http://localhost:3000";

  const staticPages = [
    "", "suppliers", "how-it-works", "for-buyers", "for-suppliers", "pricing", "about", "contact",
    "sourcing-request", "claim", "privacy", "terms",
  ].map((p) => ({ url: `${base}/${p}`, lastModified: new Date() }));

  const [supplierRows, categoryRows, countryRows, publishedContent] = await Promise.all([
    db.select({ slug: suppliers.slug, updatedAt: suppliers.updatedAt }).from(suppliers).where(inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES)),
    db.select({ slug: categories.slug }).from(categories).where(eq(categories.isActive, true)),
    db.select({ code: countries.code }).from(countries),
    db.select({ slug: contentPages.slug, updatedAt: contentPages.updatedAt }).from(contentPages).where(eq(contentPages.status, "published")),
  ]);

  return [
    ...staticPages,
    ...supplierRows.map((s) => ({ url: `${base}/suppliers/${s.slug}`, lastModified: s.updatedAt })),
    ...categoryRows.map((c) => ({ url: `${base}/categories/${c.slug}` })),
    ...countryRows.map((c) => ({ url: `${base}/countries/${c.code.toLowerCase()}` })),
    ...publishedContent.map((p) => ({ url: `${base}/content/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
