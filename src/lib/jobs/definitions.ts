import { db } from "@/db/client";
import {
  suppliers,
  campaignContacts,
  campaignEvents,
  buyerRequests,
  matches,
  featuredPlacements,
  notifications,
  automationJobs,
  users,
} from "@/db/schema";
import { and, eq, lt, lte, isNull, inArray, sql, desc } from "drizzle-orm";
import { sendEmail, isSuppressed } from "@/lib/email/provider";
import { supplierIncompleteReminderEmail, buyerRequestUpdateEmail, genericNotificationEmail, supplierInvitationEmail } from "@/lib/email/templates";
import { notifyAdmin, notifyUser } from "@/lib/notify";
import { generateWeeklyNewsletterDraft, generateCategoryPageDraft, generateCountryPageDraft } from "@/lib/content";
import { categories, countries, contentPages } from "@/db/schema";
import type { JobResult } from "@/lib/jobs/runner";

const DAY = 24 * 60 * 60 * 1000;

export async function supplierOnboardingReminders(): Promise<JobResult> {
  const cutoff = new Date(Date.now() - 3 * DAY);
  const rows = await db
    .select()
    .from(suppliers)
    .where(and(inArray(suppliers.status, ["draft", "pending_review"]), lt(suppliers.updatedAt, cutoff)));

  let sent = 0;
  for (const s of rows) {
    if (!s.businessEmail || (await isSuppressed(s.businessEmail))) continue;
    const missing: string[] = [];
    if (!s.description) missing.push("Business description");
    if (!s.minOrderQuantity) missing.push("Minimum order quantity");
    if (!s.catalogueUrl) missing.push("Catalogue");
    if (missing.length === 0) continue;

    const { subject, html } = supplierIncompleteReminderEmail({
      businessName: s.businessName,
      missingFields: missing,
      dashboardUrl: `${process.env.PUBLIC_APP_URL || ""}/supplier/dashboard/profile`,
    });
    const result = await sendEmail({ to: s.businessEmail, subject, html, tag: "supplier_incomplete_reminder" });
    if (result.ok) sent++;
  }
  return { summary: `Reminded ${sent} of ${rows.length} incomplete supplier profile(s).` };
}

export async function supplierVerificationReminders(): Promise<JobResult> {
  const cutoff = new Date(Date.now() - 30 * DAY);
  const rows = await db
    .select()
    .from(suppliers)
    .where(and(eq(suppliers.status, "unverified"), lt(suppliers.updatedAt, cutoff)));

  let notified = 0;
  for (const s of rows) {
    if (!s.ownerUserId) continue;
    await notifyUser({
      userId: s.ownerUserId,
      type: "verification_reminder",
      title: "Request verification to build buyer trust",
      body: `${s.businessName} has been unverified for a while — request a verification review from your dashboard.`,
      link: "/supplier/dashboard",
    });
    notified++;
  }
  return { summary: `Sent ${notified} verification reminder(s).` };
}

export async function buyerRequestFollowups(): Promise<JobResult> {
  const cutoff = new Date(Date.now() - 3 * DAY);
  const rows = await db
    .select()
    .from(buyerRequests)
    .where(and(eq(buyerRequests.status, "sent_to_suppliers"), lt(buyerRequests.updatedAt, cutoff)));

  let followedUp = 0;
  for (const r of rows) {
    const matchCount = (await db.select({ c: sql<number>`count(*)` }).from(matches).where(eq(matches.buyerRequestId, r.id)))[0]?.c ?? 0;
    const { subject, html } = buyerRequestUpdateEmail({
      name: r.name,
      matchCount,
      requestUrl: `${process.env.PUBLIC_APP_URL || ""}/buyer/dashboard`,
    });
    const result = await sendEmail({ to: r.email, subject, html, tag: "buyer_request_followup" });
    if (result.ok) {
      await db.update(buyerRequests).set({ status: "responses_received", updatedAt: new Date() }).where(eq(buyerRequests.id, r.id));
      followedUp++;
    }
  }
  return { summary: `Followed up on ${followedUp} of ${rows.length} sourcing request(s).` };
}

