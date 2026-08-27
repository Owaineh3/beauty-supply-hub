// Seeds baseline taxonomy (categories, countries, regions) that the app
// needs to function, an admin account, and a small set of clearly-labeled
// demo suppliers so the directory isn't empty on first run. Everything
// demo-flagged (isDemo: true) is meant to be reviewed and replaced with
// real, researched suppliers before launch — see README "Replacing demo
// data".
//
// Run with: npm run db:seed

import "dotenv/config";
import { db } from "../src/db/client";
import { categories, countries, regions, suppliers, supplierCategories, supplierShippingRegions, users, brands } from "../src/db/schema";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import crypto from "crypto";

async function upsertCategory(name: string, slug: string, description: string, sortOrder: number) {
  const [existing] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  if (existing) return existing;
  const [row] = await db.insert(categories).values({ name, slug, description, sortOrder }).returning();
  return row;
}

async function upsertCountry(name: string, code: string, regionId: string, isTarget = true) {
  const [existing] = await db.select().from(countries).where(eq(countries.code, code)).limit(1);
  if (existing) return existing;
  const [row] = await db.insert(countries).values({ name, code, regionId, isTargetSupplierRegion: isTarget }).returning();
  return row;
}

async function upsertRegion(name: string, slug: string) {
  const [existing] = await db.select().from(regions).where(eq(regions.slug, slug)).limit(1);
  if (existing) return existing;
  const [row] = await db.insert(regions).values({ name, slug }).returning();
  return row;
}

