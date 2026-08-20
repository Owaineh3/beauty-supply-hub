import { db } from "@/db/client";
import { suppliers, countries } from "@/db/schema";
import { and, desc, eq, like, sql } from "drizzle-orm";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import { SUPPLIER_STATUSES } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Suppliers" };

export default async function AdminSuppliersPage({ searchParams }: { searchParams: { status?: string; q?: string } }) {
  const conditions = [];
  if (searchParams.status) conditions.push(eq(suppliers.status, searchParams.status));
  if (searchParams.q) conditions.push(like(sql`lower(${suppliers.businessName})`, `%${searchParams.q.toLowerCase()}%`));

  const rows = await db
    .select({ supplier: suppliers, countryName: countries.name })
    .from(suppliers)
    .leftJoin(countries, eq(suppliers.countryId, countries.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(suppliers.createdAt))
    .limit(100);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="section-heading">Suppliers</h1>
        <a href="/api/admin/suppliers/export" className="btn-secondary">Export CSV</a>
      </div>

      <form method="get" className="card mt-4 flex flex-wrap gap-3 p-4">
        <input name="q" defaultValue={searchParams.q || ""} placeholder="Search by name" className="input flex-1" />
        <select name="status" defaultValue={searchParams.status || ""} className="input w-56">
          <option value="">All statuses</option>
          {SUPPLIER_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <button type="submit" className="btn-primary">Filter</button>
      </form>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-charcoal-700/10 text-left text-xs uppercase text-charcoal-500">
            <tr>
              <th className="p-3">Business</th>
              <th className="p-3">Country</th>
              <th className="p-3">Status</th>
              <th className="p-3">Completeness</th>
              <th className="p-3">Last checked</th>
              <th className="p-3">Source</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ supplier, countryName }) => (
              <tr key={supplier.id} className="border-b border-charcoal-700/5 hover:bg-cream-100">
                <td className="p-3">
                  <Link href={`/admin/suppliers/${supplier.id}`} className="font-medium text-charcoal-900 hover:underline">
                    {supplier.businessName}
                  </Link>
                  {supplier.isDemo && <span className="badge-demo ml-2">Demo</span>}
                </td>
                <td className="p-3">{countryName || "—"}</td>
                <td className="p-3"><StatusBadge status={supplier.status} /></td>
                <td className="p-3">{supplier.profileCompleteness}%</td>
                <td className="p-3">{supplier.lastCheckedAt ? new Date(supplier.lastCheckedAt).toLocaleDateString() : "—"}</td>
                <td className="p-3">{supplier.dataSourceType || "—"}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-charcoal-500">No suppliers match this filter.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
