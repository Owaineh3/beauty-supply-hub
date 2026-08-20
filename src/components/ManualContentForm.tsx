"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CONTENT_TYPES, CONTENT_TYPE_LABELS } from "@/lib/constants";

export default function ManualContentForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ type: "buyer_guide", title: "", body: "", seoTitle: "", metaDescription: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setLoading(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({})))?.error || "Something went wrong");
      return;
    }
    setForm({ type: "buyer_guide", title: "", body: "", seoTitle: "", metaDescription: "" });
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn-secondary">
        Write a page manually (guides, FAQ, comparisons…)
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="input">
            {CONTENT_TYPES.map((t) => (
              <option key={t} value={t}>{CONTENT_TYPE_LABELS[t]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Title</label>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className="input" />
        </div>
      </div>
      <div>
        <label className="label">Body</label>
        <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required rows={6} className="input" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">SEO title</label>
          <input value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Meta description</label>
          <input value={form.metaDescription} onChange={(e) => setForm({ ...form, metaDescription: e.target.value })} className="input" />
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={loading} className="btn-primary">{loading ? "Saving…" : "Save as draft"}</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">Cancel</button>
      </div>
    </form>
  );
}
