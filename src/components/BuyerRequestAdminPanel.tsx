"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BUYER_REQUEST_STATUSES } from "@/lib/constants";

export default function BuyerRequestAdminPanel({
  requestId,
  status: initialStatus,
  internalNotes: initialNotes,
  matches,
  allSuppliers,
}: {
  requestId: string;
  status: string;
  internalNotes: string;
  matches: { match: any; supplier: any }[];
  allSuppliers: { id: string; businessName: string }[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [notes, setNotes] = useState(initialNotes);
  const [supplierToAdd, setSupplierToAdd] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveStatus() {
    setBusy(true);
    await fetch(`/api/admin/buyer-requests/${requestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, internalNotes: notes }),
    });
    setBusy(false);
    router.refresh();
  }

  async function addMatch() {
    if (!supplierToAdd) return;
    setBusy(true);
    await fetch(`/api/admin/buyer-requests/${requestId}/matches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ supplierId: supplierToAdd }),
    });
    setSupplierToAdd("");
    setBusy(false);
    router.refresh();
  }

  async function removeMatch(supplierId: string) {
    setBusy(true);
    await fetch(`/api/admin/buyer-requests/${requestId}/matches`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ supplierId }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="card p-5">
        <p className="font-semibold text-charcoal-900">Status &amp; notes</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label className="label">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input">
              {BUYER_REQUEST_STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
              ))}
            </select>
          </div>
          <button disabled={busy} onClick={saveStatus} className="btn-primary">Save</button>
        </div>
        <div className="mt-3">
          <label className="label">Internal notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="input" />
        </div>
      </div>

      <div className="card p-5">
        <p className="font-semibold text-charcoal-900">Matches ({matches.length})</p>
        <div className="mt-3 space-y-2">
          {matches.map(({ match, supplier }) => (
            <div key={match.id} className="flex items-center justify-between rounded-lg border border-charcoal-700/10 p-3">
              <div>
                <Link href={`/admin/suppliers/${supplier.id}`} className="font-medium text-charcoal-900 hover:underline">{supplier.businessName}</Link>
                <p className="text-xs text-charcoal-500">Score: {match.score} · Source: {match.source}</p>
              </div>
              <button disabled={busy} onClick={() => removeMatch(supplier.id)} className="btn-ghost text-red-700">Remove</button>
            </div>
          ))}
          {matches.length === 0 && <p className="text-sm text-charcoal-500">No matches yet.</p>}
        </div>
        <div className="mt-4 flex gap-2">
          <select value={supplierToAdd} onChange={(e) => setSupplierToAdd(e.target.value)} className="input flex-1">
            <option value="">Add a supplier manually…</option>
            {allSuppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.businessName}</option>
            ))}
          </select>
          <button disabled={busy || !supplierToAdd} onClick={addMatch} className="btn-secondary">Add</button>
        </div>
      </div>
    </div>
  );
}
