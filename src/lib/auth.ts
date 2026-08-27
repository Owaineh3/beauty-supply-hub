import { type AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { UserRole } from "@/lib/constants";
import { checkRateLimit } from "@/lib/rateLimit";
import { assertAuthSecret } from "@/lib/env";

// Credentials-only auth (JWT session strategy — no DB session table needed).
// This keeps the auth stack free and dependency-light for the MVP. Social
// login providers (Google, etc.) can be added later by dropping additional
// providers into the `providers` array below and setting their env vars.

// A bcrypt hash of a value nobody can supply. Compared against when the
// account does not exist so that a miss costs the same wall-clock time as a
// hit — without it, "user absent" returned in ~3ms and "wrong password" in
// ~90ms, which is a clean user-enumeration oracle.
const BCRYPT_COST = 12;
// A cost-12 hash of a value nobody can supply. MUST use the same cost factor
// as real password hashes, or the comparison time itself reveals whether the
// account exists — a cost-10 dummy against cost-12 real hashes measured 89ms
// vs 345ms, which is a louder oracle than having no dummy at all.
const DUMMY_HASH = "$2a$12$CJfDo1sF0EM68hClmCCpEOujiHTcWcvztuvlhJH6MfkT8vcTcPX.u";

// How often a live session re-checks its role against the database. Without
// this the role is frozen into the JWT at sign-in, so a demoted admin keeps
// admin rights until the token expires.
const ROLE_REFRESH_MS = 5 * 60_000;

function ipFromAuthRequest(req: unknown): string {
  const headers = (req as { headers?: Record<string, string | undefined> })?.headers || {};
  const get = (n: string) => headers[n] ?? headers[n.toLowerCase()];
  const cf = get("cf-connecting-ip");
  if (cf) return cf.trim();
  const real = get("x-real-ip");
  if (real) return real.trim();
  const fwd = get("x-forwarded-for");
  if (!fwd) return "unknown";
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS || 1));
  const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
  return parts[Math.max(0, parts.length - hops)] || "unknown";
}

export const authOptions: AuthOptions = {
  session: {
    strategy: "jwt",
    // NextAuth defaults to 30 days. A directory admin session living a month
    // is longer than it needs to; 7 days with a rolling refresh is plenty.
    maxAge: 7 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  secret: assertAuthSecret(),
  pages: {
    signIn: "/auth/signin",
  },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email.toLowerCase().trim();

        // Sign-in was previously the only unauthenticated write path with no
        // rate limit at all — 12 guesses completed in 139ms in testing.
        // Limit per IP, and separately per IP+account so one IP cannot spread
        // a spray across many accounts.
        const ip = ipFromAuthRequest(req);
        const perIp = checkRateLimit(`signin:${ip}`, { limit: 20, windowMs: 15 * 60_000 });
        const perAccount = checkRateLimit(`signin:${ip}:${email}`, { limit: 8, windowMs: 15 * 60_000 });
        if (!perIp.allowed || !perAccount.allowed) {
          throw new Error("Too many sign-in attempts. Please wait a few minutes and try again.");
        }

        const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

        // Always run a compare so timing does not reveal account existence.
        const hash = user?.passwordHash || DUMMY_HASH;
        const valid = await bcrypt.compare(credentials.password, hash);
        if (!user || !user.passwordHash || !valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name || user.email,
          role: user.role as UserRole,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any).id;
        token.role = (user as any).role;
        (token as any).roleCheckedAt = Date.now();
        return token;
      }
      // Periodically re-read the role (and existence) from the database so
      // demotions and deletions take effect without waiting for expiry.
      const last = Number((token as any).roleCheckedAt || 0);
      if (token.id && Date.now() - last > ROLE_REFRESH_MS) {
        const [current] = await db
          .select({ id: users.id, role: users.role })
          .from(users)
          .where(eq(users.id, token.id as string))
          .limit(1);
        if (!current) {
          // Account deleted — invalidate by stripping identity.
          delete (token as any).id;
          delete (token as any).role;
          return token;
        }
        token.role = current.role as UserRole;
        (token as any).roleCheckedAt = Date.now();
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
      }
      return session;
    },
  },
};
