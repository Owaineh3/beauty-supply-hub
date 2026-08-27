import { db } from "@/db/client";
import { suppliers } from "@/db/schema";
import { requireRole } from "@/lib/session";

function csvEscape(v: unknown): string {
  let s = v == null ? "" : String(v);
  // Formula injection: Excel and Sheets evaluate a leading =, +, -, @, tab or
  // CR even inside a quoted field. Supplier business names are attacker-
  // controlled via self-service submission, so an exported cell could run
  // =HYPERLINK(...) against the admin who opens the file.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET() {
  await requireRole("admin");
  const rows = await db.select().from(suppliers);

  const columns: (keyof (typeof rows)[number])[] = [
    "businessName", "slug", "supplierType", "status", "countryId", "cityRegion",
    "minOrderQuantity", "sampleAvailable", "privateLabelAvailable", "whiteLabelAvailable",
    "website", "businessEmail", "businessPhone", "profileCompleteness", "isFeatured",
    "sourceUrl", "lastCheckedAt", "createdAt",
  ];

  const header = columns.join(",");
  const lines = rows.map((r) => columns.map((c) => csvEscape((r as any)[c])).join(","));
  const csv = [header, ...lines].join("\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="suppliers-export.csv"`,
    },
  });
}
