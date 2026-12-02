import "server-only";
import { defang, isIpAddress, registrableDomain, safeUrl, URL_SHORTENERS, isAnyOfficialDomain } from "@/lib/analyzer/domains";
import type { EmailLink, Finding } from "@/lib/analyzer/types";
import type { ServiceStatus } from "@/lib/apiTypes";
import { cacheGet, cacheSet, sha256 } from "./store";

const TIMEOUT_MS = 5000;


async function fetchWithTimeout(input: string, init: RequestInit = {}, ms = TIMEOUT_MS) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(input, { ...init, signal: ctrl.signal, cache: "no-store" });
  } finally {
    clearTimeout(t);
  }
}

// ---------------- Google Safe Browsing (Lookup API v4) ----------------

async function checkSafeBrowsing(urls: string[]): Promise<{ status: ServiceStatus; hits: Map<string, string> }> {
  const key = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  const hits = new Map<string, string>();
  if (!key) return { status: { name: "Google Safe Browsing", status: "not-configured" }, hits };
  if (!urls.length) return { status: { name: "Google Safe Browsing", status: "skipped", detail: "no links" }, hits };

  // Cached verdicts first.
  const todo: string[] = [];
  for (const u of urls) {
    const cached = await cacheGet<string>(`gsb:${await sha256(u)}`);
    if (cached === null) todo.push(u);
    else if (cached) hits.set(u, cached);
  }

  if (todo.length) {
    try {
      const res = await fetchWithTimeout(
        `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client: { clientId: "phish-checker", clientVersion: "1.0" },
            threatInfo: {
              threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
              platformTypes: ["ANY_PLATFORM"],
              threatEntryTypes: ["URL"],
              threatEntries: todo.map((url) => ({ url })),
            },
          }),
        },
      );
      if (res.status === 429) return { status: { name: "Google Safe Browsing", status: "rate-limited" }, hits };
      if (!res.ok) return { status: { name: "Google Safe Browsing", status: "error", detail: `HTTP ${res.status}` }, hits };
      const data = (await res.json()) as { matches?: { threatType: string; threat: { url: string } }[] };
      const found = new Map<string, string>();
      for (const m of data.matches ?? []) found.set(m.threat.url, m.threatType);
      for (const u of todo) {
        const verdict = found.get(u) ?? "";
        if (verdict) hits.set(u, verdict);
        await cacheSet(`gsb:${await sha256(u)}`, verdict, verdict ? 24 * 3600 : 3600);
      }
    } catch {
      return { status: { name: "Google Safe Browsing", status: "error", detail: "timeout or network error" }, hits };
    }
  }
  return { status: { name: "Google Safe Browsing", status: "ok" }, hits };
}

// ---------------- VirusTotal (URL lookup only, never submits) ----------------

interface VtStats { malicious: number; suspicious: number; harmless: number; undetected: number }

async function checkVirusTotal(urls: string[]): Promise<{ status: ServiceStatus; results: Map<string, VtStats> }> {
  const key = process.env.VIRUSTOTAL_API_KEY;
  const results = new Map<string, VtStats>();
  if (!key) return { status: { name: "VirusTotal", status: "not-configured" }, results };
  if (!urls.length) return { status: { name: "VirusTotal", status: "skipped", detail: "no links" }, results };

  let limited = false;
  let errored = false;
  // Free API allows 4 lookups/minute, so only check the top 3 links.
  for (const u of urls.slice(0, 3)) {
    const cacheKey = `vt:${await sha256(u)}`;
    const cached = await cacheGet<VtStats | "unknown">(cacheKey);
    if (cached) {
      if (cached !== "unknown") results.set(u, cached);
      continue;
    }
    if (limited) continue;
    try {
      const id = Buffer.from(u).toString("base64url");
      const res = await fetchWithTimeout(`https://www.virustotal.com/api/v3/urls/${id}`, {
        headers: { "x-apikey": key, accept: "application/json" },
      });
      if (res.status === 404) {
        await cacheSet(cacheKey, "unknown", 3600);
        continue;
      }
      if (res.status === 429) {
        limited = true;
        continue;
      }
      if (!res.ok) {
        errored = true;
        continue;
      }
      const data = (await res.json()) as { data?: { attributes?: { last_analysis_stats?: VtStats } } };
      const stats = data.data?.attributes?.last_analysis_stats;
      if (stats) {
        results.set(u, stats);
        await cacheSet(cacheKey, stats, 6 * 3600);
      }
    } catch {
      errored = true;
    }
  }
  const status: ServiceStatus = limited
    ? { name: "VirusTotal", status: "rate-limited", detail: "free API limit reached, try again in a minute" }
    : errored
      ? { name: "VirusTotal", status: "error" }
      : { name: "VirusTotal", status: "ok" };
  return { status, results };
}

