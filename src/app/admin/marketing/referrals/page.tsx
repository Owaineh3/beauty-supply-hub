import { db } from "@/db/client";
import { referrals, users } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Referrals" };

export default async function AdminReferralsPage() {
  const rows = await db
    .select({ referral: referrals, ownerName: users.name, ownerEmail: users.email })
    .from(referrals)
    .innerJoin(users, eq(referrals.ownerUserId, users.id))
    .orderBy(desc(referrals.createdAt))
    .limit(200);

  const byOwner = new Map<string, number>();
  for (const r of rows) {
    byOwner.set(r.ownerEmail, (byOwner.get(r.ownerEmail) || 0) + 1);
  }
  const leaderboard = [...byOwner.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  return (
    <div>
      <h1 className="section-heading">Referral performance</h1>

      <div className="card mt-6 p-5">
        <p className="font-semibold text-charcoal-900">Top referrers</p>
        <div className="mt-3 space-y-1 text-sm">
          {leaderboard.map(([email, count]) => (
            <div key={email} className="flex justify-between border-b border-charcoal-700/5 py-1.5">
              <span>{email}</span>
              <span className="text-charcoal-500">{count} referral event{count === 1 ? "" : "s"}</span>
            </div>
          ))}
          {leaderboard.length === 0 && <p className="text-charcoal-500">No referral activity yet.</p>}
        </div>
      </div>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-charcoal-700/10 text-left text-xs uppercase text-charcoal-500">
            <tr>
              <th className="p-3">Referrer</th>
              <th className="p-3">Referred</th>
              <th className="p-3">Milestone</th>
              <th className="p-3">Reward status</th>
              <th className="p-3">Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ referral, ownerEmail }) => (
              <tr key={referral.id} className="border-b border-charcoal-700/5">
                <td className="p-3">{ownerEmail}</td>
                <td className="p-3">{referral.referredEmail || "—"}</td>
                <td className="p-3 capitalize">{referral.milestone.replace(/_/g, " ")}</td>
                <td className="p-3 capitalize">{referral.rewardStatus}</td>
                <td className="p-3">{new Date(referral.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-charcoal-500">No referrals yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
