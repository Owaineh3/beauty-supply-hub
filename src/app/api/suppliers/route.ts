import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { suppliers, supplierCategories, supplierShippingRegions, brands, categories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { supplierOnboardingSchema } from "@/lib/validation/schemas";
import { getSession } from "@/lib/session";
import { scoreCompleteness } from "@/lib/completeness";
import { slugify } from "@/lib/queries/suppliers";
import { sendEmail } from "@/lib/email/provider";
import { supplierSubmissionConfirmationEmail, adminNewSubmissionNotification } from "@/lib/email/templates";
import { notifyAdmin } from "@/lib/notify";
import { logAudit } from "@/lib/audit";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";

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

export async function POST(req: Request) {
  const { allowed } = checkRateLimit(rateLimitKeyFromRequest(req, "supplier_submit"), { limit: 10, windowMs: 60 * 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const session = await getSession();
  if (!session?.user || (session.user.role !== "supplier" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Sign in as a supplier to submit a listing." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = supplierOnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check the form for errors.", issues: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  const { score } = scoreCompleteness({
    businessName: data.businessName,
    description: data.description,
    logoUrl: data.logoUrl,
    supplierType: data.supplierType,
    countryId: data.countryId,
    cityRegion: data.cityRegion,
    categoryCount: data.categoryIds?.length || 0,
    productKeywords: data.productKeywords,
    minOrderQuantity: data.minOrderQuantity,
    sampleAvailable: data.sampleAvailable,
    packagingOptions: data.packagingOptions,
    manufacturingCapabilities: data.manufacturingCapabilities,
    leadTimeEstimate: data.leadTimeEstimate,
    shippingRegionCount: data.shippingRegionIds?.length || 0,
    paymentMethods: data.paymentMethods,
    website: data.website,
    catalogueUrl: data.catalogueUrl,
    businessEmail: data.businessEmail,
    businessPhone: data.businessPhone,
  });

  const slug = await uniqueSlug(data.businessName);

  const [supplier] = await db
    .insert(suppliers)
    .values({
      slug,
      businessName: data.businessName,
      description: data.description || undefined,
      supplierType: data.supplierType,
      countryId: data.countryId,
      cityRegion: data.cityRegion || undefined,
      productKeywords: data.productKeywords || undefined,
      minOrderQuantity: data.minOrderQuantity ?? undefined,
      minOrderUnit: data.minOrderUnit || "units",
      sampleAvailable: !!data.sampleAvailable,
      privateLabelAvailable: !!data.privateLabelAvailable,
      whiteLabelAvailable: !!data.whiteLabelAvailable,
      customFormulationAvailable: !!data.customFormulationAvailable,
      packagingOptions: data.packagingOptions || undefined,
      manufacturingCapabilities: data.manufacturingCapabilities || undefined,
      priceRange: data.priceRange || undefined,
      leadTimeEstimate: data.leadTimeEstimate || undefined,
      deliveryOptions: data.deliveryOptions || undefined,
      paymentMethods: data.paymentMethods || undefined,
      website: data.website || undefined,
      catalogueUrl: data.catalogueUrl || undefined,
      businessEmail: data.businessEmail,
      businessPhone: data.businessPhone || undefined,
      logoUrl: data.logoUrl || undefined,
      coverImageUrl: data.coverImageUrl || undefined,
      socialLinks: data.socialLinks ? JSON.stringify(data.socialLinks) : undefined,
      status: "pending_review",
      dataSourceType: "supplier_submitted",
      profileCompleteness: score,
      adminNotes: data.adminNotes || undefined,
      ownerUserId: session.user.id,
    })
    .returning();

  if (data.categoryIds?.length) {
    await db.insert(supplierCategories).values(data.categoryIds.map((categoryId) => ({ supplierId: supplier.id, categoryId })));
  }
  if (data.shippingRegionIds?.length) {
    await db.insert(supplierShippingRegions).values(data.shippingRegionIds.map((regionId) => ({ supplierId: supplier.id, regionId })));
  }
  const brandNames = (data as any).brandNames as string | undefined;
  if (brandNames) {
    const names = brandNames.split(",").map((n) => n.trim()).filter(Boolean);
    if (names.length) await db.insert(brands).values(names.map((name) => ({ supplierId: supplier.id, name })));
  }

  const { subject, html } = supplierSubmissionConfirmationEmail({
    businessName: supplier.businessName,
    dashboardUrl: `${process.env.PUBLIC_APP_URL || ""}/supplier/dashboard`,
    completeness: score,
  });
  await sendEmail({ to: data.businessEmail, subject, html, tag: "supplier_submission_confirmation" });

  const adminMail = adminNewSubmissionNotification({
    businessName: supplier.businessName,
    reviewUrl: `${process.env.PUBLIC_APP_URL || ""}/admin/suppliers/${supplier.id}`,
  });
  await notifyAdmin({ type: "new_supplier_submission", title: adminMail.subject, link: `/admin/suppliers/${supplier.id}` });

  await logAudit({ actorUserId: session.user.id, action: "supplier.submit", entityType: "supplier", entityId: supplier.id });

  return NextResponse.json({ ok: true, supplierId: supplier.id, slug: supplier.slug, completeness: score });
}
