"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AutomationRetryButton({ name }: { name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    await fetch(`/api/admin/automation/retry/${name}`, { method: "POST" });
    setBusy(false);
    router.refresh();
  }

  return (
    <button onClick={run} disabled={busy} className="btn-ghost text-xs">
      {busy ? "Running…" : "Run now"}
    </button>
  );
}
