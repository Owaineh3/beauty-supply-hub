// Startup environment validation.
//
// The app previously booted happily with a missing or placeholder session
// secret. Because sessions are JWT-only with no server-side store, that
// secret is the ONLY thing preventing anyone from minting a token with
// {role: "admin"} — so a weak value is a full authentication bypass, not a
// hardening nit. This module fails loudly in production instead.

const PLACEHOLDER_SECRETS = new Set([
  "dev-secret-change-me-1234567890",
  "changeme",
  "change-me",
  "secret",
  "development",
]);

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * True while `next build` is collecting page data. NODE_ENV is "production"
 * during a build, but no request is ever served — so the strict checks must
 * not run then, or a CI build would fail without the runtime secrets present
 * (which is exactly how they should be managed).
 */
function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

/**
 * Returns the auth signing secret, refusing to start in production if it is
 * missing, a known placeholder, or too short to be meaningful.
 */
export function assertAuthSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET || "";

  if (isBuildPhase()) return secret || "build-phase-placeholder";

  if (!isProduction()) {
    // Development: warn, but let the app run so `npm run dev` works before
    // the operator has generated anything.
    if (!secret) {
      console.warn(
        "[env] SESSION_SECRET is not set. Using an ephemeral development secret — sessions will be invalidated on restart. Generate one with: openssl rand -base64 32"
      );
      return "insecure-development-only-secret";
    }
    return secret;
  }

  if (!secret) {
    throw new Error(
      "SESSION_SECRET is required in production. Sessions are JWT-signed with it; without it anyone can forge an admin session. Generate one with: openssl rand -base64 32"
    );
  }
  if (PLACEHOLDER_SECRETS.has(secret.toLowerCase()) || secret.toLowerCase().includes("change-me") || secret.toLowerCase().includes("change_me")) {
    throw new Error(
      "SESSION_SECRET is still set to a placeholder value. Replace it before deploying: openssl rand -base64 32"
    );
  }
  if (secret.length < 32) {
    throw new Error(`SESSION_SECRET is too short (${secret.length} chars). Use at least 32: openssl rand -base64 32`);
  }
  return secret;
}

/**
 * Validates the wider production configuration. Called from instrumentation
 * so a misconfigured deploy fails at boot rather than at the first request.
 */
export function assertProductionConfig(): void {
  if (!isProduction() || isBuildPhase()) return;
  const problems: string[] = [];

  assertAuthSecret();

  // `npm run start` on a developer machine is a legitimate production-mode
  // preview against localhost. Set ALLOW_LOCALHOST_URLS=true for that; it must
  // never be set on a real deployment.
  const allowLocalhost = process.env.ALLOW_LOCALHOST_URLS === "true";

  const publicUrl = process.env.PUBLIC_APP_URL || "";
  if (!publicUrl || (publicUrl.includes("localhost") && !allowLocalhost)) {
    problems.push(
      "PUBLIC_APP_URL is unset or still points at localhost. Every unsubscribe and claim link in outbound email would be unusable (and a broken unsubscribe link is a CAN-SPAM violation). Set ALLOW_LOCALHOST_URLS=true if this is a local production preview."
    );
  }
  if (!process.env.NEXTAUTH_URL || (process.env.NEXTAUTH_URL.includes("localhost") && !allowLocalhost)) {
    problems.push("NEXTAUTH_URL is unset or points at localhost; sign-in callbacks will fail.");
  }
  if (process.env.EMAIL_API_KEY && !process.env.EMAIL_FROM) {
    problems.push("EMAIL_API_KEY is set but EMAIL_FROM is not — mail would send from the Resend sandbox domain.");
  }
  if (problems.length) {
    throw new Error(`Invalid production configuration:\n  - ${problems.join("\n  - ")}`);
  }
}
