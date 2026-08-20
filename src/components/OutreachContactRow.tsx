"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function OutreachContactRow({ contact }: { contact: any }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function setStatus(status: string) {
    setBusy(true);
    await fetch(`/api/admin/outreach/contacts/${contact.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <tr className="border-b border-charcoal-700/5">
      <td className="p-3">{contact.businessName || "—"}</td>
      <td className="p-3">{contact.email}</td>
      <td className="p-3"><span className="badge-neutral">{contact.status.replace(/_/g, " ")}</span></td>
      <td className="p-3">{contact.currentStep}</td>
      <td className="p-3">
        {!["replied", "registered", "opted_out", "not_interested"].includes(contact.status) && (
          <div className="flex gap-1">
            <button disabled={busy} onClick={() => setStatus("replied")} className="btn-ghost text-xs">Mark replied</button>
            <button disabled={busy} onClick={() => setStatus("not_interested")} className="btn-ghost text-xs">Not interested</button>
            <button disabled={busy} onClick={() => setStatus("opted_out")} className="btn-ghost text-xs text-red-700">Opt out</button>
          </div>
        )}
      </td>
    </tr>
  );
}
