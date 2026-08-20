import { db } from "@/db/client";
import { suppliers } from "@/db/schema";
import { requireRole } from "@/lib/session";

function csvEscape(v: unknown): string {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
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
