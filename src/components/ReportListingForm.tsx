"use client";

import { useState } from "react";

export default function ReportListingForm({ supplierId }: { supplierId: string }) {
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supplierId, message, type: "report_inaccurate" }),
      });
      if (!res.ok) throw new Error();
      setStatus("done");
      setMessage("");
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") return <p className="mt-3 text-sm text-charcoal-600">Thanks — our team will review this.</p>;

  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
      <input
        required
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="What looks inaccurate?"
        className="input flex-1"
      />
      <button type="submit" disabled={status === "loading"} className="btn-secondary whitespace-nowrap">
        {status === "loading" ? "Sending…" : "Report"}
      </button>
      {status === "error" && <p className="form-error">Something went wrong.</p>}
    </form>
  );
}
