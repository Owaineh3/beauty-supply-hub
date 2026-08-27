// Send-idempotency helpers.
//
// Scheduled jobs previously re-sent to the same recipients on every run
// because their selection predicate was unchanged by a successful send.
// These helpers give every job a cheap "have I already contacted this person
// about this recently?" check without needing a bespoke column per job.
import { db } from "@/db/client";
import { emailDispatchLog } from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";

/** True if `kind` was already sent to `recipientKey` within `withinMs`. */
export async function alreadySent(kind: string, recipientKey: string, withinMs: number): Promise<boolean> {
  const since = new Date(Date.now() - withinMs);
  const [row] = await db
    .select({ id: emailDispatchLog.id })
    .from(emailDispatchLog)
    .where(
      and(
        eq(emailDispatchLog.kind, kind),
        eq(emailDispatchLog.recipientKey, recipientKey.toLowerCase().trim()),
        gt(emailDispatchLog.createdAt, since)
      )
    )
    .limit(1);
  return Boolean(row);
}

export async function recordSend(kind: string, recipientKey: string, delivered: boolean, meta?: Record<string, unknown>) {
  await db.insert(emailDispatchLog).values({
    kind,
    recipientKey: recipientKey.toLowerCase().trim(),
    delivered,
    meta: meta ? JSON.stringify(meta) : undefined,
  });
}

/** How long to wait before re-contacting the same recipient for a given tag. */
export const COOLDOWN = {
  supplier_incomplete_reminder: 14 * 24 * 60 * 60 * 1000,
  verification_reminder: 30 * 24 * 60 * 60 * 1000,
  buyer_request_followup: 7 * 24 * 60 * 60 * 1000,
  stale_profile_admin_digest: 7 * 24 * 60 * 60 * 1000,
  outreach_retry: 30 * 24 * 60 * 60 * 1000,
} as const;
