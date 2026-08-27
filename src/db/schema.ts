// BeautySupply Hub — Drizzle ORM schema (SQLite)
//
// SQLite is the default datastore: free, zero-setup, file-based, and
// sufficient for the MVP's traffic. To move to Postgres later (e.g. a free
// Supabase/Neon/Railway tier), swap `drizzle-orm/better-sqlite3` for
// `drizzle-orm/node-postgres` in src/db/client.ts, change the column
// helpers below from sqlite-core to pg-core, and run `drizzle-kit generate`
// again. Status/role/type fields are plain TEXT columns validated by
// TypeScript unions + zod in src/lib/constants.ts, so no enum migration is
// needed for that step.

import { sqliteTable, text, integer, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`);
const updatedAt = () => integer("updated_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`);

// ---------------------------------------------------------------------------
// Identity & access
// ---------------------------------------------------------------------------

export const organizations = sqliteTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  kind: text("kind").notNull(), // buyer | supplier
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull(),
  passwordHash: text("password_hash"),
  name: text("name"),
  phone: text("phone"),
  role: text("role").notNull().default("buyer"), // buyer | supplier | admin
  emailVerified: integer("email_verified", { mode: "timestamp" }),
  organizationId: text("organization_id").references(() => organizations.id),
  referralCode: text("referral_code"),
  referredByCode: text("referred_by_code"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  emailIdx: uniqueIndex("users_email_idx").on(t.email),
  referralCodeIdx: uniqueIndex("users_referral_code_idx").on(t.referralCode),
  roleIdx: index("users_role_idx").on(t.role),
}));

// ---------------------------------------------------------------------------
// Taxonomy
// ---------------------------------------------------------------------------

export const categories = sqliteTable("categories", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description"),
  parentId: text("parent_id"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
}, (t) => ({
  slugIdx: uniqueIndex("categories_slug_idx").on(t.slug),
  parentIdx: index("categories_parent_idx").on(t.parentId),
}));

export const regions = sqliteTable("regions", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  createdAt: createdAt(),
}, (t) => ({
  nameIdx: uniqueIndex("regions_name_idx").on(t.name),
  slugIdx: uniqueIndex("regions_slug_idx").on(t.slug),
}));

export const countries = sqliteTable("countries", {
  id: id(),
  name: text("name").notNull(),
  code: text("code").notNull(),
  regionId: text("region_id").references(() => regions.id),
  isTargetSupplierRegion: integer("is_target_supplier_region", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
}, (t) => ({
  nameIdx: uniqueIndex("countries_name_idx").on(t.name),
  codeIdx: uniqueIndex("countries_code_idx").on(t.code),
  regionIdx: index("countries_region_idx").on(t.regionId),
}));

// ---------------------------------------------------------------------------
// Suppliers
// ---------------------------------------------------------------------------

export const suppliers = sqliteTable("suppliers", {
  id: id(),
  slug: text("slug").notNull(),
  businessName: text("business_name").notNull(),

  logoUrl: text("logo_url"),
  coverImageUrl: text("cover_image_url"),
  description: text("description"),

  supplierType: text("supplier_type").notNull(),

  countryId: text("country_id").references(() => countries.id),
  cityRegion: text("city_region"),

  productKeywords: text("product_keywords"),

  minOrderQuantity: integer("min_order_quantity"),
  minOrderUnit: text("min_order_unit").default("units"),
  sampleAvailable: integer("sample_available", { mode: "boolean" }).notNull().default(false),
  privateLabelAvailable: integer("private_label_available", { mode: "boolean" }).notNull().default(false),
  whiteLabelAvailable: integer("white_label_available", { mode: "boolean" }).notNull().default(false),
  customFormulationAvailable: integer("custom_formulation_available", { mode: "boolean" }).notNull().default(false),
  packagingOptions: text("packaging_options"),
  manufacturingCapabilities: text("manufacturing_capabilities"),
  priceRange: text("price_range"),
  leadTimeEstimate: text("lead_time_estimate"),

  deliveryOptions: text("delivery_options"),
  paymentMethods: text("payment_methods"),

  website: text("website"),
  catalogueUrl: text("catalogue_url"),
  businessEmail: text("business_email"),
  businessPhone: text("business_phone"),
  socialLinks: text("social_links"), // JSON string

  status: text("status").notNull().default("draft"),

  isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
  featuredUntil: integer("featured_until", { mode: "timestamp" }),

  profileCompleteness: integer("profile_completeness").notNull().default(0),
  responseRate: real("response_rate"),
  leadsReceived: integer("leads_received").notNull().default(0),
  leadsResponded: integer("leads_responded").notNull().default(0),

  lastCheckedAt: integer("last_checked_at", { mode: "timestamp" }),
  sourceUrl: text("source_url"),
  dataSourceType: text("data_source_type"),
  adminNotes: text("admin_notes"),

  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),

  ownerUserId: text("owner_user_id").references(() => users.id),

  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  slugIdx: uniqueIndex("suppliers_slug_idx").on(t.slug),
  statusIdx: index("suppliers_status_idx").on(t.status),
  typeIdx: index("suppliers_type_idx").on(t.supplierType),
  countryIdx: index("suppliers_country_idx").on(t.countryId),
  featuredIdx: index("suppliers_featured_idx").on(t.isFeatured),
  nameIdx: index("suppliers_name_idx").on(t.businessName),
  // Added: these columns are used in WHERE / ORDER BY on the directory
  // search, the supplier dashboard, and three scheduled jobs, and were
  // previously unindexed (ownerUserId is an FK with no index).
  ownerIdx: index("suppliers_owner_idx").on(t.ownerUserId),
  updatedAtIdx: index("suppliers_updatedat_idx").on(t.updatedAt),
  createdAtIdx: index("suppliers_createdat_idx").on(t.createdAt),
  lastCheckedIdx: index("suppliers_lastchecked_idx").on(t.lastCheckedAt),
  completenessIdx: index("suppliers_completeness_idx").on(t.profileCompleteness),
  moqIdx: index("suppliers_moq_idx").on(t.minOrderQuantity),
}));