export async function supplierOutreachFollowups(): Promise<JobResult> {
  const now = new Date();
  const due = await db
    .select()
    .from(campaignContacts)
    .where(and(lte(campaignContacts.nextSendAt, now), inArray(campaignContacts.status, ["invited", "followed_up_1"])));

  let sent = 0;
  for (const contact of due) {
    if (!contact.email || (await isSuppressed(contact.email))) continue;

    const { subject, html } = supplierInvitationEmail({
      businessName: contact.businessName || "there",
      category: contact.category || "beauty products",
      claimUrl: `${process.env.PUBLIC_APP_URL || ""}/claim?q=${encodeURIComponent(contact.businessName || "")}`,
    });
    const result = await sendEmail({ to: contact.email, subject: `Following up: ${subject}`, html, tag: "supplier_outreach_followup" });

    const nextStatus = contact.status === "invited" ? "followed_up_1" : "followed_up_2";
    const hasMoreSteps = nextStatus !== "followed_up_2" ? true : false;

    await db
      .update(campaignContacts)
      .set({
        status: nextStatus,
        currentStep: contact.currentStep + 1,
        nextSendAt: hasMoreSteps ? new Date(Date.now() + 5 * DAY) : null,
        updatedAt: new Date(),
      })
      .where(eq(campaignContacts.id, contact.id));

    await db.insert(campaignEvents).values({
      campaignId: contact.campaignId,
      contactId: contact.id,
      type: result.ok ? "sent" : "note",
      meta: JSON.stringify({ step: nextStatus, error: result.ok ? undefined : result.error }),
    });
    if (result.ok) sent++;
  }
  return { summary: `Sent ${sent} outreach follow-up(s) to ${due.length} due contact(s).` };
}

export async function weeklyNewsletterDraft(): Promise<JobResult> {
  const page = await generateWeeklyNewsletterDraft();
  await notifyAdmin({ type: "newsletter_draft_ready", title: "Weekly newsletter draft ready for review", link: "/admin/marketing/content" });
  return { summary: `Generated newsletter draft "${page.title}".`, payload: { contentPageId: page.id } };
}

export async function weeklyContentDraft(): Promise<JobResult> {
  // Generate a page for one category and one country that don't have a
  // published page yet, so the content queue keeps filling without
  // spamming duplicates (see spec: "avoid creating thousands of low-quality
  // SEO pages").
  const [categoryWithoutPage] = await db
    .select()
    .from(categories)
    .leftJoin(contentPages, and(eq(contentPages.relatedCategoryId, categories.id), eq(contentPages.type, "category_page")))
    .where(isNull(contentPages.id))
    .limit(1);
  const [countryWithoutPage] = await db
    .select()
    .from(countries)
    .leftJoin(contentPages, and(eq(contentPages.relatedCountryId, countries.id), eq(contentPages.type, "country_page")))
    .where(isNull(contentPages.id))
    .limit(1);

  const created: string[] = [];
  if (categoryWithoutPage?.categories) {
    const page = await generateCategoryPageDraft(categoryWithoutPage.categories.id);
    created.push(page.title);
  }
  if (countryWithoutPage?.countries) {
    const page = await generateCountryPageDraft(countryWithoutPage.countries.id);
    created.push(page.title);
  }
  if (created.length > 0) {
    await notifyAdmin({ type: "content_draft_ready", title: `${created.length} new content draft(s) ready for review`, link: "/admin/marketing/content" });
  }
  return { summary: created.length ? `Generated: ${created.join(", ")}.` : "No new category/country pages needed this run." };
}

