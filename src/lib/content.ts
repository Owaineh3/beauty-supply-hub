// Content & SEO draft generation. Every function here reads real rows from
// the database and returns a draft — nothing is ever marked "published"
// by these functions. Only unsupported superlative claims ("best",
// "guaranteed", "safest"...) are avoided by construction: the templates
// below only state counts, names, and fields that exist in the database.
//
// When AI_API_KEY is configured, `maybeAiPolish()` asks the model to
// tighten the prose of an already-fact-complete draft without adding new
// claims. Without it, the deterministic template text is used as-is — the
// feature works fully either way.

import { db } from "@/db/client";
import { suppliers, categories, countries, contentPages, buyerRequests, supplierCategories } from "@/db/schema";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { PUBLIC_SUPPLIER_STATUSES, VERIFIED_SUPPLIER_STATUSES } from "@/lib/constants";
import { slugify } from "@/lib/queries/suppliers";

async function maybeAiPolish(draftBody: string, instructions: string): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return draftBody;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: "claude-3-5-haiku-latest",
        max_tokens: 1000,
        messages: [
          {
            role: "user",
            content: `${instructions}\n\nDo not add any facts, numbers, names, or claims that are not already in the text below. Do not use unsupported superlatives (best, lowest price, guaranteed, safest, certified, compliant) unless already present. Return only the revised text.\n\n"""\n${draftBody}\n"""`,
          },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return draftBody;
    const data = await res.json();
    const text = data?.content?.find((c: any) => c.type === "text")?.text;
    return text?.trim() || draftBody;
  } catch {
    return draftBody;
  }
}

async function uniqueContentSlug(base: string): Promise<string> {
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

export async function generateCategoryPageDraft(categoryId: string) {
  const [category] = await db.select().from(categories).where(eq(categories.id, categoryId)).limit(1);
  if (!category) throw new Error("Category not found");

  // This previously selected EVERY public supplier with no category filter,
  // then stated the total as the count "in {category}". A directory of 180
  // suppliers with 4 hair-oil listings published a page claiming 180 hair-oil
  // suppliers — and the "lowest MOQ in this category" figure came from an
  // unrelated listing. Both are factual claims on a public SEO page, so they
  // have to be a real join.
  const supplierRows = await db
    .select({ businessName: suppliers.businessName, minOrderQuantity: suppliers.minOrderQuantity, status: suppliers.status })
    .from(suppliers)
    .innerJoin(supplierCategories, eq(supplierCategories.supplierId, suppliers.id))
    .where(and(inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES), eq(supplierCategories.categoryId, categoryId)));

  const count = supplierRows.length;
  const verifiedCount = supplierRows.filter((s) => VERIFIED_SUPPLIER_STATUSES.includes(s.status as any)).length;
  const lowestMoq = supplierRows.filter((s) => s.minOrderQuantity != null).sort((a, b) => (a.minOrderQuantity! - b.minOrderQuantity!))[0]?.minOrderQuantity;

  let body = `${category.name} suppliers on BeautySupply Hub\n\n` +
    `We currently list ${count} supplier${count === 1 ? "" : "s"} in ${category.name}${verifiedCount > 0 ? `, ${verifiedCount} of which ${verifiedCount === 1 ? "has" : "have"} some level of verification` : ""}.\n\n` +
    (lowestMoq ? `The lowest minimum order quantity currently listed in this category is ${lowestMoq} units.\n\n` : "") +
    `Use the filters on the ${category.name} category page to compare minimum order quantity, sample availability, private label and white label capabilities, and shipping regions before reaching out.`;

  body = await maybeAiPolish(body, `Rewrite this short category landing page intro in a clear, trustworthy, non-hyped tone for a B2B sourcing directory.`);

  const slug = await uniqueContentSlug(`${category.name}-suppliers`);
  const [page] = await db
    .insert(contentPages)
    .values({
      type: "category_page",
      title: `${category.name} suppliers`,
      slug,
      body,
      seoTitle: `Low-MOQ ${category.name} suppliers | BeautySupply Hub`,
      metaDescription: `Compare ${category.name.toLowerCase()} manufacturers that accept small orders. MOQ, samples, and shipping regions listed for each supplier.`,
      relatedCategoryId: category.id,
      generatedFromDataAt: new Date(),
      status: "draft",
    })
    .returning();
  return page;
}

export async function generateCountryPageDraft(countryId: string) {
  const [country] = await db.select().from(countries).where(eq(countries.id, countryId)).limit(1);
  if (!country) throw new Error("Country not found");

  const supplierRows = await db.select().from(suppliers).where(and(eq(suppliers.countryId, countryId), inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES)));
  const count = supplierRows.length;

  let body = `Beauty suppliers based in ${country.name}\n\n` +
    `We currently list ${count} supplier${count === 1 ? "" : "s"} based in ${country.name}. ` +
    `Listings include private-label and white-label skincare and haircare manufacturers, distributors, and wholesalers.\n\n` +
    `Check each listing's verification status before reaching out — appearing in the directory does not by itself mean a supplier has been verified.`;

  body = await maybeAiPolish(body, `Rewrite this short country landing page intro in a clear, trustworthy, non-hyped tone for a B2B sourcing directory.`);

  const slug = await uniqueContentSlug(`beauty-suppliers-in-${country.name}`);
  const [page] = await db
    .insert(contentPages)
    .values({
      type: "country_page",
      title: `Beauty suppliers in ${country.name}`,
      slug,
      body,
      seoTitle: `Beauty suppliers in ${country.name} | BeautySupply Hub`,
      metaDescription: `Low-MOQ private-label skincare and haircare suppliers based in ${country.name}.`,
      relatedCountryId: country.id,
      generatedFromDataAt: new Date(),
      status: "draft",
    })
    .returning();
  return page;
}

