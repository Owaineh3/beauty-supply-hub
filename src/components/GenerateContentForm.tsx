"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Opt = { id: string; name: string };

export default function GenerateContentForm({ categories, countries, suppliers }: { categories: Opt[]; countries: Opt[]; suppliers: Opt[] }) {
  const router = useRouter();
  const [type, setType] = useState("category_page");
  const [refId, setRefId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    setLoading(true);
    setError("");
    const body: Record<string, unknown> = { type };
    if (type === "category_page") body.categoryId = refId;
    if (type === "country_page") body.countryId = refId;
    if (type === "supplier_spotlight" || type === "social_draft") body.supplierId = refId;

    const res = await fetch("/api/admin/content/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data?.error || "Something went wrong");
      return;
    }
    router.refresh();
  }

  const needsRef = type !== "newsletter";
  const options = type === "category_page" ? categories : type === "country_page" ? countries : suppliers;

  return (
    <div className="card flex flex-wrap items-end gap-3 p-4">
      <div>
        <label className="label">Content type</label>
        <select value={type} onChange={(e) => { setType(e.target.value); setRefId(""); }} className="input">
          <option value="category_page">Category page</option>
          <option value="country_page">Country page</option>
          <option value="supplier_spotlight">Supplier spotlight</option>
          <option value="social_draft">Social drafts (5 platforms)</option>
          <option value="newsletter">Weekly newsletter</option>
        </select>
      </div>
      {needsRef && (
        <div className="min-w-[220px]">
          <label className="label">{type === "category_page" ? "Category" : type === "country_page" ? "Country" : "Supplier"}</label>
          <select value={refId} onChange={(e) => setRefId(e.target.value)} className="input">
            <option value="">Select…</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>
      )}
      <button onClick={generate} disabled={loading || (needsRef && !refId)} className="btn-primary">
        {loading ? "Generating…" : "Generate draft"}
      </button>
      {error && <p className="form-error w-full">{error}</p>}
    </div>
  );
}
