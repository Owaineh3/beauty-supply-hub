import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { reviews } from "@/db/schema";
import { reportListingSchema } from "@/lib/validation/schemas";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";
import { getSession } from "@/lib/session";
import { notifyAdmin } from "@/lib/notify";

export async function POST(req: Request) {
  const { allowed } = checkRateLimit(rateLimitKeyFromRequest(req, "report_listing"), { limit: 5, windowMs: 10 * 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const body = await req.json().catch(() => null);
  const parsed = reportListingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid submission" }, { status: 400 });

  const session = await getSession();
  const [review] = await db
    .insert(reviews)
    .values({
      supplierId: parsed.data.supplierId,
      userId: session?.user?.id,
      type: "report_inaccurate",
      message: parsed.data.message,
    })
    .returning();

  await notifyAdmin({
    type: "listing_reported",
    title: "A listing was reported as inaccurate",
    body: parsed.data.message,
    link: `/admin/suppliers/${parsed.data.supplierId}`,
  });

  return NextResponse.json({ ok: true, id: review.id });
}