// ---------------- Domain age (RDAP, free, no key) ----------------

/** IANA's official list of which RDAP server answers for each top-level domain (.com, .org, …). */
let rdapBootstrap: Promise<Map<string, string>> | null = null;

function loadRdapBootstrap(): Promise<Map<string, string>> {
  rdapBootstrap ??= (async () => {
    const map = new Map<string, string>();
    try {
      const res = await fetchWithTimeout("https://data.iana.org/rdap/dns.json", { headers: { accept: "application/json" } }, 4000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { services?: [string[], string[]][] };
      for (const [tlds, urls] of data.services ?? []) {
        const base = urls.find((u) => u.startsWith("https://")) ?? urls[0];
        if (!base) continue;
        for (const tld of tlds) map.set(tld.toLowerCase(), base.endsWith("/") ? base : base + "/");
      }
    } catch (err) {
      console.error(`RDAP bootstrap failed: ${err instanceof Error ? err.message : "unknown"}`);
      rdapBootstrap = null; // try again on the next request
    }
    return map;
  })();
  return rdapBootstrap;
}

async function rdapLookup(url: string): Promise<Response> {
  return fetchWithTimeout(url, { headers: { accept: "application/rdap+json, application/json" }, redirect: "follow" }, 5000);
}

/**
 * Age of a domain in days. "unregistered" = the registry answered that it doesn't exist
 * (common for made-up scam domains), null = the lookup itself failed or had no date.
 */
type DomainAge = number | "unregistered" | null;

async function domainAgeDays(domain: string): Promise<DomainAge> {
  const cacheKey = `rdap2:${domain}`;
  const cached = await cacheGet<number | "unknown" | "unregistered">(cacheKey);
  if (cached !== null) return cached === "unknown" ? null : cached;
  try {
    // Ask the registry for this ending directly; fall back to the rdap.org relay.
    const tld = domain.split(".").pop()?.toLowerCase() ?? "";
    const base = (await loadRdapBootstrap()).get(tld);
    const path = `domain/${encodeURIComponent(domain)}`;
    let res = base ? await rdapLookup(base + path).catch(() => null) : null;
    if (!res || (!res.ok && res.status !== 404)) res = await rdapLookup(`https://rdap.org/${path}`);
    if (res.status === 404) {
      await cacheSet(cacheKey, "unregistered", 6 * 3600);
      return "unregistered";
    }
    if (!res.ok) {
      console.error(`RDAP lookup failed: HTTP ${res.status}`); // status only, never the domain
      await cacheSet(cacheKey, "unknown", 600);
      return null;
    }
    const data = (await res.json()) as { events?: { eventAction: string; eventDate: string }[] };
    const reg = data.events?.find((e) => e.eventAction === "registration")?.eventDate;
    if (!reg) {
      await cacheSet(cacheKey, "unknown", 6 * 3600);
      return null;
    }
    const days = Math.floor((Date.now() - new Date(reg).getTime()) / 86_400_000);
    await cacheSet(cacheKey, days, 24 * 3600);
    return days;
  } catch {
    console.error("RDAP lookup failed: network error or timeout");
    return null;
  }
}

// ---------------- Orchestrator ----------------

/** Pick the links worth checking: unique, http(s), most suspicious-looking first. */
export function pickLinks(links: EmailLink[], max = 10): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of links) {
    const u = safeUrl(l.href);
    if (!u) continue;
    const href = u.toString();
    if (seen.has(href)) continue;
    seen.add(href);
    out.push(href);
  }
  const rank = (href: string) => {
    const host = new URL(href).hostname;
    return isAnyOfficialDomain(registrableDomain(host)) ? 1 : 0;
  };
  return out.sort((a, b) => rank(a) - rank(b)).slice(0, max);
}

