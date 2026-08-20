import { db } from "@/db/client";
import { suppliers, supplierClaims, reviews, verificationEvents, categories, regions, supplierCategories, supplierShippingRegions, brands } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { notFound } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";
import AdminSupplierActions from "@/components/AdminSupplierActions";
import SupplierEditForm from "@/components/SupplierEditForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Supplier detail" };

export default async function AdminSupplierDetailPage({ params }: { params: { id: string } }) {
  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, params.id)).limit(1);
  if (!supplier) notFound();

  const [claims, supplierReviews, events, cats, regionList, myCats, myRegions, myBrands] = await Promise.all([
    db.select().from(supplierClaims).where(eq(supplierClaims.supplierId, params.id)).orderBy(desc(supplierClaims.createdAt)),
    db.select().from(reviews).where(eq(reviews.supplierId, params.id)).orderBy(desc(reviews.createdAt)),
    db.select().from(verificationEvents).where(eq(verificationEvents.supplierId, params.id)).orderBy(desc(verificationEvents.createdAt)),
    db.select().from(categories),
    db.select().from(regions),
    db.select({ id: supplierCategories.categoryId }).from(supplierCategories).where(eq(supplierCategories.supplierId, params.id)),
    db.select({ id: supplierShippingRegions.regionId }).from(supplierShippingRegions).where(eq(supplierShippingRegions.supplierId, params.id)),
    db.select().from(brands).where(eq(brands.supplierId, params.id)),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="section-heading">{supplier.businessName}</h1>
          <div className="mt-2 flex items-center gap-2">
            <StatusBadge status={supplier.status} />
            {supplier.isDemo && <span className="badge-demo">Demo</span>}
          </div>
        </div>
      </div>

      <AdminSupplierActions supplier={supplier} />

      <div className="card mt-6 p-5 text-sm">
        <p><strong>Source URL:</strong> {supplier.sourceUrl ? <a href={supplier.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-accent-600 hover:underline">{supplier.sourceUrl}</a> : "Not provided"}</p>
        <p className="mt-1"><strong>Data source type:</strong> {supplier.dataSourceType || "Not provided"}</p>
        <p className="mt-1"><strong>Last checked:</strong> {supplier.lastCheckedAt ? new Date(supplier.lastCheckedAt).toLocaleString() : "Never"}</p>
        <p className="mt-1"><strong>Admin notes:</strong> {supplier.adminNotes || "—"}</p>
      </div>

      {(claims.length > 0 || supplierReviews.length > 0 || events.length > 0) && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="card p-4">
            <p className="font-semibold text-charcoal-900">Claims ({claims.length})</p>
            {claims.map((c) => (
              <p key={c.id} className="mt-2 text-xs text-charcoal-600">{c.contactName} — {c.status}</p>
            ))}
          </div>
          <div className="card p-4">
            <p className="font-semibold text-charcoal-900">Reports ({supplierReviews.length})</p>
            {supplierReviews.map((r) => (
              <p key={r.id} className="mt-2 text-xs text-charcoal-600">{r.message} ({r.status})</p>
            ))}
          </div>
          <div className="card p-4">
            <p className="font-semibold text-charcoal-900">Verification history ({events.length})</p>
            {events.map((e) => (
              <p key={e.id} className="mt-2 text-xs text-charcoal-600">{e.type} — {new Date(e.createdAt).toLocaleDateString()}</p>
            ))}
          </div>
        </div>
      )}

      <h2 className="mt-8 text-lg font-semibold text-charcoal-900">Edit profile content</h2>
      <div className="mt-3">
        <SupplierEditForm
          supplier={supplier}
          categories={cats}
          regions={regionList}
          selectedCategoryIds={myCats.map((c) => c.id)}
          selectedRegionIds={myRegions.map((r) => r.id)}
          brandNames={myBrands.map((b) => b.name).join(", ")}
        />
      </div>
    </div>
  );
}
