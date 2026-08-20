import { db } from "@/db/client";
import { researchQueueItems } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import NewResearchForm from "@/components/NewResearchForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Research queue" };

export default async function AdminResearchPage({ searchParams }: { searchParams: { status?: string } }) {
  const rows = searchParams.status
    ? await db.select().from(researchQueueItems).where(eq(researchQueueItems.status, searchParams.status)).orderBy(desc(researchQueueItems.createdAt))
    : await db.select().from(researchQueueItems).orderBy(desc(researchQueueItems.createdAt));

  return (
    <div>
      <h1 className="section-heading">Research queue</h1>
      <p className="mt-2 text-sm text-charcoal-600">
        Nothing here publishes automatically. Every result needs your review and approval before it becomes a live
        listing.
      </p>

      <div className="mt-6">
        <NewResearchForm />
      </div>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-charcoal-700/10 text-left text-xs uppercase text-charcoal-500">
            <tr>
              <th className="p-3">Input</th>
              <th className="p-3">Status</th>
              <th className="p-3">Researched</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-charcoal-700/5 hover:bg-cream-100">
                <td className="max-w-xs truncate p-3">{r.inputUrl || r.searchTerms || "—"}</td>
                <td className="p-3"><span className="badge-neutral">{r.status.replace(/_/g, " ")}</span></td>
                <td className="p-3">{r.researchDate ? new Date(r.researchDate).toLocaleDateString() : "—"}</td>
                <td className="p-3"><Link href={`/admin/research/${r.id}`} className="text-accent-600 hover:underline">Review</Link></td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={4} className="p-6 text-center text-charcoal-500">No research items yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
