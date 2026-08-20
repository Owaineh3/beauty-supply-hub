"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SUPPLIER_TYPES, SUPPLIER_TYPE_LABELS } from "@/lib/constants";

type Option = { id: string; name: string; slug?: string };

const STEP_LABELS = [
  "Business information",
  "Contact information",
  "Country and region",
  "Products and categories",
  "Manufacturing capabilities",
  "MOQ, samples & lead times",
  "Shipping and payment",
  "Catalogue and media",
  "Verification information",
  "Review and submit",
];

type FormState = {
  businessName: string;
  description: string;
  supplierType: string;
  businessEmail: string;
  businessPhone: string;
  website: string;
  countryId: string;
  cityRegion: string;
  categoryIds: string[];
  productKeywords: string;
  brandNames: string;
  manufacturingCapabilities: string;
  privateLabelAvailable: boolean;
  whiteLabelAvailable: boolean;
  customFormulationAvailable: boolean;
  minOrderQuantity: string;
  minOrderUnit: string;
  sampleAvailable: boolean;
  packagingOptions: string;
  leadTimeEstimate: string;
  priceRange: string;
  shippingRegionIds: string[];
  deliveryOptions: string;
  paymentMethods: string;
  logoUrl: string;
  coverImageUrl: string;
  catalogueUrl: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  tiktok: string;
  whatsapp: string;
  adminNotes: string;
};

const initial: FormState = {
  businessName: "",
  description: "",
  supplierType: "private_label_manufacturer",
  businessEmail: "",
  businessPhone: "",
  website: "",
  countryId: "",
  cityRegion: "",
  categoryIds: [],
  productKeywords: "",
  brandNames: "",
  manufacturingCapabilities: "",
  privateLabelAvailable: false,
  whiteLabelAvailable: false,
  customFormulationAvailable: false,
  minOrderQuantity: "",
  minOrderUnit: "units",
  sampleAvailable: false,
  packagingOptions: "",
  leadTimeEstimate: "",
  priceRange: "",
  shippingRegionIds: [],
  deliveryOptions: "",
  paymentMethods: "",
  logoUrl: "",
  coverImageUrl: "",
  catalogueUrl: "",
  instagram: "",
  facebook: "",
  linkedin: "",
  tiktok: "",
  whatsapp: "",
  adminNotes: "",
};

