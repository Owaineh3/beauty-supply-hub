import type { JobName } from "@/lib/jobs/runner";
import {
  supplierOnboardingReminders,
  supplierVerificationReminders,
  buyerRequestFollowups,
  supplierOutreachFollowups,
  weeklyNewsletterDraft,
  weeklyContentDraft,
  failedEmailRetries,
  expireFeaturedListings,
  duplicateDetection,
  staleProfileDetection,
  databaseCleanup,
} from "@/lib/jobs/definitions";

export const JOB_REGISTRY: Record<JobName, () => Promise<{ summary: string; payload?: Record<string, unknown> }>> = {
  supplier_onboarding_reminders: supplierOnboardingReminders,
  supplier_verification_reminders: supplierVerificationReminders,
  buyer_request_followups: buyerRequestFollowups,
  supplier_outreach_followups: supplierOutreachFollowups,
  weekly_newsletter_draft: weeklyNewsletterDraft,
  weekly_content_draft: weeklyContentDraft,
  failed_email_retries: failedEmailRetries,
  expire_featured_listings: expireFeaturedListings,
  duplicate_detection: duplicateDetection,
  stale_profile_detection: staleProfileDetection,
  database_cleanup: databaseCleanup,
};
