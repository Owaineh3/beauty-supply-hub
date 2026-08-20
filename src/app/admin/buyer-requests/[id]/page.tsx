import { db } from "@/db/client";
import { buyerRequests, matches, suppliers, categories, countries } from "@/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import BuyerRequestAdminPanel from "@/components/BuyerRequestAdminPanel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Buyer request detail" };

export default async function AdminBuyerRequestDetailPage({ params }: { params: { id: string } }) {
  const [request] = await db.select().from(buyerRequests).where(eq(buyerRequests.id, params.id)).limit(1);
  if (!request) notFound();

  const [existingMatches, allSuppliers, category, country] = await Promise.all([
    db.select({ match: matches, supplier: suppliers }).from(matches).innerJoin(suppliers, eq(matches.supplierId, suppliers.id)).where(eq(matches.buyerRequestId, params.id)),
    db.select({ id: suppliers.id, businessName: suppliers.businessName }).from(suppliers),
    request.categoryId ? db.select().from(categories).where(eq(categories.id, request.categoryId)).limit(1) : Promise.resolve([]),
    request.countryId ? db.select().from(countries).where(eq(countries.id, request.countryId)).limit(1) : Promise.resolve([]),
  ]);

  return (
    <div>
      <h1 className="section-heading">Sourcing request from {request.name}</h1>
      <div className="card mt-4 p-5 text-sm">
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div><dt className="text-charcoal-500">Email</dt><dd>{request.email}</dd></div>
          <div><dt className="text-charcoal-500">Phone/WhatsApp</dt><dd>{request.phoneWhatsapp || "—"}</dd></div>
          <div><dt className="text-charcoal-500">Category</dt><dd>{category[0]?.name || "—"}</dd></div>
          <div><dt className="text-charcoal-500">Country</dt><dd>{country[0]?.name || "—"}</dd></div>
          <div><dt className="text-charcoal-500">Specific products</dt><dd>{request.specificProducts || "—"}</dd></div>
          <div><dt className="text-charcoal-500">Budget</dt><dd>{request.budgetRange || "—"}</dd></div>
          <div><dt className="text-charcoal-500">Delivery region</dt><dd>{request.deliveryRegion || "—"}</dd></div>
          <div><dt className="text-charcoal-500">Contact permission</dt><dd>{request.contactPermission ? "Yes" : "No"}</dd></div>
        </dl>
        {request.additionalNotes && <p className="mt-3"><strong>Notes:</strong> {request.additionalNotes}</p>}
      </div>

      <BuyerRequestAdminPanel
        requestId={request.id}
        status={request.status}
        internalNotes={request.internalNotes || ""}
        matches={existingMatches}
        allSuppliers={allSuppliers}
      />
    </div>
  );
}
