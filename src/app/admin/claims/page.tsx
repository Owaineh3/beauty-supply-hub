import { db } from "@/db/client";
import { supplierClaims, suppliers } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import ClaimActions from "@/components/ClaimActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Claims" };

export default async function AdminClaimsPage() {
  const rows = await db
    .select({ claim: supplierClaims, supplierName: suppliers.businessName, supplierSlug: suppliers.slug })
    .from(supplierClaims)
    .innerJoin(suppliers, eq(supplierClaims.supplierId, suppliers.id))
    .orderBy(desc(supplierClaims.createdAt));

  return (
    <div>
      <h1 className="section-heading">Claim requests</h1>
      <div className="mt-6 space-y-4">
        {rows.map(({ claim, supplierName }) => (
          <div key={claim.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-charcoal-900">{supplierName}</p>
                <p className="text-sm text-charcoal-600">{claim.contactName} · {claim.contactEmail} {claim.role ? `· ${claim.role}` : ""}</p>
              </div>
              <span className="badge-neutral capitalize">{claim.status}</span>
            </div>
            {claim.proofDetails && <p className="mt-2 text-sm text-charcoal-600">Proof: {claim.proofDetails}</p>}
            {claim.status === "pending" && <ClaimActions claimId={claim.id} />}
          </div>
        ))}
        {rows.length === 0 && <p className="text-charcoal-500">No claim requests yet.</p>}
      </div>
    </div>
  );
}
