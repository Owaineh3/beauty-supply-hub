"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut } from "next-auth/react";

type Props = {
  session: { user?: { id: string; role: string; name?: string | null; email?: string | null } } | null;
};

export default function UserMenu({ session }: Props) {
  const [open, setOpen] = useState(false);

  if (!session?.user) {
    return (
      <Link href="/auth/signin" className="btn-ghost">
        Sign in
      </Link>
    );
  }

  const dashboardHref =
    session.user.role === "admin" ? "/admin" : session.user.role === "supplier" ? "/supplier/dashboard" : "/buyer/dashboard";

  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="btn-ghost">
        {session.user.name || session.user.email}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-48 rounded-xl border border-charcoal-700/10 bg-white p-1.5 shadow-card">
          <Link href={dashboardHref} className="block rounded-lg px-3 py-2 text-sm hover:bg-cream-100" onClick={() => setOpen(false)}>
            Dashboard
          </Link>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-cream-100"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
