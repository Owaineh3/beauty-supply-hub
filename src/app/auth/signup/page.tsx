"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function SignUpPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "buyer", referredByCode: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data?.error || "Something went wrong");
      setLoading(false);
      return;
    }
    const signInRes = await signIn("credentials", { email: form.email, password: form.password, redirect: false });
    setLoading(false);
    if (signInRes?.error) {
      router.push("/auth/signin");
      return;
    }
    router.push(form.role === "supplier" ? "/supplier/onboarding" : "/buyer/dashboard");
    router.refresh();
  }

  return (
    <div className="container-page flex max-w-md flex-col items-center py-16">
      <h1 className="section-heading">Create an account</h1>
      <form onSubmit={onSubmit} className="card mt-6 w-full space-y-4 p-6">
        <div>
          <label className="label">I am a…</label>
          <div className="grid grid-cols-2 gap-2">
            {["buyer", "supplier"].map((r) => (
              <button
                type="button"
                key={r}
                onClick={() => setForm({ ...form, role: r })}
                className={`rounded-lg border px-3 py-2 text-sm capitalize ${form.role === r ? "border-accent-500 bg-accent-50 text-accent-700" : "border-charcoal-700/15 text-charcoal-700"}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Name</label>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Email</label>
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Password</label>
          <input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Referral code (optional)</label>
          <input value={form.referredByCode} onChange={(e) => setForm({ ...form, referredByCode: e.target.value })} className="input" />
        </div>
        {error && <p className="form-error">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-sm text-charcoal-600">
        Already have an account? <Link href="/auth/signin" className="text-accent-600 hover:underline">Sign in</Link>
      </p>
    </div>
  );
}
