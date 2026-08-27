import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { suppliers, supplierCategories, supplierShippingRegions, brands } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { scoreCompleteness } from "@/lib/completeness";
import { logAudit } from "@/lib/audit";
import { z } from "zod";
import { text, httpUrl, email as emailField } from "@/lib/validation/schemas";
import { SUPPLIER_TYPES, SUPPLIER_STATUSES } from "@/lib/constants";

const patchSchema = z.object({
  businessName: z.string().trim().min(2).max(160).optional(),
  description: text(5000, "Description"),
  supplierType: z.enum(SUPPLIER_TYPES).optional(),
  countryId: text(64, "Country"),
  cityRegion: text(120, "City / region"),
  productKeywords: text(2000, "Product keywords"),
  minOrderQuantity: z.coerce.number().int().positive().optional().nullable(),
  minOrderUnit: text(60, "Minimum order unit"),
  sampleAvailable: z.boolean().optional(),
  privateLabelAvailable: z.boolean().optional(),
  whiteLabelAvailable: z.boolean().optional(),
  customFormulationAvailable: z.boolean().optional(),
  packagingOptions: text(2000, "Packaging options"),
  manufacturingCapabilities: text(3000, "Manufacturing capabilities"),
  priceRange: text(200, "Price range"),
  leadTimeEstimate: text(200, "Lead time"),
  deliveryOptions: text(2000, "Delivery options"),
  paymentMethods: text(1000, "Payment methods"),
  website: httpUrl("Website"),
  catalogueUrl: httpUrl("Catalogue URL"),
  businessEmail: emailField("Business email").optional(),
  businessPhone: text(40, "Phone"),
  logoUrl: httpUrl("Logo URL"),
  coverImageUrl: httpUrl("Cover image URL"),
  categoryIds: z.array(z.string().max(64)).max(50).optional(),
  shippingRegionIds: z.array(z.string().max(64)).max(50).optional(),
  brandNames: text(2000, "Brand names"),
  // Admin-only fields (checked below):
  status: z.enum(SUPPLIER_STATUSES).optional(),
  isFeatured: z.boolean().optional(),
  adminNotes: text(4000, "Admin notes"),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const [existing] = await db.select().from(suppliers).where(eq(suppliers.id, params.id)).limit(1);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwner = existing.ownerUserId === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!isOwner && !isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid data", issues: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;

  const adminOnlyFieldsUsed = data.status !== undefined || data.isFeatured !== undefined || data.adminNotes !== undefined;
  if (adminOnlyFieldsUsed && !isAdmin) {
    return NextResponse.json({ error: "Only admins can change status, featured, or admin notes." }, { status: 403 });
  }

  const merged = { ...existing, ...data };

  // Category and shipping-region counts are worth 18 of the 110 completeness
  // points. They were omitted here (but supplied on the submit and research-
  // approve paths), so EVERY profile edit — even fixing a typo — silently
  // knocked a complete profile from 100 down to 84, demoting the supplier in
  // both search order and match scoring with nothing shown as missing.
  const categoryCount = data.categoryIds
    ? data.categoryIds.length
    : (await db.select({ c: sql<number>`count(*)` }).from(supplierCategories).where(eq(supplierCategories.supplierId, params.id)))[0]?.c ?? 0;
  const shippingRegionCount = data.shippingRegionIds
    ? data.shippingRegionIds.length
    : (await db.select({ c: sql<number>`count(*)` }).from(supplierShippingRegions).where(eq(supplierShippingRegions.supplierId, params.id)))[0]?.c ?? 0;

  const { score } = scoreCompleteness({
    categoryCount,
    shippingRegionCount,
    businessName: merged.businessName,
    description: merged.description,
    logoUrl: merged.logoUrl,
    supplierType: merged.supplierType,
    countryId: merged.countryId,
    cityRegion: merged.cityRegion,
    productKeywords: merged.productKeywords,
    minOrderQuantity: merged.minOrderQuantity,
    sampleAvailable: merged.sampleAvailable,
    packagingOptions: merged.packagingOptions,
    manufacturingCapabilities: merged.manufacturingCapabilities,
    leadTimeEstimate: merged.leadTimeEstimate,
    paymentMethods: merged.paymentMethods,
    website: merged.website,
    catalogueUrl: merged.catalogueUrl,
    businessEmail: merged.businessEmail,
    businessPhone: merged.businessPhone,
  });

  const { categoryIds, shippingRegionIds, brandNames, ...supplierFields } = data;

  await db
    .update(suppliers)
    .set({ ...supplierFields, profileCompleteness: score, updatedAt: new Date() })
    .where(eq(suppliers.id, params.id));

  if (categoryIds) {
    await db.delete(supplierCategories).where(eq(supplierCategories.supplierId, params.id));
    if (categoryIds.length) await db.insert(supplierCategories).values(categoryIds.map((categoryId) => ({ supplierId: params.id, categoryId })));
  }
  if (shippingRegionIds) {
    await db.delete(supplierShippingRegions).where(eq(supplierShippingRegions.supplierId, params.id));
    if (shippingRegionIds.length) await db.insert(supplierShippingRegions).values(shippingRegionIds.map((regionId) => ({ supplierId: params.id, regionId })));
  }
  if (brandNames !== undefined) {
    await db.delete(brands).where(eq(brands.supplierId, params.id));
    const names = (brandNames || "").split(",").map((n) => n.trim()).filter(Boolean);
    if (names.length) await db.insert(brands).values(names.map((name) => ({ supplierId: params.id, name })));
  }

  await logAudit({
    actorUserId: session.user.id,
    action: isAdmin ? "supplier.admin_update" : "supplier.self_update",
    entityType: "supplier",
    entityId: params.id,
    meta: { fields: Object.keys(data) },
  });

  return NextResponse.json({ ok: true, completeness: score });
}
