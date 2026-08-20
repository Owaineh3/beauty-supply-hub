import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { researchQueueItems, suppliers, supplierCategories, supplierShippingRegions, brands } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { scoreCompleteness } from "@/lib/completeness";
import { slugify } from "@/lib/queries/suppliers";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({
  businessName: z.string().min(2),
  description: z.string().optional(),
  supplierType: z.string().default("manufacturer"),
  countryId: z.string().optional(),
  cityRegion: z.string().optional(),
  categoryIds: z.array(z.string()).optional().default([]),
  shippingRegionIds: z.array(z.string()).optional().default([]),
  brandNames: z.string().optional(),
  productKeywords: z.string().optional(),
  minOrderQuantity: z.coerce.number().optional(),
  minOrderUnit: z.string().optional(),
  sampleAvailable: z.boolean().optional(),
  privateLabelAvailable: z.boolean().optional(),
  whiteLabelAvailable: z.boolean().optional(),
  customFormulationAvailable: z.boolean().optional(),
  packagingOptions: z.string().optional(),
  manufacturingCapabilities: z.string().optional(),
  leadTimeEstimate: z.string().optional(),
  website: z.string().optional(),
  catalogueUrl: z.string().optional(),
  businessEmail: z.string().optional(),
  businessPhone: z.string().optional(),
  certificationsClaimed: z.string().optional(),
});

async function uniqueSlug(base: string): Promise<string> {
  let slug = slugify(base) || `supplier-${Date.now()}`;
  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const candidate = attempt === 0 ? slug : `${slug}-${attempt}`;
    const [existing] = await db.select({ id: suppliers.id }).from(suppliers).where(eq(suppliers.slug, candidate)).limit(1);
    if (!existing) return candidate;
    attempt += 1;
  }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await requireRole("admin");
  const [item] = await db.select().from(researchQueueItems).where(eq(researchQueueItems.id, params.id)).limit(1);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid data", issues: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;

  const { score } = scoreCompleteness({
    businessName: data.businessName,
    description: data.description,
    supplierType: data.supplierType,
    countryId: data.countryId,
    cityRegion: data.cityRegion,
    categoryCount: data.categoryIds.length,
    productKeywords: data.productKeywords,
    minOrderQuantity: data.minOrderQuantity,
    sampleAvailable: data.sampleAvailable,
    packagingOptions: data.packagingOptions,
    manufacturingCapabilities: data.manufacturingCapabilities,
    leadTimeEstimate: data.leadTimeEstimate,
    shippingRegionCount: data.shippingRegionIds.length,
    website: data.website,
    catalogueUrl: data.catalogueUrl,
    businessEmail: data.businessEmail,
    businessPhone: data.businessPhone,
  });

  const slug = await uniqueSlug(data.businessName);

  const adminNotesParts = [];
  if (data.certificationsClaimed) {
    adminNotesParts.push(`Supplier claim (not independently verified), preserved verbatim: "${data.certificationsClaimed}"`);
  }
  if (item.adminNotes) adminNotesParts.push(item.adminNotes);

  const [supplier] = await db
    .insert(suppliers)
    .values({
      slug,
      businessName: data.businessName,
      description: data.description,
      supplierType: data.supplierType,
      countryId: data.countryId,
      cityRegion: data.cityRegion,
      productKeywords: data.productKeywords,
      minOrderQuantity: data.minOrderQuantity,
      minOrderUnit: data.minOrderUnit || "units",
      sampleAvailable: !!data.sampleAvailable,
      privateLabelAvailable: !!data.privateLabelAvailable,
      whiteLabelAvailable: !!data.whiteLabelAvailable,
      customFormulationAvailable: !!data.customFormulationAvailable,
      packagingOptions: data.packagingOptions,
      manufacturingCapabilities: data.manufacturingCapabilities,
      leadTimeEstimate: data.leadTimeEstimate,
      website: data.website,
      catalogueUrl: data.catalogueUrl,
      businessEmail: data.businessEmail,
      businessPhone: data.businessPhone,
      status: "public_source",
      dataSourceType: "admin_research",
      sourceUrl: item.sourceUrl || item.inputUrl || undefined,
      lastCheckedAt: item.researchDate || new Date(),
      profileCompleteness: score,
      adminNotes: adminNotesParts.join(" | ") || undefined,
    })
    .returning();

  if (data.categoryIds.length) await db.insert(supplierCategories).values(data.categoryIds.map((categoryId) => ({ supplierId: supplier.id, categoryId })));
  if (data.shippingRegionIds.length) await db.insert(supplierShippingRegions).values(data.shippingRegionIds.map((regionId) => ({ supplierId: supplier.id, regionId })));
  if (data.brandNames) {
    const names = data.brandNames.split(",").map((n) => n.trim()).filter(Boolean);
    if (names.length) await db.insert(brands).values(names.map((name) => ({ supplierId: supplier.id, name })));
  }

  await db.update(researchQueueItems).set({ status: "approved", resultingSupplierId: supplier.id, updatedAt: new Date() }).where(eq(researchQueueItems.id, params.id));

  await logAudit({ actorUserId: user.id, action: "research.approve", entityType: "research_queue_item", entityId: params.id, meta: { supplierId: supplier.id } });

  return NextResponse.json({ ok: true, supplierId: supplier.id, slug: supplier.slug });
}
