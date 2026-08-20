import { NextResponse } from "next/server";
import { contactFormSchema } from "@/lib/validation/schemas";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";
import { notifyAdmin } from "@/lib/notify";

export async function POST(req: Request) {
  const { allowed } = checkRateLimit(rateLimitKeyFromRequest(req, "contact"), { limit: 5, windowMs: 10 * 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const parsed = contactFormSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid submission" }, { status: 400 });

  await notifyAdmin({
    type: "contact_form",
    title: `Contact form: ${parsed.data.name}`,
    body: `${parsed.data.email}: ${parsed.data.message}`,
  });

  return NextResponse.json({ ok: true });
}
