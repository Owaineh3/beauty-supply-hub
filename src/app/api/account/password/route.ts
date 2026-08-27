import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/session";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";
import { logAudit } from "@/lib/audit";

// There was previously NO way to change a password anywhere in the app, while
// the seed script printed "change it after first login" — describing a
// feature that did not exist. Combined with a hardcoded seeded admin
// password, that was a full-takeover path on every deployment.

const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(200),
    newPassword: z
      .string()
      .min(12, "Use at least 12 characters")
      .max(200)
      .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /[0-9]/.test(v), {
        message: "Use a mix of upper case, lower case and numbers",
      }),
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: "New password must be different from the current one",
    path: ["newPassword"],
  });

export async function POST(req: Request) {
  const user = await requireUser();

  const rl = checkRateLimit(rateLimitKeyFromRequest(req, "password-change"), { limit: 5, windowMs: 15 * 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid request" }, { status: 400 });
  }

  const [row] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  if (!row?.passwordHash) {
    return NextResponse.json({ error: "This account has no password set." }, { status: 400 });
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, row.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, user.id));
  await logAudit({ actorUserId: user.id, action: "account.password_changed", entityType: "user", entityId: user.id });

  return NextResponse.json({ ok: true });
}
