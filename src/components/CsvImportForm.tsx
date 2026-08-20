"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CsvImportForm() {
  const router = useRouter();
  const [campaignName, setCampaignName] = useState("General outreach");
  const [csv, setCsv] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result || ""));
    reader.readAsText(file);
  }

  async function submit() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/admin/outreach/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv, campaignName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Import failed");
      setResult(data);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card space-y-3 p-5">
      <div>
        <label className="label">Campaign name</label>
        <input value={campaignName} onChange={(e) => setCampaignName(e.target.value)} className="input max-w-sm" />
      </div>
      <div>
        <label className="label">CSV file (columns: businessName, website, country, category, email, phone, socialLink, sourceUrl, notes)</label>
        <input type="file" accept=".csv,text/csv" onChange={onFile} className="text-sm" />
      </div>
      {csv && <p className="text-xs text-charcoal-500">{csv.split("\n").length - 1} row(s) loaded.</p>}
      <button onClick={submit} disabled={loading || !csv} className="btn-primary">
        {loading ? "Importing…" : "Import & send invitations"}
      </button>
      {error && <p className="form-error">{error}</p>}
      {result && (
        <p className="text-sm text-charcoal-700">
          Imported {result.imported} of {result.totalRows} rows ({result.duplicates} duplicates skipped, {result.suppressed} suppressed, {result.sent} invitations sent).
        </p>
      )}
    </div>
  );
}