export async function failedEmailRetries(): Promise<JobResult> {
  const failedEvents = await db
    .select()
    .from(campaignEvents)
    .where(eq(campaignEvents.type, "note"))
    .orderBy(desc(campaignEvents.createdAt))
    .limit(50);

  let retried = 0;
  for (const evt of failedEvents) {
    if (!evt.contactId) continue;
    let meta: any = {};
    try {
      meta = evt.meta ? JSON.parse(evt.meta) : {};
    } catch {}
    if (!meta.error) continue;

    const [contact] = await db.select().from(campaignContacts).where(eq(campaignContacts.id, evt.contactId)).limit(1);
    if (!contact || !contact.email || (await isSuppressed(contact.email))) continue;

    const { subject, html } = genericNotificationEmail({ title: "Following up", body: "We wanted to make sure our last message reached you." });
    const result = await sendEmail({ to: contact.email, subject, html, tag: "retry" });
    if (result.ok) {
      retried++;
      await db.insert(campaignEvents).values({ campaignId: contact.campaignId, contactId: contact.id, type: "sent", meta: JSON.stringify({ retry: true }) });
    }
  }
  return { summary: `Retried ${retried} previously failed email send(s).` };
}

export async function expireFeaturedListings(): Promise<JobResult> {
  const now = new Date();
  const expired = await db.select().from(suppliers).where(and(eq(suppliers.isFeatured, true), lt(suppliers.featuredUntil, now)));

  for (const s of expired) {
    await db.update(suppliers).set({ isFeatured: false, featuredUntil: null, updatedAt: new Date() }).where(eq(suppliers.id, s.id));
  }
  await db.update(featuredPlacements).set({ status: "expired" }).where(lt(featuredPlacements.endDate, now));

  return { summary: `Expired ${expired.length} featured placement(s).` };
}

export async function duplicateDetection(): Promise<JobResult> {
  const rows = await db.select({ id: suppliers.id, businessName: suppliers.businessName, website: suppliers.website }).from(suppliers);
  const seen = new Map<string, string[]>();
  for (const s of rows) {
    const key = (s.website || s.businessName).toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key)!.push(s.id);
  }
  const duplicateGroups = [...seen.values()].filter((ids) => ids.length > 1);
  if (duplicateGroups.length > 0) {
    await notifyAdmin({
      type: "duplicate_candidates",
      title: `${duplicateGroups.length} possible duplicate supplier group(s) found`,
      body: duplicateGroups.map((g) => g.join(", ")).join(" | "),
      link: "/admin/suppliers",
    });
  }
  return { summary: `Found ${duplicateGroups.length} possible duplicate group(s).` };
}

export async function staleProfileDetection(): Promise<JobResult> {
  const cutoff = new Date(Date.now() - 90 * DAY);
  const stale = await db
    .select()
    .from(suppliers)
    .where(and(inArray(suppliers.status, ["unverified", "public_source", "contact_verified", "business_verified", "recently_verified", "featured"]), lt(suppliers.lastCheckedAt, cutoff)));

  if (stale.length > 0) {
    await notifyAdmin({
      type: "stale_profiles",
      title: `${stale.length} supplier profile(s) haven't been checked in 90+ days`,
      body: stale.slice(0, 10).map((s) => s.businessName).join(", "),
      link: "/admin/suppliers",
    });
  }
  return { summary: `${stale.length} stale profile(s) flagged for review.` };
}

export async function databaseCleanup(): Promise<JobResult> {
  const cutoff = new Date(Date.now() - 90 * DAY);
  const oldReadNotifications = await db.delete(notifications).where(and(eq(notifications.audience, "admin"), lt(notifications.createdAt, cutoff))).returning();

  const allJobs = await db.select({ id: automationJobs.id }).from(automationJobs).orderBy(desc(automationJobs.createdAt));
  let prunedJobs = 0;
  if (allJobs.length > 500) {
    const toDelete = allJobs.slice(500);
    for (const j of toDelete) {
      await db.delete(automationJobs).where(eq(automationJobs.id, j.id));
      prunedJobs++;
    }
  }

  return { summary: `Cleaned up ${oldReadNotifications.length} old notification(s) and ${prunedJobs} old job log(s).` };
}
