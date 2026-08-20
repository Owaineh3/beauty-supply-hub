"use client";

import { useState } from "react";

export default function ClaimForm({ supplierId, businessName }: { supplierId: string; businessName: string }) {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    const form = new FormData(e.currentTarget);
    const payload = { supplierId, ...Object.fromEntries(form.entries()) };
    try {
      const res = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Something went wrong");
      }
      setStatus("done");
    } catch (err: any) {
      setErrorMsg(err.message);
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="card p-6">
        <p className="font-semibold text-charcoal-900">Claim submitted</p>
        <p className="mt-2 text-sm text-charcoal-600">
          We'll review your claim for {businessName} and email you once it's approved.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-6">
      <div>
        <label className="label">Your name *</label>
        <input name="contactName" required className="input" />
      </div>
      <div>
        <label className="label">Your role at the business</label>
        <input name="role" className="input" placeholder="e.g. Owner, Sales Manager" />
      </div>
      <div>
        <label className="label">Business email *</label>
        <input name="contactEmail" type="email" required className="input" />
      </div>
      <div>
        <label className="label">Phone</label>
        <input name="contactPhone" className="input" />
      </div>
      <div>
        <label className="label">How can we confirm you're authorized to manage this listing?</label>
        <textarea name="proofDetails" rows={3} className="input" placeholder="e.g. Business email domain, LinkedIn profile, registration number" />
      </div>
      {status === "error" && <p className="form-error">{errorMsg}</p>}
      <button type="submit" disabled={status === "loading"} className="btn-primary w-full">
        {status === "loading" ? "Submitting…" : "Submit claim request"}
      </button>
    </form>
  );
}