export const supplierCategories = sqliteTable("supplier_categories", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  categoryId: text("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
}, (t) => ({
  uniq: uniqueIndex("supplier_categories_uniq").on(t.supplierId, t.categoryId),
  categoryIdx: index("supplier_categories_category_idx").on(t.categoryId),
}));

export const supplierShippingRegions = sqliteTable("supplier_shipping_regions", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  regionId: text("region_id").notNull().references(() => regions.id, { onDelete: "cascade" }),
}, (t) => ({
  uniq: uniqueIndex("supplier_shipping_regions_uniq").on(t.supplierId, t.regionId),
  regionIdx: index("supplier_shipping_regions_region_idx").on(t.regionId),
}));

export const brands = sqliteTable("brands", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: createdAt(),
}, (t) => ({
  supplierIdx: index("brands_supplier_idx").on(t.supplierId),
}));

export const products = sqliteTable("products", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  categoryId: text("category_id").references(() => categories.id),
  keywords: text("keywords"),
  createdAt: createdAt(),
}, (t) => ({
  supplierIdx: index("products_supplier_idx").on(t.supplierId),
  categoryIdx: index("products_category_idx").on(t.categoryId),
}));

// ---------------------------------------------------------------------------
// Claims
// ---------------------------------------------------------------------------

export const supplierClaims = sqliteTable("supplier_claims", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id),

  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  role: text("role"),
  proofDetails: text("proof_details"),

  status: text("status").notNull().default("pending"),
  internalReason: text("internal_reason"),
  reviewedByUserId: text("reviewed_by_user_id"),
  reviewedAt: integer("reviewed_at", { mode: "timestamp" }),

  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  supplierIdx: index("supplier_claims_supplier_idx").on(t.supplierId),
  statusIdx: index("supplier_claims_status_idx").on(t.status),
}));

// ---------------------------------------------------------------------------
// Buyer sourcing requests & matching
// ---------------------------------------------------------------------------

