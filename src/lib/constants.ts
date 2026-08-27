// Central place for string-union "enums" used across the app. Kept as plain
// string constants (not DB enums) so SQLite today and Postgres tomorrow use
// exactly the same schema — see src/db/schema.ts for why.

export const USER_ROLES = ["buyer", "supplier", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SUPPLIER_TYPES = [
  "manufacturer",
  "distributor",
  "importer",
  "wholesaler",
  "private_label_manufacturer",
  "white_label_manufacturer",
  "contract_manufacturer",
] as const;
export type SupplierType = (typeof SUPPLIER_TYPES)[number];

export const SUPPLIER_TYPE_LABELS: Record<SupplierType, string> = {
  manufacturer: "Manufacturer",
  distributor: "Distributor",
  importer: "Importer",
  wholesaler: "Wholesaler",
  private_label_manufacturer: "Private-Label Manufacturer",
  white_label_manufacturer: "White-Label Manufacturer",
  contract_manufacturer: "Contract Manufacturer",
};

// Supplier status lifecycle. Order matters for the admin UI's stepper.
export const SUPPLIER_STATUSES = [
  "draft",
  "pending_review",
  "unverified",
  "public_source",
  "contacted",
  "claimed",
  "contact_verified",
  "business_verified",
  "recently_verified",
  "featured",
  "suspended",
  "archived",
] as const;
export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];

export const SUPPLIER_STATUS_LABELS: Record<SupplierStatus, string> = {
  draft: "Draft",
  pending_review: "Pending Review",
  unverified: "Unverified",
  public_source: "Info collected from public source",
  contacted: "Supplier Contacted",
  claimed: "Supplier Claimed",
  contact_verified: "Contact Verified",
  business_verified: "Business Verified",
  recently_verified: "Recently Verified",
  featured: "Featured",
  suspended: "Suspended",
  archived: "Archived",
};

// Statuses visible to the public directory (drafts/suspended/archived are hidden)
export const PUBLIC_SUPPLIER_STATUSES: SupplierStatus[] = [
  "unverified",
  "public_source",
  "contacted",
  "claimed",
  "contact_verified",
  "business_verified",
  "recently_verified",
  "featured",
];

// Statuses that count as "verified" for filtering / badges
export const VERIFIED_SUPPLIER_STATUSES: SupplierStatus[] = [
  "contact_verified",
  "business_verified",
  "recently_verified",
  "featured",
];

export const SUPPLIER_STATUS_DESCRIPTIONS: Record<SupplierStatus, string> = {
  draft: "The supplier started an application but has not submitted it yet.",
  pending_review: "Submitted by the supplier and waiting on admin review.",
  unverified: "Listed, but no part of this profile has been independently checked.",
  public_source:
    "Information was gathered from the supplier's own public website or listings by our research team. It has not been confirmed with the supplier.",
  contacted: "Our team has reached out to this supplier to confirm details or invite them to claim their listing.",
  claimed: "This business has claimed and taken ownership of its listing, but details are not yet verified.",
  contact_verified: "We confirmed a real point of contact at this business (e.g. a reply to email or phone).",
  business_verified: "We confirmed this is a real, operating business (e.g. registration, website, or documentation review).",
  recently_verified: "Business details were reconfirmed within the last 90 days.",
  featured: "This supplier has purchased featured placement. Featured status is not an endorsement of quality.",
  suspended: "Temporarily hidden from search pending an admin review (e.g. a report was filed).",
  archived: "No longer an active listing.",
};

export const BUYER_REQUEST_STATUSES = [
  "new",
  "matching",
  "sent_to_suppliers",
  // Set when we chase the buyer. Distinct from "responses_received", which
  // must only mean a supplier actually replied.
  "followed_up",
  "responses_received",
  "buyer_contacted",
  "completed",
  "no_match",
  "closed",
] as const;
export type BuyerRequestStatus = (typeof BUYER_REQUEST_STATUSES)[number];

export const CLAIM_STATUSES = ["pending", "approved", "rejected"] as const;

export const RESEARCH_STATUSES = [
  "queued",
  "researched",
  "needs_review",
  "approved",
  "rejected",
  "saved_for_later",
  "failed",
] as const;
export type ResearchStatus = (typeof RESEARCH_STATUSES)[number];

export const CONTENT_STATUSES = ["draft", "approved", "published"] as const;

// category_page, country_page, supplier_spotlight, newsletter, and
// social_draft have dedicated generators in src/lib/content.ts. The rest
// are authored manually by an admin (see /admin/marketing/content/new) —
// still stored the same way, still draft -> approved -> published.
export const CONTENT_TYPES = [
  "category_page",
  "country_page",
  "region_page",
  "supplier_spotlight",
  "comparison",
  "buyer_guide",
  "moq_guide",
  "private_label_education",
  "sourcing_checklist",
  "faq",
  "newsletter",
  "social_draft",
] as const;
export const CONTENT_TYPE_LABELS: Record<(typeof CONTENT_TYPES)[number], string> = {
  category_page: "Category page",
  country_page: "Country page",
  region_page: "Region page",
  supplier_spotlight: "Supplier spotlight",
  comparison: "Manufacturer comparison",
  buyer_guide: "Buyer guide",
  moq_guide: "MOQ guide",
  private_label_education: "Private-label education",
  sourcing_checklist: "Product sourcing checklist",
  faq: "FAQ page",
  newsletter: "Newsletter",
  social_draft: "Social media draft",
};
export const CAMPAIGN_TYPES = [
  "supplier_outreach",
  "buyer_sequence",
  "supplier_sequence",
  "newsletter",
  "social",
  "referral",
] as const;

export const PAYMENT_TYPES = [
  "featured_listing",
  "verified_package",
  "premium_buyer",
  "sponsored_category",
  "comparison_report",
] as const;

export const AUTOMATION_JOB_NAMES = [
  "supplier_onboarding_reminders",
  "supplier_verification_reminders",
  "buyer_request_followups",
  "supplier_outreach_followups",
  "weekly_newsletter_draft",
  "weekly_content_draft",
  "failed_email_retries",
  "expire_featured_listings",
  "duplicate_detection",
  "stale_profile_detection",
  "database_cleanup",
] as const;

// Default matching-engine weights (percent, must sum to 100). Configurable
// at runtime via the `settings` table (key = "matching_weights").
export const DEFAULT_MATCHING_WEIGHTS = {
  categoryMatch: 30,
  keywordMatch: 20,
  countryShippingMatch: 20,
  verificationStatus: 10,
  responseRate: 10,
  profileCompleteness: 5,
  featuredStatus: 5,
};

export const DEMO_DATA_NOTICE =
  "Demo data — replace with real supplier research before launch.";
