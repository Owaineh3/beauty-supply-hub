"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ContentDraftRow({ page }: { page: any }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(page.body);
  const [busy, setBusy] = useState(false);

  async function act(action: "approve" | "publish" | "unpublish" | "reject") {
    setBusy(true);
    await fetch(`/api/admin/content/${page.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    setBusy(false);
    router.refresh();
  }

  async function save() {
    setBusy(true);
    await fetch(`/api/admin/content/${page.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-charcoal-900">{page.title}</p>
          <p className="text-xs text-charcoal-500">{page.type} · {page.status}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setOpen((v) => !v)} className="btn-ghost">{open ? "Collapse" : "Review"}</button>
          {page.status === "draft" && <button disabled={busy} onClick={() => act("approve")} className="btn-secondary">Approve</button>}
          {page.status === "approved" && <button disabled={busy} onClick={() => act("publish")} className="btn-primary">Publish</button>}
          {page.status === "published" && <button disabled={busy} onClick={() => act("unpublish")} className="btn-secondary">Unpublish</button>}
          {page.status !== "published" && <button disabled={busy} onClick={() => act("reject")} className="btn-ghost text-red-700">Reject</button>}
        </div>
      </div>
      {open && (
        <div className="mt-4 space-y-3">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} className="input" />
          <button disabled={busy} onClick={save} className="btn-secondary">Save edits</button>
        </div>
      )}
    </div>
  );
}
