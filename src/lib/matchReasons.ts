// Shared, client-safe helpers for the `reasons` JSON stored on each row of
// the `matches` table (computed by src/lib/matching.ts). Kept in their own
// module — separate from matching.ts — because that module pulls in the DB
// client (fs/path/libsql), which can't be bundled into client components
// like BuyerRequestAdminPanel. Both the admin panel and the buyer dashboard
// import parseMatchReasons() from here to render the "why this match?"
// breakdown.

export type MatchReason = {
  factor: string;
  weight: number;
  points: number;
  explanation: string;
};

export function parseMatchReasons(raw: unknown): MatchReason[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
