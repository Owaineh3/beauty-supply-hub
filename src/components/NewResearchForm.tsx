"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewResearchForm() {
  const router = useRouter();
  const [inputType, setInputType] = useState<"url" | "search">("url");
  const [inputUrl, setInputUrl] = useState("");
  const [searchTerms, setSearchTerms] = useState("");
  const [countryHint, setCountryHint] = useState("");
  const [categoryHint, setCategoryHint] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputType, inputUrl, searchTerms, countryHint, categoryHint }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Something went wrong");
      router.push(`/admin/research/${data.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="card flex flex-wrap items-end gap-3 p-4">
      <div>
        <label className="label">Type</label>
        <select value={inputType} onChange={(e) => setInputType(e.target.value as any)} className="input">
          <option value="url">Research one supplier URL</option>
          <option value="search">Queue a category/country research task</option>
        </select>
      </div>
      {inputType === "url" ? (
        <div className="min-w-[280px] flex-1">
          <label className="label">Supplier URL</label>
          <input required value={inputUrl} onChange={(e) => setInputUrl(e.target.value)} className="input" placeholder="https://example.com" />
        </div>
      ) : (
        <div className="min-w-[280px] flex-1">
          <label className="label">Search terms / notes</label>
          <input value={searchTerms} onChange={(e) => setSearchTerms(e.target.value)} className="input" placeholder="e.g. low MOQ private label haircare Turkey" />
        </div>
      )}
      <div>
        <label className="label">Country hint</label>
        <input value={countryHint} onChange={(e) => setCountryHint(e.target.value)} className="input w-40" />
      </div>
      <div>
        <label className="label">Category hint</label>
        <input value={categoryHint} onChange={(e) => setCategoryHint(e.target.value)} className="input w-40" />
      </div>
      <button type="submit" disabled={loading} className="btn-primary">{loading ? "Researching…" : "Research"}</button>
      {error && <p className="form-error w-full">{error}</p>}
    </form>
  );
}
