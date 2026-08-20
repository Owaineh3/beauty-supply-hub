import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { suppliers, supplierCategories, supplierShippingRegions, brands } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { scoreCompleteness } from "@/lib/completeness";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const patchSchema = z.object({
  businessName: z.string().min(2).optional(),
  description: z.string().optional().nullable(),
  supplierType: z.string().optional(),
  countryId: z.string().optional().nullable(),
  cityRegion: z.string().optional().nullable(),
  productKeywords: z.string().optional().nullable(),
  minOrderQuantity: z.coerce.number().int().positive().optional().nullable(),
  minOrderUnit: z.string().optional().nullable(),
  sampleAvailable: z.boolean().optional(),
  privateLabelAvailable: z.boolean().optional(),
  whiteLabelAvailable: z.boolean().optional(),
  customFormulationAvailable: z.boolean().optional(),
  packagingOptions: z.string().optional().nullable(),
  manufacturingCapabilities: z.string().optional().nullable(),
  priceRange: z.string().optional().nullable(),
  leadTimeEstimate: z.string().optional().nullable(),
  deliveryOptions: z.string().optional().nullable(),
  paymentMethods: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  catalogueUrl: z.string().optional().nullable(),
  businessEmail: z.string().email().optional(),
  businessPhone: z.string().optional().nullable(),
  logoUrl: z.string().optional().nullable(),
  coverImageUrl: z.string().optional().nullable(),
  categoryIds: z.array(z.string()).optional(),
  shippingRegionIds: z.array(z.string()).optional(),
  brandNames: z.string().optional().nullable(),
  // Admin-only fields (checked below):
  status: z.string().optional(),
  isFeatured: z.boolean().optional(),
  adminNotes: z.string().optional().nullable(),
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
  const { score } = scoreCompleteness({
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
