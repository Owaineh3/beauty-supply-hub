import Link from "next/link";
import { db } from "@/db/client";
import { contentPages, campaigns, referrals } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Marketing" };

export default async function AdminMarketingHubPage() {
  const [draftCount, campaignCount, referralCount] = await Promise.all([
    db.select({ c: sql<number>`count(*)` }).from(contentPages).where(eq(contentPages.status, "draft")),
    db.select({ c: sql<number>`count(*)` }).from(campaigns),
    db.select({ c: sql<number>`count(*)` }).from(referrals),
  ]);

  const sections = [
    { href: "/admin/marketing/content", label: "Content & SEO drafts", desc: `${draftCount[0]?.c ?? 0} pending approval` },
    { href: "/admin/marketing/outreach", label: "Supplier outreach", desc: `${campaignCount[0]?.c ?? 0} campaigns` },
    { href: "/admin/marketing/referrals", label: "Referral performance", desc: `${referralCount[0]?.c ?? 0} referral events` },
  ];

  return (
    <div>
      <h1 className="section-heading">Marketing</h1>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {sections.map((s) => (
          <Link key={s.href} href={s.href} className="card p-5 hover:shadow-lg">
            <p className="font-semibold text-charcoal-900">{s.label}</p>
            <p className="mt-1 text-sm text-charcoal-600">{s.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
