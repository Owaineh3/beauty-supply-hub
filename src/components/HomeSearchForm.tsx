"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type CategoryOption = { id: string; name: string; slug: string };
type CountryOption = { id: string; name: string; code: string };

export default function HomeSearchForm({ categories, countries }: { categories: CategoryOption[]; countries: CountryOption[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [country, setCountry] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (country) params.set("country", country);
    router.push(`/suppliers?${params.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search suppliers, products, or brands…"
        className="input flex-1 border-0 focus:ring-0 sm:pl-4"
      />
      <div className="h-px w-full bg-charcoal-700/10 sm:h-8 sm:w-px" />
      <select value={category} onChange={(e) => setCategory(e.target.value)} className="input border-0 focus:ring-0 sm:w-56">
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.slug}>
            {c.name}
          </option>
        ))}
      </select>
      <div className="h-px w-full bg-charcoal-700/10 sm:h-8 sm:w-px" />
      <select value={country} onChange={(e) => setCountry(e.target.value)} className="input border-0 focus:ring-0 sm:w-48">
        <option value="">All countries</option>
        {countries.map((c) => (
          <option key={c.id} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
      <button type="submit" className="btn-primary sm:ml-1">
        Find suppliers
      </button>
    </form>
  );
}
