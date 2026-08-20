import { db } from "@/db/client";
import { suppliers } from "@/db/schema";
import { like, sql } from "drizzle-orm";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Claim your listing" };

export default async function ClaimSearchPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = searchParams.q?.trim();
  const results = q
    ? await db
        .select()
        .from(suppliers)
        .where(like(sql`lower(${suppliers.businessName})`, `%${q.toLowerCase()}%`))
        .limit(10)
    : [];

  return (
    <div className="container-page max-w-2xl py-14">
      <h1 className="section-heading">Claim your listing</h1>
      <p className="mt-3 text-charcoal-600">
        Search for your business below. If we've already researched your company, you can claim the listing to take
        ownership and edit it. If it's not listed yet, submit a new free listing instead.
      </p>

      <form method="get" className="card mt-6 flex gap-2 p-3">
        <input name="q" defaultValue={q || ""} placeholder="Search by business name" className="input flex-1 border-0 focus:ring-0" />
        <button type="submit" className="btn-primary">Search</button>
      </form>

      {q && (
        <div className="mt-6 space-y-3">
          {results.length === 0 ? (
            <div className="card p-6">
              <p className="text-charcoal-700">No matching listing found for "{q}".</p>
              <Link href="/supplier/onboarding" className="btn-primary mt-4 inline-flex">Submit a new listing instead</Link>
            </div>
          ) : (
            results.map((s) => (
              <div key={s.id} className="card flex items-center justify-between p-4">
                <span className="font-medium text-charcoal-900">{s.businessName}</span>
                <Link href={`/claim/${s.slug}`} className="btn-secondary">Claim this listing</Link>
              </div>
            ))
          )}
        </div>
      )}

      <div className="mt-10 border-t border-charcoal-700/10 pt-6 text-sm text-charcoal-600">
        Don't see your business at all?{" "}
        <Link href="/supplier/onboarding" className="text-accent-600 hover:underline">Submit a free listing</Link>.
      </div>
    </div>
  );
}
