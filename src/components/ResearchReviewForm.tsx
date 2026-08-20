"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SUPPLIER_TYPES, SUPPLIER_TYPE_LABELS } from "@/lib/constants";

type Option = { id: string; name: string };

function findByName(list: Option[], name?: string) {
  if (!name) return undefined;
  return list.find((o) => o.name.toLowerCase() === name.toLowerCase())?.id;
}

function yn(v?: string) {
  return v === "yes";
}

export default function ResearchReviewForm({
  itemId,
  extracted,
  confidence,
  categories,
  regions,
  countries,
}: {
  itemId: string;
  extracted: Record<string, any>;
  confidence: Record<string, number>;
  categories: Option[];
  regions: Option[];
  countries: Option[];
}) {
  const router = useRouter();
  const [form, setForm] = useState(() => ({
    businessName: extracted.businessName || "",
    description: "",
    supplierType: SUPPLIER_TYPES.includes(extracted.supplierType) ? extracted.supplierType : "manufacturer",
    countryId: findByName(countries, extracted.country) || "",
    cityRegion: extracted.city || "",
    categoryIds: (extracted.categories || []).map((c: string) => findByName(categories, c)).filter(Boolean) as string[],
    shippingRegionIds: (extracted.shippingRegions || []).map((r: string) => findByName(regions, r)).filter(Boolean) as string[],
    brandNames: (extracted.brands || []).join(", "),
    productKeywords: (extracted.productNames || []).join(", "),
    minOrderQuantity: (extracted.minOrderQuantity || "").replace(/[^0-9]/g, ""),
    minOrderUnit: "units",
    sampleAvailable: yn(extracted.sampleAvailable),
    privateLabelAvailable: yn(extracted.privateLabelAvailable),
    whiteLabelAvailable: yn(extracted.whiteLabelAvailable),
    customFormulationAvailable: yn(extracted.customFormulationAvailable),
    packagingOptions: extracted.packagingOptions || "",
    manufacturingCapabilities: extracted.manufacturingCapabilities || "",
    leadTimeEstimate: extracted.leadTimeEstimate || "",
    website: extracted.website || "",
    catalogueUrl: extracted.catalogueUrl || "",
    businessEmail: extracted.businessEmail || "",
    businessPhone: extracted.businessPhone || "",
    certificationsClaimed: extracted.certificationsClaimed || "",
  }));
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");

  function update(key: string, value: any) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  function toggleArray(key: "categoryIds" | "shippingRegionIds", id: string) {
    setForm((f: any) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x: string) => x !== id) : [...f[key], id] }));
  }

  const lowConfidenceFields = useMemo(() => Object.entries(confidence).filter(([, v]) => v < 0.6).map(([k]) => k), [confidence]);

  async function approve() {
    setStatus("loading");
    setError("");
    try {
      const res = await fetch(`/api/admin/research/${itemId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, minOrderQuantity: form.minOrderQuantity ? Number(form.minOrderQuantity) : undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Something went wrong");
      router.push(`/admin/suppliers/${data.supplierId}`);
    } catch (err: any) {
      setError(err.message);
      setStatus("error");
    }
  }

  async function reject() {
    setStatus("loading");
    await fetch(`/api/admin/research/${itemId}/reject`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: "Rejected by admin" }) });
    router.push("/admin/research");
  }

  async function saveForLater() {
    setStatus("loading");
    await fetch(`/api/admin/research/${itemId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "saved_for_later" }) });
    router.push("/admin/research");
  }

  return (
    <div className="card space-y-4 p-6">
      {lowConfidenceFields.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
          Low-confidence fields (double-check against the source text): {lowConfidenceFields.join(", ")}
        </div>
      )}

      <div>
        <label className="label">Business name *</label>
        <input className="input" value={form.businessName} onChange={(e) => update("businessName", e.target.value)} />
      </div>
      <div>
        <label className="label">Description (write from the source text — don't invent)</label>
        <textarea rows={3} className="input" value={form.description} onChange={(e) => update("description", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Supplier type</label>
          <select className="input" value={form.supplierType} onChange={(e) => update("supplierType", e.target.value)}>
            {SUPPLIER_TYPES.map((t) => (
              <option key={t} value={t}>{SUPPLIER_TYPE_LABELS[t]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Country</label>
          <select className="input" value={form.countryId} onChange={(e) => update("countryId", e.target.value)}>
            <option value="">Not provided</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label">City / region</label>
        <input className="input" value={form.cityRegion} onChange={(e) => update("cityRegion", e.target.value)} />
      </div>
      <div>
        <label className="label">Categories</label>
        <div className="grid grid-cols-2 gap-2">
          {categories.map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm text-charcoal-700">
              <input type="checkbox" checked={form.categoryIds.includes(c.id)} onChange={() => toggleArray("categoryIds", c.id)} className="h-4 w-4 rounded border-charcoal-700/30" />
              {c.name}
            </label>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Product keywords</label>
          <input className="input" value={form.productKeywords} onChange={(e) => update("productKeywords", e.target.value)} />
        </div>
        <div>
          <label className="label">Brands</label>
          <input className="input" value={form.brandNames} onChange={(e) => update("brandNames", e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Minimum order quantity</label>
          <input type="number" className="input" value={form.minOrderQuantity} onChange={(e) => update("minOrderQuantity", e.target.value)} />
        </div>
        <div>
          <label className="label">Lead time</label>
          <input className="input" value={form.leadTimeEstimate} onChange={(e) => update("leadTimeEstimate", e.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap gap-4">
        {[
          ["sampleAvailable", "Samples available"],
          ["privateLabelAvailable", "Private label"],
          ["whiteLabelAvailable", "White label"],
          ["customFormulationAvailable", "Custom formulation"],
        ].map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm text-charcoal-700">
            <input type="checkbox" checked={(form as any)[key]} onChange={(e) => update(key, e.target.checked)} className="h-4 w-4 rounded border-charcoal-700/30" />
            {label}
          </label>
        ))}
      </div>
      <div>
        <label className="label">Packaging options</label>
        <input className="input" value={form.packagingOptions} onChange={(e) => update("packagingOptions", e.target.value)} />
      </div>
      <div>
        <label className="label">Manufacturing capabilities</label>
        <input className="input" value={form.manufacturingCapabilities} onChange={(e) => update("manufacturingCapabilities", e.target.value)} />
      </div>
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
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Website</label>
          <input className="input" value={form.website} onChange={(e) => update("website", e.target.value)} />
        </div>
        <div>
          <label className="label">Catalogue URL</label>
          <input className="input" value={form.catalogueUrl} onChange={(e) => update("catalogueUrl", e.target.value)} />
        </div>
        <div>
          <label className="label">Business email</label>
          <input className="input" value={form.businessEmail} onChange={(e) => update("businessEmail", e.target.value)} />
        </div>
        <div>
          <label className="label">Business phone</label>
          <input className="input" value={form.businessPhone} onChange={(e) => update("businessPhone", e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Certifications / claims (preserve the supplier's exact wording — this is stored as an unverified claim, never as fact)</label>
        <textarea rows={2} className="input" value={form.certificationsClaimed} onChange={(e) => update("certificationsClaimed", e.target.value)} />
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="flex flex-wrap gap-3 border-t border-charcoal-700/10 pt-4">
        <button onClick={approve} disabled={status === "loading" || !form.businessName} className="btn-primary">Approve &amp; publish as "public source"</button>
        <button onClick={saveForLater} disabled={status === "loading"} className="btn-secondary">Save for later</button>
        <button onClick={reject} disabled={status === "loading"} className="btn-ghost text-red-700">Reject</button>
      </div>
    </div>
  );
}
