import { z } from "zod";
import { SUPPLIER_TYPES } from "@/lib/constants";

export const sourcingRequestSchema = z.object({
  name: z.string().min(2, "Name is required"),
  businessName: z.string().optional().nullable(),
  email: z.string().email("Enter a valid email"),
  phoneWhatsapp: z.string().optional().nullable(),
  countryId: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  specificProducts: z.string().optional().nullable(),
  preferredBrands: z.string().optional().nullable(),
  estimatedQuantity: z.string().optional().nullable(),
  budgetRange: z.string().optional().nullable(),
  deliveryRegion: z.string().optional().nullable(),
  targetLaunchDate: z.string().optional().nullable(),
  additionalNotes: z.string().optional().nullable(),
  contactPermission: z.union([z.boolean(), z.string()]).optional(),
});

export const claimSchema = z.object({
  supplierId: z.string().min(1),
  contactName: z.string().min(2, "Name is required"),
  contactEmail: z.string().email("Enter a valid email"),
  contactPhone: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  proofDetails: z.string().optional().nullable(),
});

export const newSupplierClaimSchema = z.object({
  businessName: z.string().min(2),
  website: z.string().optional().nullable(),
  countryId: z.string().optional().nullable(),
  contactName: z.string().min(2),
  contactEmail: z.string().email(),
  contactPhone: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  proofDetails: z.string().optional().nullable(),
});

export const contactFormSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  message: z.string().min(10),
});

export const reportListingSchema = z.object({
  supplierId: z.string().min(1),
  message: z.string().min(10, "Please describe the issue"),
});

export const supplierOnboardingSchema = z.object({
  // Step 1: business info
  businessName: z.string().min(2, "Business name is required"),
  description: z.string().optional().nullable(),
  supplierType: z.enum(SUPPLIER_TYPES),

  // Step 2: contact info
  businessEmail: z.string().email("Enter a valid business email"),
  businessPhone: z.string().optional().nullable(),
  website: z.string().optional().nullable(),

  // Step 3: country and region
  countryId: z.string().min(1, "Country is required"),
  cityRegion: z.string().optional().nullable(),

  // Step 4: products and categories
  categoryIds: z.array(z.string()).optional().default([]),
  productKeywords: z.string().optional().nullable(),
  brandNames: z.string().optional().nullable(),

  // Step 5: manufacturing capabilities
  manufacturingCapabilities: z.string().optional().nullable(),
  privateLabelAvailable: z.boolean().optional().default(false),
  whiteLabelAvailable: z.boolean().optional().default(false),
  customFormulationAvailable: z.boolean().optional().default(false),

  // Step 6: MOQ, samples, packaging, lead times
  minOrderQuantity: z.coerce.number().int().positive().optional().nullable(),
  minOrderUnit: z.string().optional().nullable(),
  sampleAvailable: z.boolean().optional().default(false),
  packagingOptions: z.string().optional().nullable(),
  leadTimeEstimate: z.string().optional().nullable(),
  priceRange: z.string().optional().nullable(),

  // Step 7: shipping and payment
  shippingRegionIds: z.array(z.string()).optional().default([]),
  deliveryOptions: z.string().optional().nullable(),
  paymentMethods: z.string().optional().nullable(),

  // Step 8: catalogue and media
  logoUrl: z.string().optional().nullable(),
  coverImageUrl: z.string().optional().nullable(),
  catalogueUrl: z.string().optional().nullable(),

  // Step 9: verification info
  socialLinks: z
    .object({
      instagram: z.string().optional(),
      facebook: z.string().optional(),
      linkedin: z.string().optional(),
      tiktok: z.string().optional(),
      whatsapp: z.string().optional(),
    })
    .optional(),
  adminNotes: z.string().optional().nullable(),
});

export type SupplierOnboardingInput = z.infer<typeof supplierOnboardingSchema>;
