"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import Link from "next/link";

export default function SaveSupplierButton({ supplierId }: { supplierId: string }) {
  const { data: session } = useSession();
  const [saved, setSaved] = useState(false);

  if (!session?.user) {
    return (
      <Link href="/auth/signin" className="btn-secondary text-sm">
        Sign in to save
      </Link>
    );
  }

  async function toggle() {
    const res = await fetch("/api/saved-suppliers", {
      method: saved ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ supplierId }),
    });
    if (res.ok) setSaved(!saved);
  }

  return (
    <button onClick={toggle} className="btn-secondary text-sm">
      {saved ? "Saved ✓" : "Save supplier"}
    </button>
  );
}
