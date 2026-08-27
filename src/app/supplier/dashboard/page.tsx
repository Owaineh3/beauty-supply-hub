import { requireRole } from "@/lib/session";
import { db } from "@/db/client";
import { suppliers, matches, buyerRequests, supplierCategories, supplierShippingRegions } from "@/db/schema";
import { desc, eq, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import { scoreCompleteness } from "@/lib/completeness";

export const dynamic = "force-dynamic";
export const metadata = { title: "Supplier dashboard" };

export default async function SupplierDashboardPage() {
  const user = await requireRole(["supplier", "admin"]);

  const mySuppliers = await db.select().from(suppliers).where(eq(suppliers.ownerUserId, user.id)).orderBy(desc(suppliers.createdAt));

  // Counts for the completeness hint. Without these the panel permanently
  // told every supplier they were missing "at least one product category"
  // and "at least one shipping region", even when both were set.
  const supplierIds = mySuppliers.map((s) => s.id);
  const [catRows, regionRows] = supplierIds.length
    ? await Promise.all([
        db
          .select({ supplierId: supplierCategories.supplierId, c: sql<number>`count(*)` })
          .from(supplierCategories)
          .where(inArray(supplierCategories.supplierId, supplierIds))
          .groupBy(supplierCategories.supplierId),
        db
          .select({ supplierId: supplierShippingRegions.supplierId, c: sql<number>`count(*)` })
          .from(supplierShippingRegions)
          .where(inArray(supplierShippingRegions.supplierId, supplierIds))
          .groupBy(supplierShippingRegions.supplierId),
      ])
    : [[], []];
  const catCount = new Map(catRows.map((r) => [r.supplierId, Number(r.c)]));
  const regionCount = new Map(regionRows.map((r) => [r.supplierId, Number(r.c)]));

  return (
    <div className="container-page py-10">
      <h1 className="section-heading">Supplier dashboard</h1>

      {mySuppliers.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <p className="text-charcoal-700">You haven't submitted a listing yet.</p>
          <Link href="/supplier/onboarding" className="btn-primary mt-4 inline-flex">Submit your listing</Link>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {mySuppliers.map((s) => {
            const { missing } = scoreCompleteness({
              categoryCount: catCount.get(s.id) ?? 0,
              shippingRegionCount: regionCount.get(s.id) ?? 0,
              businessName: s.businessName,
              description: s.description,
              logoUrl: s.logoUrl,
              supplierType: s.supplierType,
              countryId: s.countryId,
              cityRegion: s.cityRegion,
              productKeywords: s.productKeywords,
              minOrderQuantity: s.minOrderQuantity,
              sampleAvailable: s.sampleAvailable,
              packagingOptions: s.packagingOptions,
              manufacturingCapabilities: s.manufacturingCapabilities,
              leadTimeEstimate: s.leadTimeEstimate,
              paymentMethods: s.paymentMethods,
              website: s.website,
              catalogueUrl: s.catalogueUrl,
              businessEmail: s.businessEmail,
              businessPhone: s.businessPhone,
            });
            return (
              <div key={s.id} className="card p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold text-charcoal-900">{s.businessName}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <StatusBadge status={s.status} />
                      <span className="text-xs text-charcoal-500">{s.profileCompleteness}% complete</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/supplier/dashboard/profile`} className="btn-secondary">Edit profile</Link>
                    <Link href={`/supplier/dashboard/leads`} className="btn-primary">View leads ({s.leadsReceived})</Link>
                  </div>
                </div>
                {missing.length > 0 && (
                  <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    <strong>Missing to boost your ranking:</strong> {missing.join(", ")}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
