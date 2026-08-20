"use client";

import { useState } from "react";

export default function UnsubscribePage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    await fetch("/api/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    setStatus("done");
  }

  return (
    <div className="container-page max-w-md py-14">
      <h1 className="section-heading">Unsubscribe</h1>
      {status === "done" ? (
        <p className="mt-4 text-charcoal-600">You've been unsubscribed from BeautySupply Hub emails.</p>
      ) : (
        <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@brand.com"
            className="input"
          />
          <button type="submit" disabled={status === "loading"} className="btn-primary">
            Unsubscribe
          </button>
        </form>
      )}
    </div>
  );
}
