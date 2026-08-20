"use client";

import { useState } from "react";

const LABELS: Record<string, string> = {
  categoryMatch: "Category match",
  keywordMatch: "Keyword match",
  countryShippingMatch: "Country / shipping match",
  verificationStatus: "Verification status",
  responseRate: "Response rate",
  profileCompleteness: "Profile completeness",
  featuredStatus: "Featured status",
};

export default function MatchingWeightsForm({ weights }: { weights: Record<string, number> }) {
  const [form, setForm] = useState(weights);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  const total = Object.values(form).reduce((a, b) => a + Number(b), 0);

  async function save() {
    setStatus("loading");
    const res = await fetch("/api/admin/settings/matching-weights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setStatus(res.ok ? "done" : "error");
  }

  return (
    <div className="space-y-3">
      {Object.entries(form).map(([key, value]) => (
        <div key={key} className="flex items-center justify-between gap-4">
          <label className="text-sm text-charcoal-700">{LABELS[key] || key}</label>
          <input
            type="number"
            min={0}
            max={100}
            value={value}
            onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
            className="input w-24"
          />
        </div>
      ))}
      <p className={`text-sm ${total === 100 ? "text-charcoal-500" : "text-red-700"}`}>Total: {total}{total !== 100 && " (should be 100)"}</p>
      <button onClick={save} disabled={status === "loading"} className="btn-primary">
        {status === "loading" ? "Saving…" : "Save weights"}
      </button>
      {status === "done" && <p className="text-sm text-emerald-700">Saved.</p>}
    </div>
  );
}
