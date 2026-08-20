import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { suppliers, supplierCategories, supplierShippingRegions, brands, matches, reviews } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({ duplicateSupplierId: z.string().min(1) });

// Merges `duplicateSupplierId` into the supplier at [id]: fills any blank
// fields on the primary record from the duplicate, moves categories,
// shipping regions, brands, matches, and reviews over, then archives the
// duplicate (never hard-deletes, so the audit trail stays intact).
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  const [primary] = await db.select().from(suppliers).where(eq(suppliers.id, params.id)).limit(1);
  const [dup] = await db.select().from(suppliers).where(eq(suppliers.id, parsed.data.duplicateSupplierId)).limit(1);
  if (!primary || !dup) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

  const fillableFields: (keyof typeof primary)[] = [
    "description", "logoUrl", "coverImageUrl", "cityRegion", "productKeywords", "minOrderQuantity",
    "packagingOptions", "manufacturingCapabilities", "priceRange", "leadTimeEstimate", "deliveryOptions",
    "paymentMethods", "website", "catalogueUrl", "businessEmail", "businessPhone", "socialLinks",
  ];
  const fill: Record<string, unknown> = {};
  for (const f of fillableFields) {
    if (!primary[f] && dup[f]) fill[f as string] = dup[f];
  }

  await db.update(suppliers).set({ ...fill, updatedAt: new Date() }).where(eq(suppliers.id, primary.id));

  // Each of these can hit a unique-constraint conflict when both records
  // share the same category/region/etc — best-effort per row rather than
  // failing the whole merge over one overlapping link.
  const dupCategories = await db.select().from(supplierCategories).where(eq(supplierCategories.supplierId, dup.id));
  for (const row of dupCategories) {
    await db.update(supplierCategories).set({ supplierId: primary.id }).where(eq(supplierCategories.id, row.id)).catch(() => {});
  }
  const dupRegions = await db.select().from(supplierShippingRegions).where(eq(supplierShippingRegions.supplierId, dup.id));
  for (const row of dupRegions) {
    await db.update(supplierShippingRegions).set({ supplierId: primary.id }).where(eq(supplierShippingRegions.id, row.id)).catch(() => {});
  }
  await db.update(brands).set({ supplierId: primary.id }).where(eq(brands.supplierId, dup.id));
  await db.update(matches).set({ supplierId: primary.id }).where(eq(matches.supplierId, dup.id)).catch(() => {});
  await db.update(reviews).set({ supplierId: primary.id }).where(eq(reviews.supplierId, dup.id));

  await db.update(suppliers).set({ status: "archived", adminNotes: `Merged into ${primary.businessName} (${primary.id})`, updatedAt: new Date() }).where(eq(suppliers.id, dup.id));

  await logAudit({ actorUserId: user.id, action: "supplier.merge", entityType: "supplier", entityId: primary.id, meta: { mergedFrom: dup.id } });

  return NextResponse.json({ ok: true });
}