export const buyerRequests = sqliteTable("buyer_requests", {
  id: id(),
  userId: text("user_id").references(() => users.id),

  name: text("name").notNull(),
  businessName: text("business_name"),
  email: text("email").notNull(),
  phoneWhatsapp: text("phone_whatsapp"),

  countryId: text("country_id").references(() => countries.id),
  region: text("region"),

  categoryId: text("category_id").references(() => categories.id),

  specificProducts: text("specific_products"),
  preferredBrands: text("preferred_brands"),
  estimatedQuantity: text("estimated_quantity"),
  budgetRange: text("budget_range"),
  deliveryRegion: text("delivery_region"),
  targetLaunchDate: integer("target_launch_date", { mode: "timestamp" }),
  additionalNotes: text("additional_notes"),
  contactPermission: integer("contact_permission", { mode: "boolean" }).notNull().default(true),

  status: text("status").notNull().default("new"),
  internalNotes: text("internal_notes"),
  feedbackRating: integer("feedback_rating"),
  feedbackNotes: text("feedback_notes"),

  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  statusIdx: index("buyer_requests_status_idx").on(t.status),
  categoryIdx: index("buyer_requests_category_idx").on(t.categoryId),
  countryIdx: index("buyer_requests_country_idx").on(t.countryId),
  userIdx: index("buyer_requests_user_idx").on(t.userId),
  createdAtIdx: index("buyer_requests_createdat_idx").on(t.createdAt),
}));

export const matches = sqliteTable("matches", {
  id: id(),
  buyerRequestId: text("buyer_request_id").notNull().references(() => buyerRequests.id, { onDelete: "cascade" }),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),

  score: real("score").notNull(),
  reasons: text("reasons").notNull(), // JSON array
  source: text("source").notNull().default("auto"),
  status: text("status").notNull().default("suggested"),

  notifiedAt: integer("notified_at", { mode: "timestamp" }),
  respondedAt: integer("responded_at", { mode: "timestamp" }),

  createdAt: createdAt(),
}, (t) => ({
  uniq: uniqueIndex("matches_uniq").on(t.buyerRequestId, t.supplierId),
  supplierIdx: index("matches_supplier_idx").on(t.supplierId),
}));

export const messages = sqliteTable("messages", {
  id: id(),
  buyerRequestId: text("buyer_request_id").references(() => buyerRequests.id),
  supplierId: text("supplier_id").references(() => suppliers.id),
  senderUserId: text("sender_user_id").references(() => users.id),

  channel: text("channel").notNull().default("system"),
  subject: text("subject"),
  body: text("body").notNull(),
  direction: text("direction").notNull().default("outbound"),

  createdAt: createdAt(),
}, (t) => ({
  buyerRequestIdx: index("messages_buyer_request_idx").on(t.buyerRequestId),
  supplierIdx: index("messages_supplier_idx").on(t.supplierId),
}));

// ---------------------------------------------------------------------------
// Reviews / reports / verification / featured
// ---------------------------------------------------------------------------

export const reviews = sqliteTable("reviews", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id),

  type: text("type").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"),

  createdAt: createdAt(),
}, (t) => ({
  supplierIdx: index("reviews_supplier_idx").on(t.supplierId),
  statusIdx: index("reviews_status_idx").on(t.status),
}));

export const verificationEvents = sqliteTable("verification_events", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  notes: text("notes"),
  performedByUserId: text("performed_by_user_id"),
  createdAt: createdAt(),
}, (t) => ({
  supplierIdx: index("verification_events_supplier_idx").on(t.supplierId),
}));

export const payments = sqliteTable("payments", {
  id: id(),
  userId: text("user_id").references(() => users.id),
  supplierId: text("supplier_id"),

  type: text("type").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull().default("usd"),

  status: text("status").notNull().default("pending"),
  provider: text("provider").notNull().default("test_mode"),
  providerRef: text("provider_ref"),
  testMode: integer("test_mode", { mode: "boolean" }).notNull().default(true),

  subscriptionStatus: text("subscription_status"),
  renewalDate: integer("renewal_date", { mode: "timestamp" }),
  failureReason: text("failure_reason"),

  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  userIdx: index("payments_user_idx").on(t.userId),
  statusIdx: index("payments_status_idx").on(t.status),
}));

