"use client";

import { useState } from "react";

type Option = { id: string; name: string };

export default function RequestThreeForm({ categories, countries }: { categories: Option[]; countries: Option[] }) {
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
      setErrorMsg(err.message || "Something went wrong");
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="card p-6 text-center">
        <p className="text-lg font-semibold text-charcoal-900">Request received</p>
        <p className="mt-2 text-sm text-charcoal-600">
          We're matching you with relevant suppliers now and will follow up by email shortly.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
      <div>
        <label className="label">Your name</label>
        <input name="name" required className="input" />
      </div>
      <div>
        <label className="label">Email</label>
        <input name="email" type="email" required className="input" />
      </div>
      <div>
        <label className="label">Product category</label>
        <select name="categoryId" className="input">
          <option value="">Select a category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Country / delivery region</label>
        <select name="countryId" className="input">
          <option value="">Select a country</option>
          {countries.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label">What are you looking to launch?</label>
        <textarea name="specificProducts" rows={3} className="input" placeholder="e.g. Vegan face serum, low MOQ, private label" />
      </div>
      <label className="flex items-center gap-2 text-sm text-charcoal-600 sm:col-span-2">
        <input type="checkbox" name="contactPermission" value="true" defaultChecked className="h-4 w-4 rounded border-charcoal-700/30" />
        You can contact me about this request and matched suppliers.
      </label>
      {status === "error" && <p className="form-error sm:col-span-2">{errorMsg}</p>}
      <button type="submit" disabled={status === "loading"} className="btn-primary sm:col-span-2">
        {status === "loading" ? "Submitting…" : "Request 3 suppliers"}
      </button>
    </form>
  );
}
