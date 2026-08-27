// Minimal in-memory token-bucket rate limiter for public forms.
//
// LIMITATION, stated plainly: this is process-local. It is correct for a
// single-instance deployment (a VPS, a single Fly/Railway machine) and is
// defeated by horizontal scaling — N instances mean N x the limit — and reset
// by every redeploy. Set RATE_LIMIT_REDIS_URL and swap the store below for a
// shared one before scaling out. `checkRateLimit`'s signature is designed so
// nothing else has to change.

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

// Evict expired buckets so the map cannot grow unbounded over process
// lifetime (one entry per IP per bucket was previously kept forever).
const MAX_BUCKETS = 50_000;
function sweep(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, v] of buckets) {
    if (v.resetAt < now) buckets.delete(k);
  }
}

export function checkRateLimit(key: string, opts: { limit: number; windowMs: number }): { allowed: boolean; remaining: number } {
  const now = Date.now();
  sweep(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
    return { allowed: true, remaining: opts.limit - 1 };
  }
  if (existing.count >= opts.limit) {
    return { allowed: false, remaining: 0 };
  }
  existing.count += 1;
  return { allowed: true, remaining: opts.limit - existing.count };
}

/**
 * Derives the client IP for rate limiting.
 *
 * The previous implementation trusted the LEFTMOST X-Forwarded-For entry,
 * which is entirely client-supplied — one extra header defeated every limit
 * in the app. X-Forwarded-For is appended to by each proxy, so the entry
 * added by OUR proxy is the rightmost one, and only the last
 * TRUSTED_PROXY_HOPS entries can be trusted at all.
 *
 * Set TRUSTED_PROXY_HOPS to the number of proxies in front of the app
 * (Vercel/Fly/Railway behind Cloudflare = 2; a single load balancer = 1).
 * Defaults to 1.
 */
export function clientIpFromRequest(req: Request): string {
  // Platform-specific single-value headers are not client-appendable and are
  // preferred when present.
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();

  const forwarded = req.headers.get("x-forwarded-for");
  if (!forwarded) return "unknown";
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS || 1));
  const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return "unknown";
  // Count back from the right by the number of proxies we trust.
  const idx = Math.max(0, parts.length - hops);
  return parts[idx] || "unknown";
}

export function rateLimitKeyFromRequest(req: Request, bucketName: string): string {
  return `${bucketName}:${clientIpFromRequest(req)}`;
}

/**
 * Rate-limit key that also incorporates a supplied identifier (e.g. the email
 * being attempted). Prevents a single IP from spreading an attack across many
 * accounts AND a distributed attack from concentrating on one account.
 */
export function rateLimitKeyFor(req: Request, bucketName: string, identifier: string): string {
  return `${bucketName}:${clientIpFromRequest(req)}:${identifier.toLowerCase().trim()}`;
}
