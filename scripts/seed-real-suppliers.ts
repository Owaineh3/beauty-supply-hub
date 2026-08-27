// Loads researched, real suppliers from scripts/data/real-suppliers.json.
//
// Every row was verified against the company's own website; `sourceUrl` points
// at the exact page the MOQ and capability claims came from, and any field the
// company does not publish is null rather than guessed. Nothing here is
// marked verified: every listing enters with status "public_source", which
// the UI describes as "found in public sources, not yet contacted".
//
//   npm run db:seed:real              # add/update real suppliers
//   npm run db:seed:real -- --replace-demo   # also archive the demo listings
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "../src/db/client";
import {
  suppliers,
  countries,
  categories,
  regions,
  supplierCategories,
  supplierShippingRegions,
} from "../src/db/schema";
import { eq } from "drizzle-orm";
import { scoreCompleteness } from "../src/lib/completeness";

type Row = {
  businessName: string;
  website: string | null;
  description: string | null;
  countryCode: string | null;
  cityRegion: string | null;
  supplierType: string;
  minOrderQuantity: number | null;
  minOrderUnit: string | null;
  categories: string[];
  privateLabelAvailable: boolean | null;
  whiteLabelAvailable: boolean | null;
  customFormulationAvailable: boolean | null;
  sampleAvailable: boolean | null;
  leadTimeEstimate: string | null;
  businessEmail: string | null;
  sourceUrl: string;
  moqQuote: string | null;
  shippingRegions: string[];
};

function slugify(v: string) {
  return v
    .toLowerCase()
    .replace(/['’.,]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function main() {
  const replaceDemo = process.argv.includes("--replace-demo");
  const rows: Row[] = JSON.parse(
    readFileSync(join(process.cwd(), "scripts/data/real-suppliers.json"), "utf8")
  );

  const countryRows = await db.select().from(countries);
  const categoryRows = await db.select().from(categories);
  const regionRows = await db.select().from(regions);
  const countryByCode = new Map(countryRows.map((c) => [c.code, c.id]));
  const categoryBySlug = new Map(categoryRows.map((c) => [c.slug, c.id]));
  const regionByName = new Map(regionRows.map((r) => [r.name, r.id]));

  let created = 0;
  let updated = 0;
  const skipped: string[] = [];

  for (const row of rows) {
    const countryId = row.countryCode ? countryByCode.get(row.countryCode) : undefined;
    if (row.countryCode && !countryId) {
      skipped.push(`${row.businessName} (unknown country code ${row.countryCode})`);
      continue;
    }
    if (!countryId) {
      // countryId is NOT NULL in the schema; a supplier whose country the
      // company never publishes cannot be represented truthfully, so it is
      // reported rather than silently assigned one.
      skipped.push(`${row.businessName} (country not published by the company)`);
      continue;
    }

    const categoryIds = row.categories.map((c) => categoryBySlug.get(c)).filter(Boolean) as string[];
    const regionIds = row.shippingRegions.map((r) => regionByName.get(r)).filter(Boolean) as string[];

    // The MOQ quote is preserved verbatim in adminNotes so the exact wording
    // behind the number is always recoverable, and reviewable before anyone
    // presents it to a buyer as fact.
    const adminNotes = [
      `Imported from research on ${new Date().toISOString().slice(0, 10)}.`,
      `Source: ${row.sourceUrl}`,
      row.moqQuote ? `MOQ as stated by the supplier: "${row.moqQuote}"` : "Supplier does not publish a numeric MOQ.",
    ].join("\n");

    const { score } = scoreCompleteness({
      businessName: row.businessName,
      description: row.description,
      logoUrl: null,
      supplierType: row.supplierType,
      countryId,
      cityRegion: row.cityRegion,
      productKeywords: row.categories.join(", "),
      minOrderQuantity: row.minOrderQuantity,
      sampleAvailable: row.sampleAvailable,
      packagingOptions: null,
      manufacturingCapabilities: null,
      leadTimeEstimate: row.leadTimeEstimate,
      paymentMethods: null,
      website: row.website,
      catalogueUrl: null,
      businessEmail: row.businessEmail,
      businessPhone: null,
      categoryCount: categoryIds.length,
      shippingRegionCount: regionIds.length,
    } as any);

    const slug = slugify(row.businessName);
    const values = {
      businessName: row.businessName,
      slug,
      description: row.description,
      supplierType: row.supplierType,
      countryId,
      cityRegion: row.cityRegion,
      website: row.website,
      businessEmail: row.businessEmail,
      minOrderQuantity: row.minOrderQuantity,
      minOrderUnit: row.minOrderUnit,
      privateLabelAvailable: row.privateLabelAvailable ?? false,
      whiteLabelAvailable: row.whiteLabelAvailable ?? false,
      customFormulationAvailable: row.customFormulationAvailable ?? false,
      sampleAvailable: row.sampleAvailable ?? false,
      leadTimeEstimate: row.leadTimeEstimate,
      productKeywords: row.categories.join(", "),
      // Never auto-verified. "public_source" is the app's own term for
      // "found in public sources, not yet contacted or checked".
      status: "public_source" as const,
      sourceUrl: row.sourceUrl,
      adminNotes,
      profileCompleteness: score,
      isDemo: false,
      updatedAt: new Date(),
    };

    const [existing] = await db.select().from(suppliers).where(eq(suppliers.slug, slug)).limit(1);
    let supplierId: string;
    if (existing) {
      await db.update(suppliers).set(values).where(eq(suppliers.id, existing.id));
      supplierId = existing.id;
      updated++;
    } else {
      const [inserted] = await db.insert(suppliers).values(values).returning();
      supplierId = inserted.id;
      created++;
    }

    await db.delete(supplierCategories).where(eq(supplierCategories.supplierId, supplierId));
    if (categoryIds.length) {
      await db.insert(supplierCategories).values(categoryIds.map((categoryId) => ({ supplierId, categoryId })));
    }
    await db.delete(supplierShippingRegions).where(eq(supplierShippingRegions.supplierId, supplierId));
    if (regionIds.length) {
      await db.insert(supplierShippingRegions).values(regionIds.map((regionId) => ({ supplierId, regionId })));
    }
  }

  let archivedDemo = 0;
  if (replaceDemo) {
    // Archive rather than delete: content pages, messages and research-queue
    // rows reference suppliers with no ON DELETE rule, so a hard DELETE fails
    // with a foreign-key error for any supplier that has ever been written
    // about. Archiving removes them from every public surface.
    const demos = await db.select().from(suppliers).where(eq(suppliers.isDemo, true));
    for (const d of demos) {
      await db.update(suppliers).set({ status: "archived", updatedAt: new Date() }).where(eq(suppliers.id, d.id));
      archivedDemo++;
    }
  }

  console.log(`\nReal suppliers: ${created} created, ${updated} updated.`);
  if (archivedDemo) console.log(`Demo listings archived: ${archivedDemo}.`);
  if (skipped.length) {
    console.log(`\nSkipped ${skipped.length}:`);
    skipped.forEach((s) => console.log(`  - ${s}`));
  }
  console.log(
    `\nAll imported listings have status "public_source" — found in public sources, not contacted or verified.\nReview them at /admin/suppliers before promoting any to a verified status.\n`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
