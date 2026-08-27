// Central URL-safety helpers.
//
// Two distinct problems are solved here and they must not be confused:
//
//  1. `assertSafeFetchTarget` — SSRF defence for URLs the SERVER fetches
//     (the admin research workflow). Blocks non-HTTP schemes, credentials,
//     non-standard ports, and any hostname that resolves into a private,
//     loopback, link-local or otherwise internal range — including cloud
//     metadata (169.254.169.254). DNS is resolved here and the resolved IP
//     is what gets connected to, so a DNS-rebinding race can't slip past.
//
//  2. `safeExternalHref` — XSS defence for URLs the BROWSER renders as an
//     href. React does not sanitise `javascript:` URLs, so any user-supplied
//     link must pass through this before reaching an <a href>.
import { lookup } from "node:dns/promises";
import * as net from "node:net";

const ALLOWED_FETCH_PROTOCOLS = new Set(["http:", "https:"]);
const ALLOWED_HREF_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

// Ports worth allowing for an ordinary public web page. Anything else is far
// more likely to be an internal service than a supplier's website.
const ALLOWED_FETCH_PORTS = new Set(["", "80", "443", "8080", "8443"]);

function ipv4ToInt(ip: string): number {
  const p = ip.split(".").map(Number);
  return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
}

/** True for loopback, private, link-local, CGNAT, broadcast and reserved space. */
export function isPrivateAddress(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const n = ipv4ToInt(ip);
    const inRange = (cidr: string, bits: number) => {
      const base = ipv4ToInt(cidr);
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (base & mask);
    };
    return (
      inRange("0.0.0.0", 8) ||        // "this" network
      inRange("10.0.0.0", 8) ||       // private
      inRange("100.64.0.0", 10) ||    // CGNAT
      inRange("127.0.0.0", 8) ||      // loopback
      inRange("169.254.0.0", 16) ||   // link-local INCLUDING cloud metadata
      inRange("172.16.0.0", 12) ||    // private
      inRange("192.0.0.0", 24) ||     // IETF protocol assignments
      inRange("192.168.0.0", 16) ||   // private
      inRange("198.18.0.0", 15) ||    // benchmarking
      inRange("224.0.0.0", 4) ||      // multicast
      inRange("240.0.0.0", 4)         // reserved / broadcast
    );
  }
  if (version === 6) {
    const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("fe80")) return true;              // link-local
    if (/^f[cd]/.test(lower)) return true;                  // unique local
    // IPv4-mapped addresses. Node's URL parser normalises ::ffff:127.0.0.1
    // to the hex form ::ffff:7f00:1, so both spellings must be unwrapped.
    const dotted = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (dotted) return isPrivateAddress(dotted[1]);
    const hex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const n = (parseInt(hex[1], 16) << 16) + parseInt(hex[2], 16);
      const v4 = [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
      return isPrivateAddress(v4);
    }
    return false;
  }
  return true; // not an IP literal we understand — refuse
}

export type SafeTarget = { url: URL; address: string; family: number };

/**
 * Validates a URL as a server-fetch target and resolves it to a concrete IP.
 * Throws on anything unsafe. Callers MUST connect to the returned `address`
 * (not re-resolve the hostname) for the check to be meaningful.
 */
export async function assertSafeFetchTarget(raw: string): Promise<SafeTarget> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Not a valid absolute URL");
  }
  if (!ALLOWED_FETCH_PROTOCOLS.has(url.protocol)) {
    throw new Error(`Blocked scheme "${url.protocol}" — only http and https are allowed`);
  }
  if (url.username || url.password) {
    throw new Error("URLs containing credentials are not allowed");
  }
  if (!ALLOWED_FETCH_PORTS.has(url.port)) {
    throw new Error(`Blocked port "${url.port}"`);
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");

  // Literal IP in the URL — check it directly, no DNS involved.
  if (net.isIP(hostname)) {
    if (isPrivateAddress(hostname)) {
      throw new Error(`Blocked internal address ${hostname}`);
    }
    return { url, address: hostname, family: net.isIP(hostname) };
  }

  if (!hostname.includes(".") || hostname.endsWith(".localhost")) {
    throw new Error(`Blocked non-public hostname "${hostname}"`);
  }

  let resolved: { address: string; family: number }[];
  try {
    resolved = await lookup(hostname, { all: true });
  } catch {
    throw new Error(`Could not resolve host "${hostname}"`);
  }
  if (!resolved.length) throw new Error(`Could not resolve host "${hostname}"`);

  // Every resolved address must be public — a host that returns one public
  // and one private A record is a rebinding attempt, not a supplier site.
  for (const r of resolved) {
    if (isPrivateAddress(r.address)) {
      throw new Error(`Host "${hostname}" resolves to internal address ${r.address}`);
    }
  }
  return { url, address: resolved[0].address, family: resolved[0].family };
}

/**
 * Returns a URL safe to place in an href, or null if it must not be rendered
 * as a link. Relative URLs are passed through unchanged.
 */
export function safeExternalHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  // Relative links are same-origin by definition.
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (!ALLOWED_HREF_PROTOCOLS.has(url.protocol)) return null;
  return url.toString();
}

/** Zod-friendly predicate for http(s) URLs supplied by users. */
export function isHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
