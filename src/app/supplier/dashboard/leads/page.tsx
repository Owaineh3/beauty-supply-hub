import { requireRole } from "@/lib/session";
import { db } from "@/db/client";
import { suppliers, matches, buyerRequests, categories } from "@/db/schema";
import { eq, inArray, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your leads" };

export default async function SupplierLeadsPage() {
  const user = await requireRole(["supplier", "admin"]);
  const mySuppliers = await db.select({ id: suppliers.id }).from(suppliers).where(eq(suppliers.ownerUserId, user.id));
  const supplierIds = mySuppliers.map((s) => s.id);

  const leads = supplierIds.length
    ? await db
        .select({ match: matches, request: buyerRequests, categoryName: categories.name })
        .from(matches)
        .innerJoin(buyerRequests, eq(matches.buyerRequestId, buyerRequests.id))
        .leftJoin(categories, eq(buyerRequests.categoryId, categories.id))
        .where(inArray(matches.supplierId, supplierIds))
        .orderBy(desc(matches.createdAt))
    : [];

  return (
    <div className="container-page py-10">
      <h1 className="section-heading">Buyer leads</h1>
      <p className="mt-2 text-charcoal-600">Buyer requests our matching engine connected to your listing.</p>

      {leads.length === 0 ? (
        <p className="mt-6 text-charcoal-600">No leads yet — leads appear here as soon as a buyer's request matches your listed capabilities.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {leads.map(({ match, request, categoryName }) => (
            <div key={match.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-charcoal-900">{categoryName || "General inquiry"}</p>
                <span className="badge-neutral">Match score: {match.score}</span>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-2 text-sm text-charcoal-700 sm:grid-cols-2">
                {request.specificProducts && <div><dt className="text-charcoal-500">Looking for</dt><dd>{request.specificProducts}</dd></div>}
                {request.estimatedQuantity && <div><dt className="text-charcoal-500">Estimated quantity</dt><dd>{request.estimatedQuantity}</dd></div>}
                {request.deliveryRegion && <div><dt className="text-charcoal-500">Delivery region</dt><dd>{request.deliveryRegion}</dd></div>}
                {request.budgetRange && <div><dt className="text-charcoal-500">Budget</dt><dd>{request.budgetRange}</dd></div>}
              </dl>
              {request.contactPermission ? (
                <p className="mt-3 text-sm text-accent-700">Contact: {request.email}{request.phoneWhatsapp ? ` · ${request.phoneWhatsapp}` : ""}</p>
              ) : (
                <p className="mt-3 text-sm text-charcoal-500">Buyer did not opt in to share direct contact details.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
