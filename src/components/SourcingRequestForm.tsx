"use client";

import { useState } from "react";

type Option = { id: string; name: string };

export default function SourcingRequestForm({ categories, countries }: { categories: Option[]; countries: Option[] }) {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    const form = new FormData(e.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const res = await fetch("/api/sourcing-requests", {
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
      <div className="card p-8 text-center">
        <p className="text-xl font-semibold text-charcoal-900">Request received</p>
        <p className="mt-2 text-charcoal-600">
          We've started matching you with relevant suppliers. Check your email for updates, and we'll follow up as
          soon as suppliers respond.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
      <div>
        <label className="label">Your name *</label>
        <input name="name" required className="input" />
      </div>
      <div>
        <label className="label">Business name</label>
        <input name="businessName" className="input" />
      </div>
      <div>
        <label className="label">Email *</label>
        <input name="email" type="email" required className="input" />
      </div>
      <div>
        <label className="label">Phone or WhatsApp</label>
        <input name="phoneWhatsapp" className="input" />
      </div>
      <div>
        <label className="label">Country</label>
        <select name="countryId" className="input">
          <option value="">Select a country</option>
          {countries.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Region</label>
        <input name="region" className="input" placeholder="e.g. Northeast US" />
      </div>
      <div>
        <label className="label">Product category</label>
        <select name="categoryId" className="input">
          <option value="">Select a category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Estimated quantity</label>
        <input name="estimatedQuantity" className="input" placeholder="e.g. 500 units" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Specific products needed</label>
        <textarea name="specificProducts" rows={3} className="input" placeholder="e.g. Sulfate-free shampoo, hyaluronic serum" />
      </div>
      <div>
        <label className="label">Preferred brands (if any)</label>
        <input name="preferredBrands" className="input" />
      </div>
      <div>
        <label className="label">Budget or price range</label>
        <input name="budgetRange" className="input" placeholder="e.g. $2-5 per unit" />
      </div>
      <div>
        <label className="label">Required delivery region</label>
        <input name="deliveryRegion" className="input" placeholder="e.g. North America" />
      </div>
      <div>
        <label className="label">Target launch date</label>
        <input name="targetLaunchDate" type="date" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Additional notes</label>
        <textarea name="additionalNotes" rows={3} className="input" />
      </div>
      <label className="flex items-center gap-2 text-sm text-charcoal-600 sm:col-span-2">
        <input type="checkbox" name="contactPermission" value="true" defaultChecked className="h-4 w-4 rounded border-charcoal-700/30" />
        You can contact me about this request and matched suppliers.
      </label>
      {status === "error" && <p className="form-error sm:col-span-2">{errorMsg}</p>}
      <button type="submit" disabled={status === "loading"} className="btn-primary sm:col-span-2">
        {status === "loading" ? "Submitting…" : "Submit sourcing request"}
      </button>
    </form>
  );
}
