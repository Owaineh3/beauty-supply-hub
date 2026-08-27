"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function SignInPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }
    // Only same-origin relative paths. Previously any absolute URL was
    // accepted, so ?callbackUrl=https://evil.tld sent the user to an
    // attacker's page immediately after a successful login.
    const requested = params.get("callbackUrl") || "/";
    const safeTarget = requested.startsWith("/") && !requested.startsWith("//") ? requested : "/";
    router.push(safeTarget);
    router.refresh();
  }

  return (
    <div className="container-page flex max-w-md flex-col items-center py-16">
      <h1 className="section-heading">Sign in</h1>
      <form onSubmit={onSubmit} className="card mt-6 w-full space-y-4 p-6">
        <div>
          <label className="label">Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">Password</label>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
        </div>
        {error && <p className="form-error">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-charcoal-600">
        Don't have an account? <Link href="/auth/signup" className="text-accent-600 hover:underline">Create one</Link>
      </p>
    </div>
  );
}
