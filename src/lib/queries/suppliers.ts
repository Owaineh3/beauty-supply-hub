import { db } from "@/db/client";
import {
  suppliers,
  supplierCategories,
  supplierShippingRegions,
  categories,
  countries,
  regions,
  brands,
} from "@/db/schema";
import { and, eq, inArray, like, or, sql, desc, asc } from "drizzle-orm";
import { PUBLIC_SUPPLIER_STATUSES, VERIFIED_SUPPLIER_STATUSES } from "@/lib/constants";

export type SupplierFilters = {
  q?: string;
  countryId?: string;
  regionId?: string; // shipping region
  categoryId?: string;
  supplierType?: string;
  privateLabel?: boolean;
  whiteLabel?: boolean;
  customFormulation?: boolean;
  sampleAvailable?: boolean;
  maxMoq?: number;
  hasCatalogue?: boolean;
  verifiedOnly?: boolean;
  featuredOnly?: boolean;
};

export type SupplierSort =
  | "relevance"
  | "recently_checked"
  | "profile_completeness"
  | "response_rate"
  | "lowest_moq"
  | "featured";

export async function searchSuppliers(filters: SupplierFilters, sort: SupplierSort = "relevance", opts: { page?: number; pageSize?: number } = {}) {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 20;

  const conditions = [inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES)];

  if (filters.countryId) conditions.push(eq(suppliers.countryId, filters.countryId));
  if (filters.supplierType) conditions.push(eq(suppliers.supplierType, filters.supplierType));
  if (filters.privateLabel) conditions.push(eq(suppliers.privateLabelAvailable, true));
  if (filters.whiteLabel) conditions.push(eq(suppliers.whiteLabelAvailable, true));
  if (filters.customFormulation) conditions.push(eq(suppliers.customFormulationAvailable, true));
  if (filters.sampleAvailable) conditions.push(eq(suppliers.sampleAvailable, true));
  if (filters.hasCatalogue) conditions.push(sql`${suppliers.catalogueUrl} is not null and ${suppliers.catalogueUrl} != ''`);
  if (filters.featuredOnly) conditions.push(eq(suppliers.isFeatured, true));
  if (filters.verifiedOnly) conditions.push(inArray(suppliers.status, VERIFIED_SUPPLIER_STATUSES));
  if (filters.maxMoq != null) conditions.push(sql`${suppliers.minOrderQuantity} is not null and ${suppliers.minOrderQuantity} <= ${filters.maxMoq}`);

  if (filters.q) {
    const like_ = `%${filters.q.toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${suppliers.businessName})`, like_),
        like(sql`lower(${suppliers.description})`, like_),
        like(sql`lower(${suppliers.productKeywords})`, like_)
      )!
    );
  }

  let candidateIds: string[] | null = null;
  if (filters.categoryId) {
    const rows = await db.select({ id: supplierCategories.supplierId }).from(supplierCategories).where(eq(supplierCategories.categoryId, filters.categoryId));
    candidateIds = rows.map((r) => r.id);
    if (candidateIds.length === 0) return { results: [], total: 0 };
    conditions.push(inArray(suppliers.id, candidateIds));
  }

  if (filters.regionId) {
    const rows = await db.select({ id: supplierShippingRegions.supplierId }).from(supplierShippingRegions).where(eq(supplierShippingRegions.regionId, filters.regionId));
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return { results: [], total: 0 };
    conditions.push(inArray(suppliers.id, ids));
  }

  const orderBy = (() => {
    switch (sort) {
      case "recently_checked":
        return sql`case when ${suppliers.lastCheckedAt} is null then 1 else 0 end asc, ${suppliers.lastCheckedAt} desc`;
      case "profile_completeness":
        return desc(suppliers.profileCompleteness);
      case "response_rate":
        return sql`case when ${suppliers.responseRate} is null then 1 else 0 end asc, ${suppliers.responseRate} desc`;
      case "lowest_moq":
        // SQLite sorts NULLs FIRST on ASC, so the flagship "accepts small
        // orders" sort previously led with every supplier that never
        // disclosed an MOQ, burying the genuinely low-MOQ ones. Push
        // undisclosed values last explicitly — this also survives the
        // Postgres port, where the NULL default is the opposite.
        return sql`case when ${suppliers.minOrderQuantity} is null then 1 else 0 end asc, ${suppliers.minOrderQuantity} asc`;
      case "featured":
        return desc(suppliers.isFeatured);
      case "relevance":
      default:
        // Relevance proxy: featured first, then completeness, then recency —
        // meaningful even with a small catalog and no full-text ranking yet.
        return desc(suppliers.isFeatured);
    }
  })();

  const whereClause = and(...conditions);

  const [rows, countRows] = await Promise.all([
    db
      .select({
        supplier: suppliers,
        countryName: countries.name,
      })
      .from(suppliers)
      .leftJoin(countries, eq(suppliers.countryId, countries.id))
      .where(whereClause)
      .orderBy(orderBy, desc(suppliers.profileCompleteness))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)` }).from(suppliers).where(whereClause),
  ]);

  return { results: rows, total: countRows[0]?.count ?? 0 };
}

/**
 * Fetch a supplier for public display.
 *
 * `includeNonPublic` exists for admin previews only. Without the status
 * filter, draft, suspended and archived listings were fully readable by
 * direct URL — including a listing suspended after an inaccuracy report, and
 * the losing side of a merge. Slugs are derived from the business name, so
 * they are guessable.
 */
export async function getSupplierBySlug(slug: string, opts?: { includeNonPublic?: boolean }) {
  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.slug, slug)).limit(1);
  if (!supplier) return null;
  if (!opts?.includeNonPublic && !PUBLIC_SUPPLIER_STATUSES.includes(supplier.status as any)) return null;

  const [cats, brandRows, shipRegions, country] = await Promise.all([
    db
      .select({ id: categories.id, name: categories.name, slug: categories.slug })
      .from(supplierCategories)
      .innerJoin(categories, eq(supplierCategories.categoryId, categories.id))
      .where(eq(supplierCategories.supplierId, supplier.id)),
    db.select().from(brands).where(eq(brands.supplierId, supplier.id)),
    db
      .select({ id: regions.id, name: regions.name, slug: regions.slug })
      .from(supplierShippingRegions)
      .innerJoin(regions, eq(supplierShippingRegions.regionId, regions.id))
      .where(eq(supplierShippingRegions.supplierId, supplier.id)),
    supplier.countryId ? db.select().from(countries).where(eq(countries.id, supplier.countryId)).limit(1) : Promise.resolve([]),
  ]);

  return {
    supplier,
    categories: cats,
    brands: brandRows,
    shippingRegions: shipRegions,
    country: country[0] || null,
  };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}
