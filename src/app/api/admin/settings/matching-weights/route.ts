import { NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { getMatchingWeights, setMatchingWeights } from "@/lib/matching";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const schema = z
  .object({
    categoryMatch: z.coerce.number().min(0).max(100),
    keywordMatch: z.coerce.number().min(0).max(100),
    countryShippingMatch: z.coerce.number().min(0).max(100),
    verificationStatus: z.coerce.number().min(0).max(100),
    responseRate: z.coerce.number().min(0).max(100),
    profileCompleteness: z.coerce.number().min(0).max(100),
    featuredStatus: z.coerce.number().min(0).max(100),
  })
  // The sum was previously only checked in client-side helper text, and the
  // Save button was not disabled. Setting all seven to 100 produced match
  // scores up to 700 stored in the same column as historical 0-100 scores,
  // making every stored score silently incomparable.
  .refine(
    (w) => {
      const total = Object.values(w).reduce((a, b) => a + b, 0);
      return Math.abs(total - 100) < 0.01;
    },
    { message: "Weights must add up to exactly 100." }
  );

export async function GET() {
  // Was unauthenticated — the only handler under /api/admin without a role
  // check. It leaks the exact ranking formula, which lets a supplier tune
  // their listing to game buyer match order.
  await requireRole("admin");
  const weights = await getMatchingWeights();
  return NextResponse.json({ weights });
}

export async function POST(req: Request) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid weights" },
      { status: 400 }
    );
  }

  const weights = await setMatchingWeights(parsed.data);
  await logAudit({ actorUserId: admin.id, action: "settings.matching_weights", entityType: "settings", meta: weights });

  return NextResponse.json({ ok: true, weights });
}
