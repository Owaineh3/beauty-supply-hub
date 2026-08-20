"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SUPPLIER_STATUSES } from "@/lib/constants";

export default function AdminSupplierActions({ supplier }: { supplier: any }) {
  const router = useRouter();
  const [status, setStatus] = useState(supplier.status);
  const [busy, setBusy] = useState(false);
  const [duplicateId, setDuplicateId] = useState("");

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    await fetch(`/api/suppliers/${supplier.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    router.refresh();
  }

  async function verify(type: string) {
    setBusy(true);
    await fetch(`/api/admin/suppliers/${supplier.id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    setBusy(false);
    router.refresh();
  }

  async function toggleFeature(on: boolean) {
    setBusy(true);
    if (on) {
      await fetch(`/api/admin/suppliers/${supplier.id}/feature`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: 30, amountCents: 0 }),
      });
    } else {
      await fetch(`/api/admin/suppliers/${supplier.id}/feature`, { method: "DELETE" });
    }
    setBusy(false);
    router.refresh();
  }

  async function merge() {
    if (!duplicateId) return;
    setBusy(true);
    await fetch(`/api/admin/suppliers/${supplier.id}/merge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duplicateSupplierId: duplicateId }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="card mt-6 flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label">Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input">
            {SUPPLIER_STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
            ))}
          </select>
        </div>
        <button disabled={busy} onClick={() => patch({ status })} className="btn-primary">Update status</button>
        <button disabled={busy} onClick={() => patch({ status: "pending_review" === supplier.status ? "unverified" : status })} className="btn-secondary">Approve as unverified</button>
        <button disabled={busy} onClick={() => patch({ status: "suspended" })} className="btn-secondary">Suspend</button>
        <button disabled={busy} onClick={() => patch({ status: "archived" })} className="btn-secondary">Archive</button>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-charcoal-700/10 pt-4">
        <span className="label mb-0">Verification:</span>
        <button disabled={busy} onClick={() => verify("contact_verified")} className="btn-secondary">Mark contact verified</button>
        <button disabled={busy} onClick={() => verify("business_verified")} className="btn-secondary">Mark business verified</button>
        <button disabled={busy} onClick={() => verify("rechecked")} className="btn-secondary">Mark recently rechecked</button>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-charcoal-700/10 pt-4">
        <span className="label mb-0">Featured:</span>
        {supplier.isFeatured ? (
          <button disabled={busy} onClick={() => toggleFeature(false)} className="btn-secondary">Remove featured</button>
        ) : (
          <button disabled={busy} onClick={() => toggleFeature(true)} className="btn-primary">Feature for 30 days (test mode)</button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-charcoal-700/10 pt-4">
        <span className="label mb-0">Merge duplicate into this profile:</span>
        <input value={duplicateId} onChange={(e) => setDuplicateId(e.target.value)} placeholder="Duplicate supplier ID" className="input w-64" />
        <button disabled={busy || !duplicateId} onClick={merge} className="btn-secondary">Merge</button>
      </div>
    </div>
  );
}
