import { z } from "zod";
import { SUPPLIER_TYPES } from "@/lib/constants";
import { isHttpUrl } from "@/lib/safeUrl";

// ---------------------------------------------------------------------------
// Shared field builders.
//
// Two classes of defect these exist to prevent:
//
//  * Unbounded strings. Every text field was previously uncapped, so a single
//    unauthenticated POST could write a multi-megabyte row and fill the disk.
//    `text()` caps every free-text field.
//
//  * `javascript:` URLs. React does NOT sanitise hrefs, so a supplier-supplied
//    "website" of `javascript:...` executed on click for every visitor to the
//    public profile — including the admin reviewing it. `httpUrl()` restricts
//    user-supplied links to http/https at the point of entry; safeExternalHref
//    in src/lib/safeUrl.ts is the matching defence at render time.
// ---------------------------------------------------------------------------

/** Bounded free text. Empty strings normalise to null so "" is not stored. */
export const text = (max: number, label = "This field") =>
  z
    .string()
    .max(max, `${label} must be ${max} characters or fewer`)
    .transform((v) => (v.trim() === "" ? null : v.trim()))
    .nullable()
    .optional();

/** Bounded, required free text. */
export const requiredText = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} is required`).max(max, `${label} must be ${max} characters or fewer`);

/** An optional user-supplied link, restricted to http(s). */
export const httpUrl = (label = "Link") =>
  z
    .string()
    .max(2048, `${label} must be 2048 characters or fewer`)
    .transform((v) => (v.trim() === "" ? null : v.trim()))
    .nullable()
    .optional()
    .refine((v) => v == null || isHttpUrl(v), {
      message: `${label} must start with http:// or https://`,
    });

export const email = (label = "Email") => z.string().trim().toLowerCase().email(`Enter a valid ${label.toLowerCase()}`).max(254);

export const sourcingRequestSchema = z.object({
  name: requiredText(2, 120, "Name"),
  businessName: text(160, "Business name"),
  email: email(),
  phoneWhatsapp: text(40, "Phone"),
  countryId: text(64, "Country"),
  region: text(120, "Region"),
  categoryId: text(64, "Category"),
  specificProducts: text(2000, "Specific products"),
  preferredBrands: text(1000, "Preferred brands"),
  estimatedQuantity: text(120, "Estimated quantity"),
  budgetRange: text(120, "Budget range"),
  deliveryRegion: text(120, "Delivery region"),
  targetLaunchDate: text(60, "Target launch date"),
  additionalNotes: text(4000, "Additional notes"),
  contactPermission: z.union([z.boolean(), z.string()]).optional(),
});

export const claimSchema = z.object({
  supplierId: requiredText(1, 64, "Supplier"),
  contactName: requiredText(2, 120, "Name"),
  // Lower-cased here so claim approval can match users.email, which is
  // stored lower-cased at registration. Without this, a claim typed as
  // "Owner@Acme.com" silently fails to link to the owner's account.
  contactEmail: email(),
  contactPhone: text(40, "Phone"),
  role: text(120, "Role"),
  proofDetails: text(4000, "Proof details"),
});

export const newSupplierClaimSchema = z.object({
  businessName: requiredText(2, 160, "Business name"),
  website: httpUrl("Website"),
  countryId: text(64, "Country"),
  contactName: requiredText(2, 120, "Name"),
  contactEmail: email(),
  contactPhone: text(40, "Phone"),
  role: text(120, "Role"),
  proofDetails: text(4000, "Proof details"),
});

export const contactFormSchema = z.object({
  name: requiredText(2, 120, "Name"),
  email: email(),
  message: requiredText(10, 4000, "Message"),
});

export const reportListingSchema = z.object({
  supplierId: requiredText(1, 64, "Supplier"),
  message: requiredText(10, 4000, "Message"),
});

export const supplierOnboardingSchema = z.object({
  // Step 1: business info
  businessName: requiredText(2, 160, "Business name"),
  description: text(5000, "Description"),
  supplierType: z.enum(SUPPLIER_TYPES),

  // Step 2: contact info
  businessEmail: email("Business email"),
  businessPhone: text(40, "Phone"),
  website: httpUrl("Website"),

  // Step 3: country and region
  countryId: requiredText(1, 64, "Country"),
  cityRegion: text(120, "City / region"),

  // Step 4: products and categories
  categoryIds: z.array(z.string().max(64)).max(50).optional().default([]),
  productKeywords: text(2000, "Product keywords"),
  brandNames: text(2000, "Brand names"),

  // Step 5: manufacturing capabilities
  manufacturingCapabilities: text(3000, "Manufacturing capabilities"),
  privateLabelAvailable: z.boolean().optional().default(false),
  whiteLabelAvailable: z.boolean().optional().default(false),
  customFormulationAvailable: z.boolean().optional().default(false),

  // Step 6: MOQ, samples, packaging, lead times
  minOrderQuantity: z.coerce.number().int().positive().optional().nullable(),
  minOrderUnit: text(60, "Minimum order unit"),
  sampleAvailable: z.boolean().optional().default(false),
  packagingOptions: text(2000, "Packaging options"),
  leadTimeEstimate: text(200, "Lead time"),
  priceRange: text(200, "Price range"),

  // Step 7: shipping and payment
  shippingRegionIds: z.array(z.string().max(64)).max(50).optional().default([]),
  deliveryOptions: text(2000, "Delivery options"),
  paymentMethods: text(1000, "Payment methods"),

  // Step 8: catalogue and media
  logoUrl: httpUrl("Logo URL"),
  coverImageUrl: httpUrl("Cover image URL"),
  catalogueUrl: httpUrl("Catalogue URL"),

  // Step 9: verification info
  socialLinks: z
    .object({
      instagram: httpUrl("Instagram"),
      facebook: httpUrl("Facebook"),
      linkedin: httpUrl("LinkedIn"),
      tiktok: httpUrl("TikTok"),
      whatsapp: httpUrl("WhatsApp"),
    })
    .optional(),
  adminNotes: text(4000, "Admin notes"),
});

export type SupplierOnboardingInput = z.infer<typeof supplierOnboardingSchema>;
