import { NextResponse } from "next/server";
import { z } from "zod";
import { addToSuppressionList } from "@/lib/email/provider";
import { db } from "@/db/client";
import { newsletterSubscribers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyUnsubscribe } from "@/lib/unsubscribeToken";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  // Present on every link we send. Absent only when someone types their
  // address into the form by hand.
  token: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  // Rate limited: this endpoint writes a permanent, un-deletable suppression
  // entry, so an unauthenticated caller must not be able to loop over it.
  const rl = checkRateLimit(rateLimitKeyFromRequest(req, "unsubscribe"), { limit: 5, windowMs: 10 * 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid email" }, { status: 400 });

  const { email, token } = parsed.data;

  // A valid signed token proves the request came from a link we sent to this
  // address, so we can act immediately. Without one we still honour the
  // request for the *newsletter* (low blast radius, and it is the case where
  // someone genuinely typed their address in) but we do NOT add a global
  // suppression entry, because that would also block transactional mail.
  const verified = token ? verifyUnsubscribe(email, token) : false;

  await db.update(newsletterSubscribers).set({ unsubscribedAt: new Date() }).where(eq(newsletterSubscribers.email, email));

  if (verified) {
    await addToSuppressionList(email, "unsubscribed");
    return NextResponse.json({ ok: true, scope: "all" });
  }

  return NextResponse.json({
    ok: true,
    scope: "newsletter",
    note: "Newsletter unsubscribed. Use the unsubscribe link in one of our emails to stop all messages.",
  });
}
