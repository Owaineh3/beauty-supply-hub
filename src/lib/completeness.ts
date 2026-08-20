// Profile completeness scoring. Used at supplier submission time, on every
// profile edit, and by the matching engine (5% weight). Kept as a single
// pure function so the admin "missing fields" UI and the score itself never
// drift apart.

export type CompletenessInput = {
  businessName?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  supplierType?: string | null;
  countryId?: string | null;
  cityRegion?: string | null;
  categoryCount?: number;
  productKeywords?: string | null;
  minOrderQuantity?: number | null;
  sampleAvailable?: boolean | null;
  packagingOptions?: string | null;
  manufacturingCapabilities?: string | null;
  leadTimeEstimate?: string | null;
  shippingRegionCount?: number;
  paymentMethods?: string | null;
  website?: string | null;
  catalogueUrl?: string | null;
  businessEmail?: string | null;
  businessPhone?: string | null;
};

type Field = { key: keyof CompletenessInput; label: string; weight: number; check: (v: any) => boolean };

const FIELDS: Field[] = [
  { key: "businessName", label: "Business name", weight: 8, check: (v) => !!v },
  { key: "description", label: "Business description", weight: 8, check: (v) => !!v && String(v).length > 30 },
  { key: "logoUrl", label: "Logo", weight: 5, check: (v) => !!v },
  { key: "supplierType", label: "Supplier type", weight: 6, check: (v) => !!v },
  { key: "countryId", label: "Country", weight: 8, check: (v) => !!v },
  { key: "cityRegion", label: "City / region", weight: 3, check: (v) => !!v },
  { key: "categoryCount", label: "At least one product category", weight: 10, check: (v) => (v || 0) > 0 },
  { key: "productKeywords", label: "Product keywords", weight: 5, check: (v) => !!v },
  { key: "minOrderQuantity", label: "Minimum order quantity", weight: 10, check: (v) => v != null },
  { key: "sampleAvailable", label: "Sample availability", weight: 4, check: (v) => v != null },
  { key: "packagingOptions", label: "Packaging options", weight: 5, check: (v) => !!v },
  { key: "manufacturingCapabilities", label: "Manufacturing capabilities", weight: 6, check: (v) => !!v },
  { key: "leadTimeEstimate", label: "Estimated lead time", weight: 6, check: (v) => !!v },
  { key: "shippingRegionCount", label: "At least one shipping region", weight: 8, check: (v) => (v || 0) > 0 },
  { key: "paymentMethods", label: "Payment methods", weight: 3, check: (v) => !!v },
  { key: "website", label: "Website", weight: 5, check: (v) => !!v },
  { key: "catalogueUrl", label: "Catalogue", weight: 3, check: (v) => !!v },
  { key: "businessEmail", label: "Business email", weight: 4, check: (v) => !!v },
  { key: "businessPhone", label: "Business phone", weight: 3, check: (v) => !!v },
];

const TOTAL_WEIGHT = FIELDS.reduce((sum, f) => sum + f.weight, 0); // should be 100

export function scoreCompleteness(input: CompletenessInput): { score: number; missing: string[] } {
  let achieved = 0;
  const missing: string[] = [];
  for (const f of FIELDS) {
    const value = input[f.key];
    if (f.check(value)) {
      achieved += f.weight;
    } else {
      missing.push(f.label);
    }
  }
  const score = Math.round((achieved / TOTAL_WEIGHT) * 100);
  return { score, missing };
}
