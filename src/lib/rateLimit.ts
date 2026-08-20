// Minimal in-memory token-bucket rate limiter for public forms (sourcing
// requests, supplier submissions, claims, contact form, newsletter signup).
//
// This is process-local, which is the right tradeoff for a single-instance
// MVP deployment and costs nothing to run. If the app is later deployed
// across multiple serverless instances, swap the Map below for a shared
// store (Upstash Redis has a free tier) behind the same `checkRateLimit`
// signature — nothing else needs to change.

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function checkRateLimit(key: string, opts: { limit: number; windowMs: number }): { allowed: boolean; remaining: number } {
  const now = Date.now();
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

export function rateLimitKeyFromRequest(req: Request, bucketName: string): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "unknown";
  return `${bucketName}:${ip}`;
}
