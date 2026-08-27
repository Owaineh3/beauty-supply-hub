// Supplier outreach: CSV import → dedupe → personalized invite → tracked
// campaign. Sending is conservative by design (see checkRateLimit-style
// caps in the jobs runner) and every contact can stop the sequence by
// replying, registering, opting out, or being marked not interested — see
// src/lib/jobs/outreachFollowups.ts for the step-advancing logic.

import { db } from "@/db/client";
import { campaigns, campaignContacts, campaignEvents } from "@/db/schema";
import { and, eq, isNull, or } from "drizzle-orm";
import { sendEmail, isSuppressed } from "@/lib/email/provider";
import { supplierInvitationEmail } from "@/lib/email/templates";
import { slugify } from "@/lib/queries/suppliers";
import { unsubscribeUrl } from "@/lib/unsubscribeToken";

export type CsvRow = {
  businessName?: string;
  website?: string;
  country?: string;
  category?: string;
  email?: string;
  phone?: string;
  socialLink?: string;
  sourceUrl?: string;
  notes?: string;
};

// Minimal CSV parser: handles quoted fields with embedded commas/newlines,
// which is enough for the admin-uploaded outreach lists this feature
// targets (no external dependency needed).
export function parseCsv(text: string): CsvRow[] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];

  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, ""));
  const fieldMap: Record<string, keyof CsvRow> = {
    businessname: "businessName",
    business: "businessName",
    name: "businessName",
    website: "website",
    country: "country",
    category: "category",
    email: "email",
    phone: "phone",
    socialmedia: "socialLink",
    social: "socialLink",
    sociallink: "socialLink",
    sourceurl: "sourceUrl",
    notes: "notes",
  };

  return rows.slice(1).filter((r) => r.some((c) => c.trim())).map((r) => {
    const out: CsvRow = {};
    header.forEach((h, i) => {
      const key = fieldMap[h];
      if (key) (out as any)[key] = (r[i] || "").trim();
    });
    return out;
  });
}

export async function getOrCreateOutreachCampaign(name: string) {
  const [existing] = await db.select().from(campaigns).where(and(eq(campaigns.type, "supplier_outreach"), eq(campaigns.name, name))).limit(1);
  if (existing) return existing;
  const [created] = await db.insert(campaigns).values({ name, type: "supplier_outreach", status: "active" }).returning();
  return created;
}

export async function importOutreachCsv(csvText: string, campaignName: string) {
  const rows = parseCsv(csvText);
  const campaign = await getOrCreateOutreachCampaign(campaignName);

  let imported = 0;
  let duplicates = 0;
  let suppressed = 0;
  let sent = 0;

  for (const row of rows) {
    if (!row.email) continue;
    const email = row.email.toLowerCase().trim();

    const [existingContact] = await db
      .select()
      .from(campaignContacts)
      .where(and(eq(campaignContacts.campaignId, campaign.id), eq(campaignContacts.email, email)))
      .limit(1);
    if (existingContact) {
      duplicates++;
      continue;
    }

    const isEmailSuppressed = await isSuppressed(email);

    const [contact] = await db
      .insert(campaignContacts)
      .values({
        campaignId: campaign.id,
        businessName: row.businessName,
        website: row.website,
        country: row.country,
        category: row.category,
        email,
        phone: row.phone,
        socialLink: row.socialLink,
        sourceUrl: row.sourceUrl,
        notes: row.notes,
        status: isEmailSuppressed ? "suppressed" : "queued",
      })
      .returning();
    imported++;

    if (isEmailSuppressed) {
      suppressed++;
      continue;
    }

    const claimSlug = slugify(row.businessName || email);
    const appBase = process.env.PUBLIC_APP_URL || "";
    const { subject, html } = supplierInvitationEmail({
      businessName: row.businessName || "there",
      category: row.category || "beauty products",
      claimUrl: `${appBase}/claim?q=${encodeURIComponent(row.businessName || "")}`,
      unsubscribeUrl: unsubscribeUrl(email, appBase),
      sourceUrl: row.sourceUrl || null,
    });

    const result = await sendEmail({ to: email, subject, html, tag: "supplier_outreach_invite" });

    // `delivered`, not `ok`: in console mode (no EMAIL_API_KEY) `ok` is true
    // while nothing was sent. Marking contacts "invited" on `ok` meant a
    // production deploy without a mail key reported hundreds of invitations
    // sent, started follow-up sequences, and drove the admin dashboard's
    // "Outreach sent" metric — all from console logs.
    await db
      .update(campaignContacts)
      .set({
        status: result.delivered ? "invited" : "queued",
        currentStep: result.delivered ? 1 : 0,
        nextSendAt: result.delivered ? new Date(Date.now() + 4 * 24 * 60 * 60 * 1000) : null,
      })
      .where(eq(campaignContacts.id, contact.id));

    await db.insert(campaignEvents).values({
      campaignId: campaign.id,
      contactId: contact.id,
      type: result.delivered ? "sent" : "note",
      meta: JSON.stringify(result.delivered ? { step: "invite" } : { error: result.error || "not delivered (no email provider configured)" }),
    });

    if (result.delivered) sent++;
  }

  return { campaignId: campaign.id, totalRows: rows.length, imported, duplicates, suppressed, sent };
}
