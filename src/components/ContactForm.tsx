"use client";

import { useState } from "react";

export default function ContactForm() {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      if (!res.ok) throw new Error();
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") return <p className="card p-6 text-charcoal-700">Thanks — we'll get back to you soon.</p>;

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-6">
      <div>
        <label className="label">Name</label>
        <input name="name" required className="input" />
      </div>
      <div>
        <label className="label">Email</label>
        <input name="email" type="email" required className="input" />
      </div>
      <div>
        <label className="label">Message</label>
        <textarea name="message" required rows={5} className="input" />
      </div>
      <button type="submit" disabled={status === "loading"} className="btn-primary">
        {status === "loading" ? "Sending…" : "Send message"}
      </button>
      {status === "error" && <p className="form-error">Something went wrong — please try again.</p>}
    </form>
  );
}
