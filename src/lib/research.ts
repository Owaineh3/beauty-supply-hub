// On-demand supplier research workflow.
//
// This is intentionally NOT a crawler: it fetches exactly one admin-supplied
// URL at a time, checks that URL's robots.txt for a disallow rule first,
// strips the page down to visible text, and (if AI_API_KEY is configured)
// asks an LLM to pull out structured fields — never inventing anything not
// present in the text. If AI_API_KEY is not configured, the raw page text
// is still saved so an admin can fill the structured fields in by hand.
// Either way, nothing is published automatically: every result lands in
// research_queue_items with status "researched"/"needs_review" and an admin
// must approve it (see /admin/research) before it becomes a real supplier.

import { assertSafeFetchTarget } from "@/lib/safeUrl";

export type ExtractedSupplierDraft = {
  businessName?: string;
  country?: string;
  city?: string;
  supplierType?: string;
  categories?: string[];
  brands?: string[];
  productNames?: string[];
  privateLabelAvailable?: string; // "yes" | "no" | "not_provided" — kept as string to preserve uncertainty
  whiteLabelAvailable?: string;
  customFormulationAvailable?: string;
  minOrderQuantity?: string;
  sampleAvailable?: string;
  packagingOptions?: string;
  manufacturingCapabilities?: string;
  certificationsClaimed?: string; // preserved verbatim, framed as a supplier claim
  leadTimeEstimate?: string;
  shippingRegions?: string[];
  website?: string;
  catalogueUrl?: string;
  businessEmail?: string;
  businessPhone?: string;
  socialLinks?: string[];
};

export type ResearchResult = {
  ok: boolean;
  error?: string;
  rawExcerpt?: string;
  extracted?: ExtractedSupplierDraft;
  confidenceScores?: Record<string, number>;
  usedAi: boolean;
};

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB is far more than any supplier landing page
const MAX_REDIRECTS = 3;

const USER_AGENT = "BeautySupplyHubResearchBot/0.1 (+admin-initiated, single-page fetch, contact via site)";

