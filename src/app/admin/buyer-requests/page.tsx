import { db } from "@/db/client";
import { buyerRequests, categories } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Buyer requests" };

export default async function AdminBuyerRequestsPage({ searchParams }: { searchParams: { status?: string } }) {
  const rows = await db
    .select({ request: buyerRequests, categoryName: categories.name })
    .from(buyerRequests)
    .leftJoin(categories, eq(buyerRequests.categoryId, categories.id))
    .where(searchParams.status ? eq(buyerRequests.status, searchParams.status) : undefined)
    .orderBy(desc(buyerRequests.createdAt))
    .limit(100);

  return (
    <div>
      <h1 className="section-heading">Buyer requests</h1>
      <div className="card mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-charcoal-700/10 text-left text-xs uppercase text-charcoal-500">
            <tr>
              <th className="p-3">Buyer</th>
              <th className="p-3">Category</th>
              <th className="p-3">Status</th>
              <th className="p-3">Submitted</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ request, categoryName }) => (
              <tr key={request.id} className="border-b border-charcoal-700/5 hover:bg-cream-100">
                <td className="p-3">{request.name} <span className="text-charcoal-400">({request.email})</span></td>
                <td className="p-3">{categoryName || "—"}</td>
                <td className="p-3"><span className="badge-neutral capitalize">{request.status.replace(/_/g, " ")}</span></td>
                <td className="p-3">{new Date(request.createdAt).toLocaleDateString()}</td>
                <td className="p-3"><Link href={`/admin/buyer-requests/${request.id}`} className="text-accent-600 hover:underline">Open</Link></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-charcoal-500">No buyer requests yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
