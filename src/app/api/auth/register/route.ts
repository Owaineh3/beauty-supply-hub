import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { users, referrals } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail } from "@/lib/email/provider";
import { buyerWelcomeEmail } from "@/lib/email/templates";
import crypto from "crypto";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  // Raised from 8 and given a composition rule. bcryptjs at cost 12 is the
  // matching change in the hashing call below.
  password: z
    .string()
    .min(12, "Use at least 12 characters")
    .max(200)
    .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /[0-9]/.test(v), {
      message: "Use a mix of upper case, lower case and numbers",
    }),
  role: z.enum(["buyer", "supplier"]),
  referredByCode: z.string().max(64).optional(),
});

function generateReferralCode(name: string) {
  const base = name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase() || "USER";
  return `${base}${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

export async function POST(req: Request) {
  const { allowed } = checkRateLimit(rateLimitKeyFromRequest(req, "register"), { limit: 8, windowMs: 10 * 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the form for errors." }, { status: 400 });

  const email = parsed.data.email.toLowerCase().trim();
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const referralCode = generateReferralCode(parsed.data.name);

  const [user] = await db
    .insert(users)
    .values({
      name: parsed.data.name,
      email,
      passwordHash,
      role: parsed.data.role,
      referralCode,
      referredByCode: parsed.data.referredByCode || undefined,
    })
    .returning();

  if (parsed.data.referredByCode) {
    const [referrer] = await db.select().from(users).where(eq(users.referralCode, parsed.data.referredByCode)).limit(1);
    if (referrer) {
      await db.insert(referrals).values({
        code: parsed.data.referredByCode,
        ownerUserId: referrer.id,
        referredEmail: email,
        referredUserId: user.id,
        milestone: "signup",
        rewardStatus: "pending", // meaningful rewards are granted later on real milestones (claim, verify, paid, request) — see automation jobs
      });
    }
  }

  if (parsed.data.role === "buyer") {
    const { subject, html } = buyerWelcomeEmail({ name: parsed.data.name, browseUrl: `${process.env.PUBLIC_APP_URL || ""}/suppliers` });
    await sendEmail({ to: email, subject, html, tag: "buyer_welcome" });
  }

  return NextResponse.json({ ok: true, userId: user.id });
}
