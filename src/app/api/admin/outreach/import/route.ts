import { NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { importOutreachCsv } from "@/lib/outreach";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({ csv: z.string().min(1), campaignName: z.string().min(1) });

export async function POST(req: Request) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  const result = await importOutreachCsv(parsed.data.csv, parsed.data.campaignName);
  await logAudit({ actorUserId: admin.id, action: "outreach.import", entityType: "campaign", entityId: result.campaignId, meta: result });

  return NextResponse.json({ ok: true, ...result });
}
