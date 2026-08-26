import { requireRole } from "@/lib/session";
import { db } from "@/db/client";
import { buyerRequests, matches, suppliers, savedSuppliers, categories } from "@/db/schema";
import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import { BUYER_REQUEST_STATUSES } from "@/lib/constants";
import { parseMatchReasons } from "@/lib/matchReasons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Buyer dashboard" };

export default async function BuyerDashboardPage() {
  const user = await requireRole(["buyer", "admin"]);

  const myRequests = await db
    .select({ request: buyerRequests, categoryName: categories.name })
    .from(buyerRequests)
    .leftJoin(categories, eq(buyerRequests.categoryId, categories.id))
    .where(eq(buyerRequests.userId, user.id))
    .orderBy(desc(buyerRequests.createdAt));

  const requestIds = myRequests.map((r) => r.request.id);
  const allMatches = requestIds.length
    ? await db
        .select({ match: matches, supplier: suppliers })
        .from(matches)
        .innerJoin(suppliers, eq(matches.supplierId, suppliers.id))
        .where(inArray(matches.buyerRequestId, requestIds))
    : [];

  const matchesByRequest = new Map<string, typeof allMatches>();
  for (const m of allMatches) {
    const arr = matchesByRequest.get(m.match.buyerRequestId) || [];
    arr.push(m);
    matchesByRequest.set(m.match.buyerRequestId, arr);
  }

  const saved = await db
    .select({ supplier: suppliers })
    .from(savedSuppliers)
    .innerJoin(suppliers, eq(savedSuppliers.supplierId, suppliers.id))
    .where(eq(savedSuppliers.userId, user.id));

  return (
    <div className="container-page py-10">
      <h1 className="section-heading">Your sourcing requests</h1>

      {myRequests.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <p className="text-charcoal-700">You haven't submitted a sourcing request yet.</p>
          <Link href="/sourcing-request" className="btn-primary mt-4 inline-flex">Submit a sourcing request</Link>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {myRequests.map(({ request, categoryName }) => (
            <div key={request.id} className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-charcoal-900">{categoryName || "Sourcing request"} — {new Date(request.createdAt).toLocaleDateString()}</p>
                <span className="badge-neutral capitalize">{request.status.replace(/_/g, " ")}</span>
              </div>
              {request.specificProducts && <p className="mt-2 text-sm text-charcoal-600">{request.specificProducts}</p>}

              <div className="mt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-charcoal-500">Matched suppliers</p>
                {(matchesByRequest.get(request.id) || []).length === 0 ? (
                  <p className="mt-1 text-sm text-charcoal-500">No matches yet.</p>
                ) : (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(matchesByRequest.get(request.id) || []).map(({ match, supplier }) => {
                      const reasons = parseMatchReasons(match.reasons);
                      return (
                        <div key={match.id} className="rounded-lg border border-charcoal-700/10 px-3 py-2 text-sm hover:bg-cream-100">
                          <Link href={`/suppliers/${supplier.slug}`} className="flex items-center justify-between">
                            <span>{supplier.businessName}</span>
                            <StatusBadge status={supplier.status} />
                          </Link>
                          {reasons.length > 0 && (
                            <details className="mt-1">
                              <summary className="cursor-pointer select-none text-xs text-charcoal-500 hover:underline">Why this match?</summary>
                              <ul className="mt-1 space-y-0.5 text-xs text-charcoal-600">
                                {reasons.map((r, i) => (
                                  <li key={i}>{r.explanation}</li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="section-heading mt-14">Saved suppliers</h2>
      {saved.length === 0 ? (
        <p className="mt-4 text-charcoal-600">Suppliers you save will appear here.</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {saved.map(({ supplier }) => (
            <Link key={supplier.id} href={`/suppliers/${supplier.slug}`} className="card flex items-center justify-between p-4 text-sm hover:shadow-lg">
              {supplier.businessName}
              <StatusBadge status={supplier.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
