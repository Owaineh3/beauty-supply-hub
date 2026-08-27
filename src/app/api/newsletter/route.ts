import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { newsletterSubscribers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";
import { z } from "zod";

const schema = z.object({
  // Capped: with no .max() a single unauthenticated POST could store a
  // multi-megabyte "email" and fill the disk.
  email: z.string().trim().toLowerCase().email().max(254),
  source: z.string().max(120).optional(),
});

export async function POST(req: Request) {
  const { allowed } = checkRateLimit(rateLimitKeyFromRequest(req, "newsletter"), { limit: 5, windowMs: 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid email" }, { status: 400 });

  const email = parsed.data.email.toLowerCase().trim();
  const [existing] = await db.select().from(newsletterSubscribers).where(eq(newsletterSubscribers.email, email)).limit(1);
  if (existing) {
    if (existing.unsubscribedAt) {
      await db.update(newsletterSubscribers).set({ unsubscribedAt: null }).where(eq(newsletterSubscribers.id, existing.id));
    }
    return NextResponse.json({ ok: true });
  }

  await db.insert(newsletterSubscribers).values({ email, source: parsed.data.source });
  return NextResponse.json({ ok: true });
}