async function isAllowedByRobots(targetUrl: string): Promise<{ allowed: boolean; reason?: string }> {
  try {
    const u = new URL(targetUrl);
    const robotsUrl = `${u.protocol}//${u.host}/robots.txt`;
    // Validate before fetching: robots.txt is an attacker-directed request too.
    await assertSafeFetchTarget(robotsUrl);
    const res = await safeFetch(robotsUrl, 8000);
    if (!res.ok) return { allowed: true }; // no robots.txt or unreachable -> proceed conservatively
    const text = await res.text();
    const lines = text.split("\n").map((l) => l.trim());
    let applies = false;
    let disallowedPaths: string[] = [];
    for (const line of lines) {
      if (/^user-agent:\s*\*/i.test(line)) applies = true;
      else if (/^user-agent:/i.test(line)) applies = false;
      if (applies && /^disallow:/i.test(line)) {
        const path = line.split(":").slice(1).join(":").trim();
        if (path) disallowedPaths.push(path);
      }
    }
    const blocked = disallowedPaths.some((p) => u.pathname.startsWith(p));
    return blocked ? { allowed: false, reason: `robots.txt disallows ${u.pathname}` } : { allowed: true };
  } catch {
    return { allowed: true };
  }
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function extractEmails(text: string): string[] {
  return Array.from(new Set(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [])).slice(0, 3);
}

function extractSocialLinks(html: string): string[] {
  const links = html.match(/https?:\/\/(www\.)?(instagram|facebook|linkedin|tiktok|wa\.me|whatsapp)\.[^\s"'<>]+/gi) || [];
  return Array.from(new Set(links)).slice(0, 6);
}

/**
 * SSRF-hardened fetch. Every hop (including redirects) is re-validated
 * against assertSafeFetchTarget, redirects are followed manually rather than
 * by undici, and the response body is size-capped while streaming so a huge
 * or endless response cannot exhaust memory.
 */
async function safeFetch(targetUrl: string, timeoutMs: number): Promise<Response> {
  let current = targetUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // Throws if the target is non-public, a blocked scheme/port, or resolves internally.
    await assertSafeFetchTarget(current);
    const res = await fetch(current, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "manual", // critical: undici must not follow a redirect past our check
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return res;
      current = new URL(location, current).toString();
      continue;
    }
    return res;
  }
  throw new Error(`Too many redirects (>${MAX_REDIRECTS})`);
}

/** Reads a response body up to a hard byte cap, aborting past it. */
async function readCapped(res: Response): Promise<string> {
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared > MAX_RESPONSE_BYTES) {
    throw new Error(`Response too large (${declared} bytes)`);
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error(`Response exceeded ${MAX_RESPONSE_BYTES} bytes`);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function fetchPublicPage(targetUrl: string): Promise<{ ok: boolean; error?: string; html?: string; text?: string }> {
  // Validate up front so an obviously bad target fails before any network call.
  try {
    await assertSafeFetchTarget(targetUrl);
  } catch (err: any) {
    return { ok: false, error: err?.message || "Blocked URL" };
  }
  const robots = await isAllowedByRobots(targetUrl);
  if (!robots.allowed) {
    return { ok: false, error: `Blocked by robots.txt: ${robots.reason}` };
  }
  try {
    const res = await safeFetch(targetUrl, 15000);
    if (!res.ok) return { ok: false, error: `Fetch failed with HTTP ${res.status}` };
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text")) {
      return { ok: false, error: `Unsupported content type: ${contentType}` };
    }
    const html = await readCapped(res);
    return { ok: true, html, text: htmlToText(html) };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Unknown fetch error" };
  }
}

// Uses Anthropic's Messages API directly (no SDK dependency, keeps the
// footprint small) when AI_API_KEY is set. Falls back to a manual-entry
// draft (raw text only) when it's not.
export async function extractSupplierProfile(opts: { url: string; text: string; html: string }): Promise<ResearchResult> {
  const excerpt = opts.text.slice(0, 6000);
  const apiKey = process.env.AI_API_KEY;

  const fallback: ResearchResult = {
    ok: true,
    usedAi: false,
    rawExcerpt: excerpt,
    extracted: {
      website: opts.url,
      businessEmail: extractEmails(opts.text)[0],
      socialLinks: extractSocialLinks(opts.html),
    },
  };

  if (!apiKey) return fallback;

  try {
    const prompt = `You are extracting structured business information from a beauty-industry supplier's public web page for a sourcing directory. Only use information explicitly present in the text below. Do NOT infer, guess, or invent anything. If a field is not present, omit it or set it to "not_provided". For any certification, compliance, safety, or "we guarantee/certified" style claims, copy the supplier's exact wording into certificationsClaimed and do not treat it as verified.

Return ONLY a JSON object with these optional keys: businessName, country, city, supplierType (one of manufacturer, distributor, importer, wholesaler, private_label_manufacturer, white_label_manufacturer, contract_manufacturer), categories (array of strings), brands (array of strings), productNames (array of strings), privateLabelAvailable ("yes"|"no"|"not_provided"), whiteLabelAvailable, customFormulationAvailable, minOrderQuantity (string, e.g. "100 units"), sampleAvailable, packagingOptions, manufacturingCapabilities, certificationsClaimed, leadTimeEstimate, shippingRegions (array of strings), website, catalogueUrl, businessEmail, businessPhone, socialLinks (array of strings).

Page URL: ${opts.url}

Page text:
"""
${excerpt}
"""`;

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-latest",
        max_tokens: 1500,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      return { ...fallback, error: `AI extraction failed (HTTP ${res.status}); saved raw text for manual entry.` };
    }

    const data = await res.json();
    const textBlock = data?.content?.find((c: any) => c.type === "text")?.text || "";
    const jsonMatch = textBlock.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { ...fallback, error: "AI response did not contain parseable JSON; saved raw text for manual entry." };
    }
    const extracted = JSON.parse(jsonMatch[0]) as ExtractedSupplierDraft;

    // Confidence: simple heuristic — a field is high-confidence if its value
    // (or a close variant) actually appears in the source excerpt.
    const confidenceScores: Record<string, number> = {};
    for (const [key, value] of Object.entries(extracted)) {
      if (value == null) continue;
      const asText = Array.isArray(value) ? value.join(" ") : String(value);
      const present = asText
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .some((w) => excerpt.toLowerCase().includes(w.toLowerCase()));
      confidenceScores[key] = present ? 0.8 : 0.4;
    }

    return {
      ok: true,
      usedAi: true,
      rawExcerpt: excerpt,
      extracted: { ...extracted, website: extracted.website || opts.url },
      confidenceScores,
    };
  } catch (err: any) {
    return { ...fallback, error: `AI extraction error: ${err?.message || "unknown"}; saved raw text for manual entry.` };
  }
}
