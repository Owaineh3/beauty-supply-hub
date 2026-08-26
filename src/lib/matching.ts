// Explainable supplier-matching engine.
//
// Every match stores the exact reasons + point breakdown that produced its
// score (see `reasons` JSON on the `matches` table), so an admin can always
// answer "why was this supplier suggested?" without re-running the engine.
//
// Weights are configurable at runtime via the `settings` table
// (key = "matching_weights") and fall back to DEFAULT_MATCHING_WEIGHTS.
// This function is deliberately rule-based (no ML) for the MVP; the shape
// of MatchReason below is designed so a future AI-assisted natural-language
// matcher can plug in additional reasons without changing the storage
// format or the admin UI that renders them.

import { db } from "@/db/client";
import { settings, suppliers, supplierCategories, supplierShippingRegions, countries, regions } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { DEFAULT_MATCHING_WEIGHTS, PUBLIC_SUPPLIER_STATUSES, VERIFIED_SUPPLIER_STATUSES } from "@/lib/constants";
import type { MatchReason } from "@/lib/matchReasons";

export type { MatchReason };

export type MatchResult = {
  supplierId: string;
  score: number;
  reasons: MatchReason[];
};

export type MatchingWeights = typeof DEFAULT_MATCHING_WEIGHTS;

export async function getMatchingWeights(): Promise<MatchingWeights> {
  const [row] = await db.select().from(settings).where(eq(settings.key, "matching_weights")).limit(1);
  if (!row) return DEFAULT_MATCHING_WEIGHTS;
  try {
    return { ...DEFAULT_MATCHING_WEIGHTS, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_MATCHING_WEIGHTS;
  }
}

export async function setMatchingWeights(weights: Partial<MatchingWeights>) {
  const current = await getMatchingWeights();
  const merged = { ...current, ...weights };
  await db
    .insert(settings)
    .values({ key: "matching_weights", value: JSON.stringify(merged) })
    .onConflictDoUpdate({ target: settings.key, set: { value: JSON.stringify(merged), updatedAt: new Date() } });
  return merged;
}

function keywordOverlap(a: string | null | undefined, b: string | null | undefined): { ratio: number; matched: string[] } {
  const toSet = (s: string | null | undefined) =>
    new Set(
      (s || "")
        .toLowerCase()
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .filter(Boolean)
    );
  const setA = toSet(a);
  const setB = toSet(b);
  if (setA.size === 0 || setB.size === 0) return { ratio: 0, matched: [] };
  const matched = [...setA].filter((x) => setB.has(x) || [...setB].some((y) => y.includes(x) || x.includes(y)));
  return { ratio: matched.length / setA.size, matched };
}

export async function matchSuppliersForRequest(opts: {
  categoryId?: string | null;
  countryId?: string | null;
  deliveryRegionText?: string | null;
  specificProducts?: string | null;
  preferredBrands?: string | null;
  limit?: number;
}): Promise<MatchResult[]> {
  const weights = await getMatchingWeights();
  const limit = opts.limit ?? 10;

  const candidates = await db
    .select()
    .from(suppliers)
    .where(inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES));

  if (candidates.length === 0) return [];

  const candidateIds = candidates.map((c) => c.id);
  const catLinks = await db
    .select()
    .from(supplierCategories)
    .where(inArray(supplierCategories.supplierId, candidateIds));
  const catBySupplier = new Map<string, Set<string>>();
  for (const link of catLinks) {
    if (!catBySupplier.has(link.supplierId)) catBySupplier.set(link.supplierId, new Set());
    catBySupplier.get(link.supplierId)!.add(link.categoryId);
  }

  const shipLinks = await db
    .select({ supplierId: supplierShippingRegions.supplierId, regionName: regions.name })
    .from(supplierShippingRegions)
    .innerJoin(regions, eq(supplierShippingRegions.regionId, regions.id))
    .where(inArray(supplierShippingRegions.supplierId, candidateIds));
  const shipBySupplier = new Map<string, Set<string>>();
  for (const link of shipLinks) {
    if (!shipBySupplier.has(link.supplierId)) shipBySupplier.set(link.supplierId, new Set());
    shipBySupplier.get(link.supplierId)!.add(link.regionName.toLowerCase());
  }

  const results: MatchResult[] = [];

  for (const s of candidates) {
    const reasons: MatchReason[] = [];
    let score = 0;

    // 1. Category match
    if (opts.categoryId) {
      const has = catBySupplier.get(s.id)?.has(opts.categoryId) ?? false;
      const points = has ? weights.categoryMatch : 0;
      score += points;
      reasons.push({
        factor: "Category match",
        weight: weights.categoryMatch,
        points,
        explanation: has ? "Supplier lists this exact product category." : "Supplier does not list the requested category.",
      });
    }

    // 2. Keyword match (specific products / brands vs. supplier keywords + brand-adjacent text)
    const keywordText = [opts.specificProducts, opts.preferredBrands].filter(Boolean).join(", ");
    if (keywordText) {
      const { ratio, matched } = keywordOverlap(keywordText, s.productKeywords);
      const points = Math.round(ratio * weights.keywordMatch);
      score += points;
      reasons.push({
        factor: "Keyword match",
        weight: weights.keywordMatch,
        points,
        explanation:
          matched.length > 0
            ? `Matched keywords: ${matched.join(", ")}.`
            : "No overlapping keywords found between the request and this supplier's listed products.",
      });
    }

    // 3. Country / shipping match
    let countryPoints = 0;
    let countryExplanation: string;
    const regionSet = shipBySupplier.get(s.id) || new Set();
    const wanted = opts.deliveryRegionText?.toLowerCase();
    const shipsToWantedRegion = wanted ? [...regionSet].some((r) => wanted.includes(r) || r.includes(wanted)) : false;
    if (opts.countryId && s.countryId === opts.countryId) {
      countryPoints = weights.countryShippingMatch;
      countryExplanation = "Supplier is based in the buyer's requested country.";
    } else if (shipsToWantedRegion) {
      countryPoints = weights.countryShippingMatch;
      countryExplanation = "Supplier ships to the buyer's requested delivery region.";
    } else if (opts.countryId || opts.deliveryRegionText) {
      // A country and/or delivery region WAS given — this supplier just
      // doesn't match it. Distinct from the "nothing specified" case below,
      // which previously got shown here too (see PR discussion).
      countryExplanation =
        opts.deliveryRegionText && regionSet.size > 0
          ? "Supplier's listed shipping regions do not match the requested delivery region."
          : "Supplier is not based in the buyer's requested country and does not list a matching shipping region.";
    } else {
      countryExplanation = "No country or shipping region specified on the request.";
    }
    score += countryPoints;
    reasons.push({ factor: "Country / shipping match", weight: weights.countryShippingMatch, points: countryPoints, explanation: countryExplanation });

    // 4. Verification status
    const isVerified = VERIFIED_SUPPLIER_STATUSES.includes(s.status as any);
    const verificationPoints = isVerified ? weights.verificationStatus : Math.round(weights.verificationStatus * 0.3);
    score += verificationPoints;
    reasons.push({
      factor: "Verification status",
      weight: weights.verificationStatus,
      points: verificationPoints,
      explanation: isVerified ? `Supplier status: ${s.status.replace(/_/g, " ")}.` : `Supplier is not yet verified (status: ${s.status.replace(/_/g, " ")}).`,
    });

    // 5. Response rate
    const responseRate = s.responseRate ?? 0.5; // neutral prior when unknown
    const responsePoints = Math.round(responseRate * weights.responseRate);
    score += responsePoints;
    reasons.push({
      factor: "Response rate",
      weight: weights.responseRate,
      points: responsePoints,
      explanation: s.responseRate != null ? `Historical response rate: ${Math.round(responseRate * 100)}%.` : "No response history yet — using a neutral estimate.",
    });

    // 6. Profile completeness
    const completenessPoints = Math.round((s.profileCompleteness / 100) * weights.profileCompleteness);
    score += completenessPoints;
    reasons.push({
      factor: "Profile completeness",
      weight: weights.profileCompleteness,
      points: completenessPoints,
      explanation: `Profile is ${s.profileCompleteness}% complete.`,
    });

    // 7. Featured status
    const featuredPoints = s.isFeatured ? weights.featuredStatus : 0;
    score += featuredPoints;
    reasons.push({
      factor: "Featured status",
      weight: weights.featuredStatus,
      points: featuredPoints,
      explanation: s.isFeatured ? "Supplier has an active featured placement." : "Supplier is not currently featured.",
    });

    results.push({ supplierId: s.id, score: Math.round(score * 100) / 100, reasons });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