async function main() {
  console.log("Seeding regions...");
  const northAmerica = await upsertRegion("North America", "north-america");
  const europe = await upsertRegion("Europe", "europe");
  const middleEast = await upsertRegion("Middle East", "middle-east");
  const asia = await upsertRegion("Asia", "asia");
  const global = await upsertRegion("Global", "global");

  console.log("Seeding countries...");
  const us = await upsertCountry("United States", "US", northAmerica.id);
  const ca = await upsertCountry("Canada", "CA", northAmerica.id);
  const uk = await upsertCountry("United Kingdom", "GB", europe.id);
  const de = await upsertCountry("Germany", "DE", europe.id);
  const it = await upsertCountry("Italy", "IT", europe.id);
  const tr = await upsertCountry("Turkey", "TR", middleEast.id);
  const ae = await upsertCountry("United Arab Emirates", "AE", middleEast.id);
  const inCountry = await upsertCountry("India", "IN", asia.id);
  const cn = await upsertCountry("China", "CN", asia.id);
  // Added for the real-supplier dataset (scripts/seed-real-suppliers.ts).
  await upsertCountry("Latvia", "LV", europe.id);
  await upsertCountry("Poland", "PL", europe.id);
  await upsertCountry("South Korea", "KR", asia.id);

  console.log("Seeding categories...");
  const skincare = await upsertCategory("Skincare", "skincare", "Private-label and white-label skincare manufacturing.", 1);
  const haircare = await upsertCategory("Haircare", "haircare", "Private-label and white-label haircare manufacturing.", 2);
  await upsertCategory("Cosmetics", "cosmetics", "Color cosmetics manufacturing (roadmap category).", 3);
  await upsertCategory("Makeup", "makeup", "Makeup manufacturing (roadmap category).", 4);
  await upsertCategory("Fragrances", "fragrances", "Fragrance manufacturing (roadmap category).", 5);
  await upsertCategory("Nail Products", "nail-products", "Nail product manufacturing (roadmap category).", 6);
  await upsertCategory("Salon Equipment", "salon-equipment", "Salon equipment suppliers (roadmap category).", 7);
  await upsertCategory("Beauty Tools", "beauty-tools", "Beauty tools suppliers (roadmap category).", 8);
  await upsertCategory("Beauty Packaging", "beauty-packaging", "Packaging suppliers (roadmap category).", 9);
  await upsertCategory("Custom Formulation", "custom-formulation", "Contract/custom cosmetic formulation.", 10);

  console.log("Seeding admin user...");
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const [existingAdmin] = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
  if (!existingAdmin) {
    // The password is taken from ADMIN_PASSWORD, or generated randomly and
    // printed once. It is deliberately NOT a hardcoded constant: the previous
    // fixed "ChangeMe123!" combined with the default admin@example.com meant
    // every deployment shipped with publicly known admin credentials.
    const supplied = process.env.ADMIN_PASSWORD;
    if (supplied && supplied.length < 12) {
      throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
    }
    const password = supplied || crypto.randomBytes(18).toString("base64url");
    const passwordHash = await bcrypt.hash(password, 12);
    await db.insert(users).values({
      name: "Admin",
      email: adminEmail,
      passwordHash,
      role: "admin",
      referralCode: `ADMIN${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
    });
    if (supplied) {
      console.log(`Created admin user ${adminEmail} with the password from ADMIN_PASSWORD.`);
    } else {
      console.log("\n" + "=".repeat(72));
      console.log(`  Admin account created: ${adminEmail}`);
      console.log(`  Generated password:    ${password}`);
      console.log("  This is shown ONCE. Store it in a password manager now.");
      console.log("  Change it after first login at /account/password.");
      console.log("=".repeat(72) + "\n");
    }
  } else if (existingAdmin.role !== "admin") {
    // Do NOT silently promote. An attacker who registers the (guessable)
    // ADMIN_EMAIL address before the operator runs the seed would otherwise
    // be handed admin, keeping the password they chose.
    console.warn(
      `\n  WARNING: an account already exists for ${adminEmail} with role "${existingAdmin.role}".\n` +
        `  It was NOT promoted to admin, because the seed cannot tell whether you created it.\n` +
        `  If it is yours, promote it deliberately:\n` +
        `    npm run db:studio   (or)   UPDATE users SET role='admin' WHERE email='${adminEmail}';\n`
    );
  }

  console.log("Seeding demo suppliers (clearly flagged isDemo: true)...");
  const demoSuppliers = [
    {
      businessName: "Cascade Labs Cosmetics",
      slug: "cascade-labs-cosmetics",
      description: "Demo listing. Private-label skincare manufacturer offering low minimum orders for new brands, based in the United States.",
      supplierType: "private_label_manufacturer",
      country: us,
      categories: [skincare],
      minOrderQuantity: 250,
      sampleAvailable: true,
      privateLabelAvailable: true,
      whiteLabelAvailable: false,
      status: "business_verified",
      isFeatured: true,
      regionsShipped: [northAmerica, global],
      brands: ["Cascade Basics"],
    },
    {
      businessName: "Anatolia White Label Haircare",
      slug: "anatolia-white-label-haircare",
      description: "Demo listing. White-label haircare manufacturer in Turkey serving small and new brands with flexible packaging.",
      supplierType: "white_label_manufacturer",
      country: tr,
      categories: [haircare],
      minOrderQuantity: 500,
      sampleAvailable: true,
      privateLabelAvailable: false,
      whiteLabelAvailable: true,
      status: "public_source",
      isFeatured: false,
      regionsShipped: [europe, middleEast],
      brands: [],
    },
    {
      businessName: "Dubai Custom Formulation Studio",
      slug: "dubai-custom-formulation-studio",
      description: "Demo listing. Contract manufacturer offering custom skincare formulation for emerging beauty brands across the UAE and GCC.",
      supplierType: "contract_manufacturer",
      country: ae,
      categories: [skincare],
      minOrderQuantity: 1000,
      sampleAvailable: false,
      privateLabelAvailable: true,
      whiteLabelAvailable: true,
      status: "unverified",
      isFeatured: false,
      regionsShipped: [middleEast],
      brands: [],
    },
    {
      businessName: "Mumbai Private Label Skincare Co.",
      slug: "mumbai-private-label-skincare-co",
      description: "Demo listing. India-based private-label skincare manufacturer, low MOQ, samples available.",
      supplierType: "private_label_manufacturer",
      country: inCountry,
      categories: [skincare, haircare],
      minOrderQuantity: 300,
      sampleAvailable: true,
      privateLabelAvailable: true,
      whiteLabelAvailable: true,
      status: "recently_verified",
      isFeatured: false,
      regionsShipped: [asia, global],
      brands: ["Mumbai Naturals"],
    },
    {
      businessName: "Guangzhou Beauty Manufacturing Group",
      slug: "guangzhou-beauty-manufacturing-group",
      description: "Demo listing. Large-scale contract manufacturer in China with a low-MOQ program for new export brands.",
      supplierType: "contract_manufacturer",
      country: cn,
      categories: [skincare, haircare],
      minOrderQuantity: 1000,
      sampleAvailable: true,
      privateLabelAvailable: true,
      whiteLabelAvailable: true,
      status: "contacted",
      isFeatured: false,
      regionsShipped: [asia, global],
      brands: [],
    },
    {
      businessName: "London Botanicals Haircare",
      slug: "london-botanicals-haircare",
      description: "Demo listing. UK-based haircare manufacturer specializing in sulfate-free formulations for small salons and independent brands.",
      supplierType: "manufacturer",
      country: uk,
      categories: [haircare],
      minOrderQuantity: 200,
      sampleAvailable: true,
      privateLabelAvailable: true,
      whiteLabelAvailable: false,
      status: "contact_verified",
      isFeatured: false,
      regionsShipped: [europe],
      brands: [],
    },
  ];

  for (const s of demoSuppliers) {
    const [existing] = await db.select().from(suppliers).where(eq(suppliers.slug, s.slug)).limit(1);
    if (existing) continue;
    const [row] = await db
      .insert(suppliers)
      .values({
        slug: s.slug,
        businessName: s.businessName,
        description: s.description,
        supplierType: s.supplierType,
        countryId: s.country.id,
        minOrderQuantity: s.minOrderQuantity,
        minOrderUnit: "units",
        sampleAvailable: s.sampleAvailable,
        privateLabelAvailable: s.privateLabelAvailable,
        whiteLabelAvailable: s.whiteLabelAvailable,
        status: s.status,
        isFeatured: s.isFeatured,
        isDemo: true,
        dataSourceType: "admin_research",
        sourceUrl: "https://example.com/demo-source",
        lastCheckedAt: new Date(),
        profileCompleteness: 65,
        businessEmail: `hello@${s.slug.replace(/-/g, "")}.example.com`,
        website: `https://${s.slug.replace(/-/g, "")}.example.com`,
        leadTimeEstimate: "4-6 weeks",
        packagingOptions: "Stock packaging or custom (MOQ applies)",
        manufacturingCapabilities: "Formulation, filling, labeling",
      })
      .returning();

    await db.insert(supplierCategories).values(s.categories.map((c) => ({ supplierId: row.id, categoryId: c.id })));
    await db.insert(supplierShippingRegions).values(s.regionsShipped.map((r) => ({ supplierId: row.id, regionId: r.id })));
    if (s.brands.length) await db.insert(brands).values(s.brands.map((name) => ({ supplierId: row.id, name })));
  }

  console.log("Seed complete.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