export default function OnboardingWizard({ categories, regions, countries }: { categories: Option[]; regions: Option[]; countries?: Option[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [countryList, setCountryList] = useState<Option[]>(countries || []);

  // Countries are normally passed in from the server page. Fall back to a
  // client fetch only if the caller didn't provide them.
  useEffect(() => {
    if (!countries) {
      fetch("/api/countries")
        .then((r) => r.json())
        .then((data) => setCountryList(data.countries || []))
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleArray(key: "categoryIds" | "shippingRegionIds", id: string) {
    setForm((f) => {
      const arr = f[key];
      return { ...f, [key]: arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id] };
    });
  }

  const canNext = useMemo(() => {
    if (step === 0) return form.businessName.trim().length > 1 && !!form.supplierType;
    if (step === 1) return /.+@.+\..+/.test(form.businessEmail);
    if (step === 2) return !!form.countryId;
    return true;
  }, [step, form]);

  async function submit() {
    setLoading(true);
    setError("");
    try {
      const payload = {
        ...form,
        minOrderQuantity: form.minOrderQuantity ? Number(form.minOrderQuantity) : undefined,
        socialLinks: {
          instagram: form.instagram,
          facebook: form.facebook,
          linkedin: form.linkedin,
          tiktok: form.tiktok,
          whatsapp: form.whatsapp,
        },
      };
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Something went wrong");
      }
      const data = await res.json();
      router.push(`/supplier/dashboard?submitted=1`);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-1.5">
        {STEP_LABELS.map((label, i) => (
          <span
            key={label}
            className={`rounded-full px-2.5 py-1 text-xs ${i === step ? "bg-accent-500 text-white" : i < step ? "bg-accent-100 text-accent-700" : "bg-charcoal-900/5 text-charcoal-500"}`}
          >
            {i + 1}. {label}
          </span>
        ))}
      </div>

      <div className="card space-y-4 p-6">
        {step === 0 && (
          <>
            <div>
              <label className="label">Business name *</label>
              <input className="input" value={form.businessName} onChange={(e) => update("businessName", e.target.value)} />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea className="input" rows={4} value={form.description} onChange={(e) => update("description", e.target.value)} />
            </div>
            <div>
              <label className="label">Supplier type *</label>
              <select className="input" value={form.supplierType} onChange={(e) => update("supplierType", e.target.value)}>
                {SUPPLIER_TYPES.map((t) => (
                  <option key={t} value={t}>{SUPPLIER_TYPE_LABELS[t]}</option>
                ))}
              </select>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <label className="label">Business email *</label>
              <input className="input" value={form.businessEmail} onChange={(e) => update("businessEmail", e.target.value)} />
            </div>
            <div>
              <label className="label">Business phone</label>
              <input className="input" value={form.businessPhone} onChange={(e) => update("businessPhone", e.target.value)} />
            </div>
            <div>
              <label className="label">Website</label>
              <input className="input" value={form.website} onChange={(e) => update("website", e.target.value)} />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <label className="label">Country *</label>
              <select className="input" value={form.countryId} onChange={(e) => update("countryId", e.target.value)}>
                <option value="">Select a country</option>
                {countryList.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">City / region</label>
              <input className="input" value={form.cityRegion} onChange={(e) => update("cityRegion", e.target.value)} />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <label className="label">Product categories</label>
              <div className="grid grid-cols-2 gap-2">
                {categories.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm text-charcoal-700">
                    <input type="checkbox" checked={form.categoryIds.includes(c.id)} onChange={() => toggleArray("categoryIds", c.id)} className="h-4 w-4 rounded border-charcoal-700/30" />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Product keywords (comma separated)</label>
              <input className="input" value={form.productKeywords} onChange={(e) => update("productKeywords", e.target.value)} placeholder="serum, shampoo bar, vegan" />
            </div>
            <div>
              <label className="label">Brands (comma separated)</label>
              <input className="input" value={form.brandNames} onChange={(e) => update("brandNames", e.target.value)} />
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div>
              <label className="label">Manufacturing capabilities</label>
              <textarea className="input" rows={3} value={form.manufacturingCapabilities} onChange={(e) => update("manufacturingCapabilities", e.target.value)} />
            </div>
            <div className="space-y-2">
              {[
                ["privateLabelAvailable", "Private label available"],
                ["whiteLabelAvailable", "White label available"],
                ["customFormulationAvailable", "Custom formulation available"],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm text-charcoal-700">
                  <input
                    type="checkbox"
                    checked={(form as any)[key]}
                    onChange={(e) => update(key as keyof FormState, e.target.checked as any)}
                    className="h-4 w-4 rounded border-charcoal-700/30"
                  />
                  {label}
                </label>
              ))}
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Minimum order quantity</label>
                <input type="number" className="input" value={form.minOrderQuantity} onChange={(e) => update("minOrderQuantity", e.target.value)} />
              </div>
              <div>
                <label className="label">Unit</label>
                <input className="input" value={form.minOrderUnit} onChange={(e) => update("minOrderUnit", e.target.value)} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-charcoal-700">
              <input type="checkbox" checked={form.sampleAvailable} onChange={(e) => update("sampleAvailable", e.target.checked)} className="h-4 w-4 rounded border-charcoal-700/30" />
              Samples available
            </label>
            <div>
              <label className="label">Packaging options</label>
              <input className="input" value={form.packagingOptions} onChange={(e) => update("packagingOptions", e.target.value)} />
            </div>
            <div>
              <label className="label">Estimated lead time</label>
              <input className="input" value={form.leadTimeEstimate} onChange={(e) => update("leadTimeEstimate", e.target.value)} placeholder="e.g. 4-6 weeks" />
            </div>
            <div>
              <label className="label">Price range</label>
              <input className="input" value={form.priceRange} onChange={(e) => update("priceRange", e.target.value)} placeholder="e.g. $2-4 per unit" />
            </div>
          </>
        )}

        {step === 6 && (
          <>
            <div>
              <label className="label">Shipping regions</label>
              <div className="grid grid-cols-2 gap-2">
                {regions.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 text-sm text-charcoal-700">
                    <input type="checkbox" checked={form.shippingRegionIds.includes(r.id)} onChange={() => toggleArray("shippingRegionIds", r.id)} className="h-4 w-4 rounded border-charcoal-700/30" />
                    {r.name}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Delivery options</label>
              <input className="input" value={form.deliveryOptions} onChange={(e) => update("deliveryOptions", e.target.value)} />
            </div>
            <div>
              <label className="label">Payment methods</label>
              <input className="input" value={form.paymentMethods} onChange={(e) => update("paymentMethods", e.target.value)} placeholder="Bank transfer, PayPal, LC" />
            </div>
          </>
        )}

        {step === 7 && (
          <>
            <div>
              <label className="label">Logo URL</label>
              <input className="input" value={form.logoUrl} onChange={(e) => update("logoUrl", e.target.value)} placeholder="https://…" />
            </div>
            <div>
              <label className="label">Cover image URL</label>
              <input className="input" value={form.coverImageUrl} onChange={(e) => update("coverImageUrl", e.target.value)} placeholder="https://…" />
            </div>
            <div>
              <label className="label">Catalogue URL</label>
              <input className="input" value={form.catalogueUrl} onChange={(e) => update("catalogueUrl", e.target.value)} placeholder="https://… (PDF, Drive link, etc.)" />
            </div>
            <p className="text-xs text-charcoal-500">
              File uploads aren't wired to storage in this MVP — paste a hosted URL for now (e.g. Google Drive, Dropbox). See README for how to add file uploads via STORAGE_BUCKET.
            </p>
          </>
        )}

        {step === 8 && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Instagram</label>
                <input className="input" value={form.instagram} onChange={(e) => update("instagram", e.target.value)} />
              </div>
              <div>
                <label className="label">Facebook</label>
                <input className="input" value={form.facebook} onChange={(e) => update("facebook", e.target.value)} />
              </div>
              <div>
                <label className="label">LinkedIn</label>
                <input className="input" value={form.linkedin} onChange={(e) => update("linkedin", e.target.value)} />
              </div>
              <div>
                <label className="label">TikTok</label>
                <input className="input" value={form.tiktok} onChange={(e) => update("tiktok", e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Anything else our review team should know?</label>
              <textarea className="input" rows={3} value={form.adminNotes} onChange={(e) => update("adminNotes", e.target.value)} placeholder="e.g. certifications you hold — describe in your own words, we won't mark anything verified automatically" />
            </div>
          </>
        )}

        {step === 9 && (
          <div className="space-y-3 text-sm text-charcoal-700">
            <p className="font-semibold text-charcoal-900">Review your submission</p>
            <ReviewRow label="Business name" value={form.businessName} />
            <ReviewRow label="Type" value={SUPPLIER_TYPE_LABELS[form.supplierType as keyof typeof SUPPLIER_TYPE_LABELS]} />
            <ReviewRow label="Email" value={form.businessEmail} />
            <ReviewRow label="Country" value={countryList.find((c) => c.id === form.countryId)?.name} />
            <ReviewRow label="Categories" value={categories.filter((c) => form.categoryIds.includes(c.id)).map((c) => c.name).join(", ")} />
            <ReviewRow label="MOQ" value={form.minOrderQuantity ? `${form.minOrderQuantity} ${form.minOrderUnit}` : undefined} />
            <ReviewRow label="Shipping regions" value={regions.filter((r) => form.shippingRegionIds.includes(r.id)).map((r) => r.name).join(", ")} />
            <p className="pt-2 text-xs text-charcoal-500">
              After submitting, your listing is saved as "pending review". We'll email you a confirmation and let you know once it's approved. You can keep editing it from your dashboard in the meantime.
            </p>
          </div>
        )}

        {error && <p className="form-error">{error}</p>}

        <div className="flex justify-between pt-2">
          <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="btn-secondary disabled:opacity-40">
            Back
          </button>
          {step < STEP_LABELS.length - 1 ? (
            <button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext} className="btn-primary disabled:opacity-40">
              Next
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={loading} className="btn-primary">
              {loading ? "Submitting…" : "Submit for review"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-charcoal-700/10 py-1.5">
      <span className="text-charcoal-500">{label}</span>
      <span className="text-right text-charcoal-900">{value || "Not provided"}</span>
    </div>
  );
}
