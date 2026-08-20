import { requireRole } from "@/lib/session";
import { db } from "@/db/client";
import { suppliers, categories, regions, supplierCategories, supplierShippingRegions, brands } from "@/db/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import SupplierEditForm from "@/components/SupplierEditForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit your profile" };

export default async function SupplierProfileEditPage() {
  const user = await requireRole(["supplier", "admin"]);
  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.ownerUserId, user.id)).limit(1);
  if (!supplier) redirect("/supplier/onboarding");

  const [cats, regionList, myCats, myRegions, myBrands] = await Promise.all([
    db.select().from(categories).where(eq(categories.isActive, true)),
    db.select().from(regions),
    db.select({ id: supplierCategories.categoryId }).from(supplierCategories).where(eq(supplierCategories.supplierId, supplier.id)),
    db.select({ id: supplierShippingRegions.regionId }).from(supplierShippingRegions).where(eq(supplierShippingRegions.supplierId, supplier.id)),
    db.select().from(brands).where(eq(brands.supplierId, supplier.id)),
  ]);

  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="section-heading">Edit your profile</h1>
      <div className="mt-8">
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