export const featuredPlacements = sqliteTable("featured_placements", {
  id: id(),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  paymentId: text("payment_id").references(() => payments.id),

  startDate: integer("start_date", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
  endDate: integer("end_date", { mode: "timestamp" }).notNull(),
  status: text("status").notNull().default("active"),

  createdAt: createdAt(),
}, (t) => ({
  supplierIdx: index("featured_placements_supplier_idx").on(t.supplierId),
  statusIdx: index("featured_placements_status_idx").on(t.status),
}));

// ---------------------------------------------------------------------------
// Email dispatch log
//
// Idempotency ledger for anything that sends. Several scheduled jobs used to
// re-select the same rows on every tick and re-send the identical email
// forever, because nothing was written back after a successful send — a
// supplier who left a draft listing for a month received 30+ copies of the
// same reminder. Jobs now record a row here and skip recipients seen inside
// a cooldown window.
// ---------------------------------------------------------------------------

export const emailDispatchLog = sqliteTable("email_dispatch_log", {
  id: id(),
  /** The email tag, e.g. "supplier_incomplete_reminder". */
  kind: text("kind").notNull(),
  /** Stable key for the recipient: usually a supplier/contact id or email. */
  recipientKey: text("recipient_key").notNull(),
  /** Whether it actually reached a provider (false in console mode). */
  delivered: integer("delivered", { mode: "boolean" }).notNull().default(false),
  meta: text("meta"),
  createdAt: createdAt(),
}, (t) => ({
  lookupIdx: index("email_dispatch_kind_recipient_idx").on(t.kind, t.recipientKey, t.createdAt),
}));

// ---------------------------------------------------------------------------
// Marketing automation
// ---------------------------------------------------------------------------

export const campaigns = sqliteTable("campaigns", {
  id: id(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  status: text("status").notNull().default("draft"),
  config: text("config"), // JSON
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const campaignContacts = sqliteTable("campaign_contacts", {
  id: id(),
  campaignId: text("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),

  businessName: text("business_name"),
  website: text("website"),
  country: text("country"),
  category: text("category"),
  email: text("email"),
  phone: text("phone"),
  socialLink: text("social_link"),
  sourceUrl: text("source_url"),
  notes: text("notes"),

  status: text("status").notNull().default("queued"),
  currentStep: integer("current_step").notNull().default(0),
  nextSendAt: integer("next_send_at", { mode: "timestamp" }),

  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  campaignIdx: index("campaign_contacts_campaign_idx").on(t.campaignId),
  emailIdx: index("campaign_contacts_email_idx").on(t.email),
  statusIdx: index("campaign_contacts_status_idx").on(t.status),
  nextSendIdx: index("campaign_contacts_nextsend_idx").on(t.nextSendAt),
}));

export const campaignEvents = sqliteTable("campaign_events", {
  id: id(),
  campaignId: text("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  contactId: text("contact_id").references(() => campaignContacts.id),

  type: text("type").notNull(),
  meta: text("meta"),

  createdAt: createdAt(),
}, (t) => ({
  campaignIdx: index("campaign_events_campaign_idx").on(t.campaignId),
  contactIdx: index("campaign_events_contact_idx").on(t.contactId),
  typeCreatedIdx: index("campaign_events_typecreated_idx").on(t.type),
}));

export const suppressionEntries = sqliteTable("suppression_entries", {
  id: id(),
  email: text("email").notNull(),
  reason: text("reason"),
  createdAt: createdAt(),
}, (t) => ({
  emailIdx: uniqueIndex("suppression_entries_email_idx").on(t.email),
}));

export const newsletterSubscribers = sqliteTable("newsletter_subscribers", {
  id: id(),
  email: text("email").notNull(),
  source: text("source"),
  subscribedAt: integer("subscribed_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
  unsubscribedAt: integer("unsubscribed_at", { mode: "timestamp" }),
}, (t) => ({
  emailIdx: uniqueIndex("newsletter_subscribers_email_idx").on(t.email),
}));

// ---------------------------------------------------------------------------
// Content & SEO
// ---------------------------------------------------------------------------

export const contentPages = sqliteTable("content_pages", {
  id: id(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  slug: text("slug").notNull(),
  body: text("body").notNull(),

  seoTitle: text("seo_title"),
  metaDescription: text("meta_description"),
  ogData: text("og_data"),
  structuredData: text("structured_data"),

  status: text("status").notNull().default("draft"),
  approvedByUserId: text("approved_by_user_id"),
  approvedAt: integer("approved_at", { mode: "timestamp" }),
  publishedAt: integer("published_at", { mode: "timestamp" }),

  relatedCategoryId: text("related_category_id").references(() => categories.id),
  relatedCountryId: text("related_country_id").references(() => countries.id),
  relatedRegionId: text("related_region_id").references(() => regions.id),
  relatedSupplierId: text("related_supplier_id").references(() => suppliers.id),

  generatedFromDataAt: integer("generated_from_data_at", { mode: "timestamp" }),

  /** Operational context for the reviewing admin. NEVER rendered publicly. */
  internalNote: text("internal_note"),

  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  slugIdx: uniqueIndex("content_pages_slug_idx").on(t.slug),
  typeIdx: index("content_pages_type_idx").on(t.type),
  statusIdx: index("content_pages_status_idx").on(t.status),
}));

// ---------------------------------------------------------------------------
// Referrals
// ---------------------------------------------------------------------------

export const referrals = sqliteTable("referrals", {
  id: id(),
  code: text("code").notNull(),
  ownerUserId: text("owner_user_id").notNull().references(() => users.id),

  referredEmail: text("referred_email"),
  referredUserId: text("referred_user_id"),

  milestone: text("milestone").notNull().default("signup"),
  rewardType: text("reward_type"),
  rewardStatus: text("reward_status").notNull().default("pending"),

  createdAt: createdAt(),
}, (t) => ({
  codeIdx: index("referrals_code_idx").on(t.code),
  ownerIdx: index("referrals_owner_idx").on(t.ownerUserId),
}));

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const notifications = sqliteTable("notifications", {
  id: id(),
  userId: text("user_id").references(() => users.id),
  audience: text("audience").notNull().default("user"),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  link: text("link"),
  readAt: integer("read_at", { mode: "timestamp" }),
  createdAt: createdAt(),
}, (t) => ({
  userIdx: index("notifications_user_idx").on(t.userId),
  audienceIdx: index("notifications_audience_idx").on(t.audience),
  readIdx: index("notifications_read_idx").on(t.readAt),
}));

// ---------------------------------------------------------------------------
// Automation & audit
// ---------------------------------------------------------------------------

export const automationJobs = sqliteTable("automation_jobs", {
  id: id(),
  name: text("name").notNull(),
  status: text("status").notNull().default("queued"),
  startedAt: integer("started_at", { mode: "timestamp" }),
  finishedAt: integer("finished_at", { mode: "timestamp" }),
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").notNull().default(0),
  payload: text("payload"),
  resultSummary: text("result_summary"),
  createdAt: createdAt(),
}, (t) => ({
  nameIdx: index("automation_jobs_name_idx").on(t.name),
  statusIdx: index("automation_jobs_status_idx").on(t.status),
  nameCreatedIdx: index("automation_jobs_namecreated_idx").on(t.name),
}));

export const auditLogs = sqliteTable("audit_logs", {
  id: id(),
  actorUserId: text("actor_user_id").references(() => users.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  meta: text("meta"),
  createdAt: createdAt(),
}, (t) => ({
  entityIdx: index("audit_logs_entity_idx").on(t.entityType, t.entityId),
  actorIdx: index("audit_logs_actor_idx").on(t.actorUserId),
}));

// ---------------------------------------------------------------------------
// Research queue
// ---------------------------------------------------------------------------

export const researchQueueItems = sqliteTable("research_queue_items", {
  id: id(),
  requestedByUserId: text("requested_by_user_id").references(() => users.id),

  inputType: text("input_type").notNull(),
  inputUrl: text("input_url"),
  searchTerms: text("search_terms"),
  countryHint: text("country_hint"),
  categoryHint: text("category_hint"),

  status: text("status").notNull().default("queued"),

  extracted: text("extracted"),
  confidenceScores: text("confidence_scores"),
  rawExcerpt: text("raw_excerpt"),
  sourceUrl: text("source_url"),
  dataSourceType: text("data_source_type").notNull().default("admin_research"),
  researchDate: integer("research_date", { mode: "timestamp" }),
  adminNotes: text("admin_notes"),
  errorMessage: text("error_message"),

  resultingSupplierId: text("resulting_supplier_id").references(() => suppliers.id),

  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => ({
  statusIdx: index("research_queue_items_status_idx").on(t.status),
}));

// ---------------------------------------------------------------------------
// Buyer conveniences
// ---------------------------------------------------------------------------

export const savedSuppliers = sqliteTable("saved_suppliers", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  supplierId: text("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => ({
  uniq: uniqueIndex("saved_suppliers_uniq").on(t.userId, t.supplierId),
}));

// ---------------------------------------------------------------------------
// Settings (matching weights, job schedules, feature flags)
// ---------------------------------------------------------------------------

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: updatedAt(),
});