export async function checkReputation(
  links: EmailLink[],
  senderDomain?: string | null,
): Promise<{ findings: Finding[]; services: ServiceStatus[] }> {
  const urls = pickLinks(links);
  const domains = [
    ...new Set(
      [
        ...(senderDomain ? [registrableDomain(senderDomain)] : []),
        ...urls.map((u) => registrableDomain(new URL(u).hostname)),
      ].filter((d) => !isIpAddress(d) && !URL_SHORTENERS.has(d) && !isAnyOfficialDomain(d)),
    ),
  ].slice(0, 5);

  const [gsb, vt, ages] = await Promise.all([
    checkSafeBrowsing(urls),
    checkVirusTotal(urls),
    Promise.all(domains.map(async (d) => [d, await domainAgeDays(d)] as const)),
  ]);

  const findings: Finding[] = [];

  for (const [url, threat] of gsb.hits) {
    findings.push({
      id: "gsb-hit",
      category: "reputation",
      severity: "critical",
      title: "Known dangerous link (Google Safe Browsing)",
      explanation: `Google has already flagged this link as ${threat === "SOCIAL_ENGINEERING" ? "a phishing site" : "dangerous (" + threat.toLowerCase().replace(/_/g, " ") + ")"}. Do not open it.`,
      points: 50,
      evidence: defang(url),
    });
  }

  for (const [url, s] of vt.results) {
    if (s.malicious + s.suspicious === 0) continue;
    const high = s.malicious >= 2;
    findings.push({
      id: "vt-hit",
      category: "reputation",
      severity: high ? "critical" : "high",
      title: `Flagged by ${s.malicious + s.suspicious} security vendors (VirusTotal)`,
      explanation: `${s.malicious} antivirus and security companies on VirusTotal mark this link as malicious${s.suspicious ? ` and ${s.suspicious} as suspicious` : ""}.`,
      points: high ? 45 : 20,
      evidence: defang(url),
    });
  }

  let ageStatus: ServiceStatus = { name: "Domain age (RDAP)", status: domains.length ? "ok" : "skipped" };
  if (domains.length && ages.every(([, a]) => a === null)) ageStatus = { name: "Domain age (RDAP)", status: "error", detail: "registry lookup unavailable" };
  for (const [domain, days] of ages) {
    if (days === null || days === "unregistered") continue;
    if (days < 30) {
      findings.push({
        id: "new-domain",
        category: "reputation",
        severity: days < 7 ? "critical" : "high",
        title: `Website created ${days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}`,
        explanation: `${domain} was registered very recently. Scam sites are usually brand new because they get blocked quickly. Real companies' websites are typically years old.`,
        points: days < 7 ? 35 : 25,
        evidence: defang(domain),
      });
    } else if (days < 180) {
      findings.push({
        id: "young-domain",
        category: "reputation",
        severity: "low",
        title: `Website is only ${Math.round(days / 30)} months old`,
        explanation: `${domain} was registered in the last six months. Not proof of anything, but worth noting.`,
        points: 6,
        evidence: defang(domain),
      });
    }
  }

  return { findings, services: [gsb.status, vt.status, ageStatus] };
}
