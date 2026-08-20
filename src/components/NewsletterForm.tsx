"use client";

import { useState } from "react";

export default function NewsletterForm({ compact = false, source = "unknown" }: { compact?: boolean; source?: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source }),
      });
      if (!res.ok) throw new Error();
      setStatus("done");
      setEmail("");
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") {
    return <p className="text-sm text-charcoal-700">You're subscribed — thanks for joining.</p>;
  }

  return (
    <form onSubmit={onSubmit} className={compact ? "flex gap-2" : "flex flex-col gap-3 sm:flex-row"}>
      <input
        type="email"
        required
        placeholder="you@brand.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={compact ? "input w-56" : "input"}
      />
      <button type="submit" disabled={status === "loading"} className="btn-primary whitespace-nowrap">
        {status === "loading" ? "Subscribing…" : "Subscribe"}
      </button>
      {status === "error" && <p className="form-error">Something went wrong — try again.</p>}
    </form>
  );
}
