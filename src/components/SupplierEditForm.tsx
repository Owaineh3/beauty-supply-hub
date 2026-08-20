"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SUPPLIER_TYPES, SUPPLIER_TYPE_LABELS } from "@/lib/constants";

export default function SupplierEditForm({
  supplier,
  categories,
  regions,
  selectedCategoryIds,
  selectedRegionIds,
  brandNames,
}: {
  supplier: any;
  categories: { id: string; name: string }[];
  regions: { id: string; name: string }[];
  selectedCategoryIds: string[];
  selectedRegionIds: string[];
  brandNames: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    businessName: supplier.businessName || "",
    description: supplier.description || "",
    supplierType: supplier.supplierType,
    countryId: supplier.countryId || "",
    cityRegion: supplier.cityRegion || "",
    productKeywords: supplier.productKeywords || "",
    minOrderQuantity: supplier.minOrderQuantity || "",
    minOrderUnit: supplier.minOrderUnit || "units",
    sampleAvailable: !!supplier.sampleAvailable,
    privateLabelAvailable: !!supplier.privateLabelAvailable,
    whiteLabelAvailable: !!supplier.whiteLabelAvailable,
    customFormulationAvailable: !!supplier.customFormulationAvailable,
    packagingOptions: supplier.packagingOptions || "",
    manufacturingCapabilities: supplier.manufacturingCapabilities || "",
    priceRange: supplier.priceRange || "",
    leadTimeEstimate: supplier.leadTimeEstimate || "",
    deliveryOptions: supplier.deliveryOptions || "",
    paymentMethods: supplier.paymentMethods || "",
    website: supplier.website || "",
    catalogueUrl: supplier.catalogueUrl || "",
    businessEmail: supplier.businessEmail || "",
    businessPhone: supplier.businessPhone || "",
    logoUrl: supplier.logoUrl || "",
    coverImageUrl: supplier.coverImageUrl || "",
    categoryIds: selectedCategoryIds,
    shippingRegionIds: selectedRegionIds,
    brandNames,
  });
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  function update(key: string, value: any) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  function toggleArray(key: "categoryIds" | "shippingRegionIds", id: string) {
    setForm((f: any) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x: string) => x !== id) : [...f[key], id] }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    try {
      const res = await fetch(`/api/suppliers/${supplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, minOrderQuantity: form.minOrderQuantity ? Number(form.minOrderQuantity) : null }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || "Save failed");
      setStatus("done");
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err.message);
      setStatus("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="card grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label">Business name</label>
        <input className="input" value={form.businessName} onChange={(e) => update("businessName", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Description</label>
        <textarea rows={4} className="input" value={form.description} onChange={(e) => update("description", e.target.value)} />
      </div>
      <div>
        <label className="label">Supplier type</label>
        <select className="input" value={form.supplierType} onChange={(e) => update("supplierType", e.target.value)}>
          {SUPPLIER_TYPES.map((t) => (
            <option key={t} value={t}>{SUPPLIER_TYPE_LABELS[t]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">City / region</label>
        <input className="input" value={form.cityRegion} onChange={(e) => update("cityRegion", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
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
      <div>
        <label className="label">Product keywords</label>
        <input className="input" value={form.productKeywords} onChange={(e) => update("productKeywords", e.target.value)} />
      </div>
      <div>
        <label className="label">Brands (comma separated)</label>
        <input className="input" value={form.brandNames} onChange={(e) => update("brandNames", e.target.value)} />
      </div>
      <div>
        <label className="label">Minimum order quantity</label>
        <input type="number" className="input" value={form.minOrderQuantity} onChange={(e) => update("minOrderQuantity", e.target.value)} />
      </div>
      <div>
        <label className="label">Unit</label>
        <input className="input" value={form.minOrderUnit} onChange={(e) => update("minOrderUnit", e.target.value)} />
      </div>
      <div className="flex items-center gap-4 sm:col-span-2">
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
        <label className="label">Price range</label>
        <input className="input" value={form.priceRange} onChange={(e) => update("priceRange", e.target.value)} />
      </div>
      <div>
        <label className="label">Lead time estimate</label>
        <input className="input" value={form.leadTimeEstimate} onChange={(e) => update("leadTimeEstimate", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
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
        <input className="input" value={form.paymentMethods} onChange={(e) => update("paymentMethods", e.target.value)} />
      </div>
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
      <div>
        <label className="label">Logo URL</label>
        <input className="input" value={form.logoUrl} onChange={(e) => update("logoUrl", e.target.value)} />
      </div>
      <div>
        <label className="label">Cover image URL</label>
        <input className="input" value={form.coverImageUrl} onChange={(e) => update("coverImageUrl", e.target.value)} />
      </div>

      {status === "error" && <p className="form-error sm:col-span-2">{errorMsg}</p>}
      {status === "done" && <p className="text-sm text-emerald-700 sm:col-span-2">Saved.</p>}
      <button type="submit" disabled={status === "loading"} className="btn-primary sm:col-span-2">
        {status === "loading" ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
