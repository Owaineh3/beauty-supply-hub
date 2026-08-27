// Signed unsubscribe tokens.
//
// The unsubscribe endpoint previously accepted a bare email address with no
// proof of ownership, no session and no rate limit. Because sendEmail()
// consults the suppression list before EVERY message (transactional included),
// that let anyone permanently cut off any address on the platform — supplier
// emails are published on every public profile, so the whole directory could
// be silenced with a scripted loop.
//
// Tokens are HMAC-SHA256 over the lowercased address, keyed on SESSION_SECRET.
// They are deliberately NOT time-limited: an unsubscribe link must keep working
// for the life of the email it was sent in.
import { createHmac, timingSafeEqual } from "node:crypto";

function key(): string {
  const secret = process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required to sign unsubscribe links");
  return secret;
}

export function signUnsubscribe(email: string): string {
  const normalised = email.toLowerCase().trim();
  return createHmac("sha256", key()).update(`unsubscribe:${normalised}`).digest("base64url");
}

export function verifyUnsubscribe(email: string, token: string): boolean {
  if (!token) return false;
  let expected: string;
  try {
    expected = signUnsubscribe(email);
  } catch {
    return false;
  }
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Absolute one-click unsubscribe URL to embed in an email footer. */
export function unsubscribeUrl(email: string, appUrl: string): string {
  const normalised = email.toLowerCase().trim();
  const params = new URLSearchParams({ email: normalised, token: signUnsubscribe(normalised) });
  return `${appUrl}/unsubscribe?${params.toString()}`;
}
