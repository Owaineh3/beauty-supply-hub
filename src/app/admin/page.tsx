import { db } from "@/db/client";
import { suppliers, buyerRequests, payments, campaignEvents, automationJobs, notifications } from "@/db/schema";
import { sql, eq, inArray, gte } from "drizzle-orm";
import { VERIFIED_SUPPLIER_STATUSES } from "@/lib/constants";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin overview" };

async function count(table: any, where?: any) {
  const rows = where ? await db.select({ c: sql<number>`count(*)` }).from(table).where(where) : await db.select({ c: sql<number>`count(*)` }).from(table);
  return rows[0]?.c ?? 0;
}

export default async function AdminOverviewPage() {
  const [
    totalSuppliers,
    publishedSuppliers,
    researchedSuppliers,
    verifiedSuppliers,
    pendingReview,
    buyerRequestCount,
    unmatchedRequests,
    paidListings,
    revenueRows,
    outreachSent,
    outreachReplied,
    failedJobs,
    unreadAdminNotifications,
  ] = await Promise.all([
    count(suppliers),
    count(suppliers, sql`${suppliers.status} not in ('draft','pending_review')`),
    count(suppliers, eq(suppliers.dataSourceType, "admin_research")),
    count(suppliers, inArray(suppliers.status, VERIFIED_SUPPLIER_STATUSES)),
    count(suppliers, eq(suppliers.status, "pending_review")),
    count(buyerRequests),
    count(buyerRequests, eq(buyerRequests.status, "no_match")),
    count(payments, eq(payments.status, "paid")),
    db.select({ total: sql<number>`coalesce(sum(${payments.amountCents}),0)` }).from(payments).where(eq(payments.status, "paid")),
    count(campaignEvents, eq(campaignEvents.type, "sent")),
    count(campaignEvents, eq(campaignEvents.type, "replied")),
    count(automationJobs, eq(automationJobs.status, "failed")),
    count(notifications, sql`${notifications.audience} = 'admin' and ${notifications.readAt} is null`),
  ]);

  const revenueCents = revenueRows[0]?.total ?? 0;
  const responseRate = outreachSent > 0 ? Math.round((outreachReplied / outreachSent) * 100) : 0;

  const cards = [
    { label: "Total suppliers", value: totalSuppliers },
    { label: "Published suppliers", value: publishedSuppliers },
    { label: "Researched suppliers", value: researchedSuppliers },
    { label: "Verified suppliers", value: verifiedSuppliers },
    { label: "Pending reviews", value: pendingReview, href: "/admin/suppliers?status=pending_review" },
    { label: "Buyer requests", value: buyerRequestCount, href: "/admin/buyer-requests" },
    { label: "Unmatched requests", value: unmatchedRequests, href: "/admin/buyer-requests?status=no_match" },
    { label: "Paid listings", value: paidListings },
    { label: "Monthly revenue", value: `$${(revenueCents / 100).toFixed(2)}` },
    { label: "Outreach sent", value: outreachSent },
    { label: "Outreach response rate", value: `${responseRate}%` },
    { label: "Failed automation jobs", value: failedJobs, href: "/admin/automation" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="section-heading">Overview</h1>
        {unreadAdminNotifications > 0 && (
          <span className="badge-warn">{unreadAdminNotifications} unread notification{unreadAdminNotifications === 1 ? "" : "s"}</span>
        )}
      </div>
      <p className="mt-2 text-sm text-charcoal-600">
        This is the weekly control panel — review new submissions, research results, and automation failures here.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => {
          const content = (
            <div className="card p-5">
              <p className="text-2xl font-semibold text-charcoal-900">{c.value}</p>
              <p className="mt-1 text-xs text-charcoal-500">{c.label}</p>
            </div>
          );
          return c.href ? <Link key={c.label} href={c.href}>{content}</Link> : <div key={c.label}>{content}</div>;
        })}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link href="/admin/suppliers?status=pending_review" className="card p-5 hover:shadow-lg">
          <p className="font-semibold text-charcoal-900">Review pending suppliers</p>
          <p className="mt-1 text-sm text-charcoal-600">Approve or reject new submissions.</p>
        </Link>
        <Link href="/admin/research" className="card p-5 hover:shadow-lg">
          <p className="font-semibold text-charcoal-900">Research queue</p>
          <p className="mt-1 text-sm text-charcoal-600">Review draft profiles before publishing.</p>
        </Link>
        <Link href="/admin/automation" className="card p-5 hover:shadow-lg">
          <p className="font-semibold text-charcoal-900">Automation health</p>
          <p className="mt-1 text-sm text-charcoal-600">Check failed jobs and retry them.</p>
        </Link>
      </div>
    </div>
  );
}