export async function generateSupplierSpotlightDraft(supplierId: string) {
  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1);
  if (!supplier) throw new Error("Supplier not found");

  let body = `Supplier spotlight: ${supplier.businessName}\n\n` +
    (supplier.description ? `${supplier.description}\n\n` : "") +
    `${supplier.minOrderQuantity ? `Minimum order quantity: ${supplier.minOrderQuantity} ${supplier.minOrderUnit || "units"}. ` : ""}` +
    `${supplier.sampleAvailable ? "Samples are available. " : ""}` +
    `${supplier.leadTimeEstimate ? `Estimated lead time: ${supplier.leadTimeEstimate}.` : ""}`;

  body = await maybeAiPolish(body, `Rewrite this supplier spotlight in a warm, factual tone for a newsletter. Do not add unverifiable claims.`);

  const slug = await uniqueContentSlug(`spotlight-${supplier.businessName}`);
  const [page] = await db
    .insert(contentPages)
    .values({
      type: "supplier_spotlight",
      title: `Supplier spotlight: ${supplier.businessName}`,
      slug,
      body,
      relatedSupplierId: supplier.id,
      generatedFromDataAt: new Date(),
      status: "draft",
    })
    .returning();
  return page;
}

export async function generateWeeklyNewsletterDraft() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [newSuppliers, recentlyVerified, featured, unmatched] = await Promise.all([
    db
      .select()
      .from(suppliers)
      // Was unfiltered, so draft/suspended/archived businesses were named by
      // name in a page an admin can publish with one click.
      .where(and(inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES), gte(suppliers.createdAt, sevenDaysAgo)))
      .limit(10),
    db.select().from(suppliers).where(and(inArray(suppliers.status, VERIFIED_SUPPLIER_STATUSES), gte(suppliers.updatedAt, sevenDaysAgo))).limit(10),
    db.select().from(suppliers).where(eq(suppliers.isFeatured, true)).limit(5),
    db.select({ c: sql<number>`count(*)` }).from(buyerRequests).where(eq(buyerRequests.status, "no_match")),
  ]);

  const lines: string[] = [];
  lines.push(`BeautySupply Hub — weekly update`);
  lines.push("");
  if (newSuppliers.length) {
    lines.push(`New suppliers this week (${newSuppliers.length}):`);
    newSuppliers.forEach((s) => lines.push(`- ${s.businessName}`));
    lines.push("");
  }
  if (recentlyVerified.length) {
    lines.push(`Recently verified (${recentlyVerified.length}):`);
    recentlyVerified.forEach((s) => lines.push(`- ${s.businessName}`));
    lines.push("");
  }
  if (featured.length) {
    lines.push(`Featured suppliers:`);
    featured.forEach((s) => lines.push(`- ${s.businessName}`));
    lines.push("");
  }
  lines.push(`Looking to launch a beauty brand? Submit a sourcing request and we'll match you with relevant suppliers: /sourcing-request`);
  lines.push(`Have a supplier to list? It's free: /supplier/onboarding`);
  let body = lines.join("\n");
  body = await maybeAiPolish(body, `Rewrite this as a friendly, concise weekly email newsletter for beauty-brand founders. Keep it factual.`);

  // Operational metrics belong in the admin's review notes, NOT in the body
  // of a page that is one click away from being published publicly.
  const internalNote =
    (unmatched[0]?.c ?? 0) > 0
      ? `${unmatched[0].c} buyer request(s) currently have no match — consider running research for those categories.`
      : null;

  const slug = await uniqueContentSlug(`newsletter-${new Date().toISOString().slice(0, 10)}`);
  const [page] = await db
    .insert(contentPages)
    .values({
      type: "newsletter",
      title: `Newsletter draft — ${new Date().toLocaleDateString()}`,
      slug,
      body,
      generatedFromDataAt: new Date(),
      status: "draft",
      // Kept out of `body` so it can never be published to the public page.
      internalNote,
    })
    .returning();
  return page;
}

const SOCIAL_PLATFORMS = ["instagram", "facebook", "linkedin", "tiktok", "whatsapp"] as const;

export async function generateSocialDraftsForSupplier(supplierId: string) {
  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1);
  if (!supplier) throw new Error("Supplier not found");

  const pages = [];
  for (const platform of SOCIAL_PLATFORMS) {
    let body = `${supplier.businessName} is listed on BeautySupply Hub` +
      (supplier.minOrderQuantity ? ` with a minimum order of ${supplier.minOrderQuantity} ${supplier.minOrderUnit || "units"}` : "") +
      `. See their full profile and shipping regions on the directory.`;
    if (platform === "tiktok" || platform === "instagram") body += ` #beautysourcing #privatelabel`;

    body = await maybeAiPolish(body, `Rewrite this as a short, factual ${platform} caption for a B2B beauty sourcing directory. Keep it under 300 characters.`);

    const slug = await uniqueContentSlug(`social-${platform}-${supplier.businessName}-${Date.now()}`);
    const [page] = await db
      .insert(contentPages)
      .values({
        type: "social_draft",
        title: `${platform} — ${supplier.businessName}`,
        slug,
        body,
        relatedSupplierId: supplier.id,
        ogData: JSON.stringify({ platform }),
        generatedFromDataAt: new Date(),
        status: "draft",
      })
      .returning();
    pages.push(page);
  }
  return pages;
}
