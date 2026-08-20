import { NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { getMatchingWeights, setMatchingWeights } from "@/lib/matching";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({
  categoryMatch: z.coerce.number().min(0).max(100),
  keywordMatch: z.coerce.number().min(0).max(100),
  countryShippingMatch: z.coerce.number().min(0).max(100),
  verificationStatus: z.coerce.number().min(0).max(100),
  responseRate: z.coerce.number().min(0).max(100),
  profileCompleteness: z.coerce.number().min(0).max(100),
  featuredStatus: z.coerce.number().min(0).max(100),
});

export async function GET() {
  const weights = await getMatchingWeights();
  return NextResponse.json({ weights });
}

export async function POST(req: Request) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid weights" }, { status: 400 });

  const weights = await setMatchingWeights(parsed.data);
  await logAudit({ actorUserId: admin.id, action: "settings.matching_weights", entityType: "settings", meta: weights });

  return NextResponse.json({ ok: true, weights });
}
