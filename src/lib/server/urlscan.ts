import "server-only";

const API = "https://urlscan.io/api/v1";
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ScanSummary {
  status: "done";
  submittedUrl: string;
  finalUrl: string;
  finalDomain: string;
  redirects: string[];
  title?: string;
  ip?: string;
  country?: string;
  server?: string;
  malicious: boolean;
  score?: number;
  brands: string[];
  categories: string[];
  hasScreenshot: boolean;
}

function key(): string | null {
  return process.env.URLSCAN_API_KEY || null;
}

export function urlscanConfigured(): boolean {
  return Boolean(key());
}

export async function submitScan(url: string): Promise<{ uuid: string } | { error: string; status: number }> {
  const k = key();
  if (!k) return { error: "Safe preview isn't set up yet (missing URLSCAN_API_KEY).", status: 503 };
  const res = await fetch(`${API}/scan/`, {
    method: "POST",
    headers: { "API-Key": k, "Content-Type": "application/json" },
    // "unlisted": not shown in urlscan's public feed (links can contain personal tokens).
    body: JSON.stringify({ url, visibility: "unlisted", tags: ["phish-checker"] }),
    cache: "no-store",
  });
  if (res.status === 429) return { error: "The preview service is busy (daily limit reached). Try again later.", status: 429 };
  if (!res.ok) {
    let msg = `Preview service error (HTTP ${res.status}).`;
    try {
      const body = (await res.json()) as { message?: string; description?: string };
      if (body.description || body.message) msg = `Preview couldn't start: ${body.description ?? body.message}`;
    } catch {}
    return { error: msg, status: res.status === 400 ? 400 : 502 };
  }
  const data = (await res.json()) as { uuid?: string };
  if (!data.uuid || !UUID_RE.test(data.uuid)) return { error: "Unexpected response from preview service.", status: 502 };
  return { uuid: data.uuid };
}

interface UrlscanResult {
  task?: { url?: string };
  page?: { url?: string; domain?: string; ip?: string; country?: string; server?: string; title?: string };
  verdicts?: { overall?: { malicious?: boolean; score?: number; brands?: string[]; categories?: string[] } };
  data?: { requests?: { request?: { request?: { url?: string }; redirectResponse?: { url?: string } }; requests?: { request?: { url?: string } }[] }[] };
}

export async function getScanResult(uuid: string): Promise<ScanSummary | { status: "pending" } | { status: "error"; error: string }> {
  const k = key();
  if (!k) return { status: "error", error: "Safe preview isn't set up." };
  const res = await fetch(`${API}/result/${uuid}/`, { headers: { "API-Key": k }, cache: "no-store" });
  if (res.status === 404) return { status: "pending" };
  if (res.status === 410) return { status: "error", error: "This scan was removed." };
  if (!res.ok) return { status: "error", error: `Preview service error (HTTP ${res.status}).` };

  const r = (await res.json()) as UrlscanResult;
  const submittedUrl = r.task?.url ?? "";
  const finalUrl = r.page?.url ?? submittedUrl;

  // The first request's chain holds the redirects (A -> B -> C).
  const chain: string[] = [];
  const first = r.data?.requests?.[0];
  for (const step of first?.requests ?? []) {
    if (step.request?.url) chain.push(step.request.url);
  }
  if (!chain.length && submittedUrl) chain.push(submittedUrl);
  if (finalUrl && chain[chain.length - 1] !== finalUrl) chain.push(finalUrl);

  return {
    status: "done",
    submittedUrl,
    finalUrl,
    finalDomain: r.page?.domain ?? "",
    redirects: [...new Set(chain)].slice(0, 10),
    title: r.page?.title,
    ip: r.page?.ip,
    country: r.page?.country,
    server: r.page?.server,
    malicious: Boolean(r.verdicts?.overall?.malicious),
    score: r.verdicts?.overall?.score,
    brands: r.verdicts?.overall?.brands ?? [],
    categories: r.verdicts?.overall?.categories ?? [],
    hasScreenshot: true,
  };
}

/** Fetch the screenshot server-side so the visitor's browser never talks to the suspicious site. */
export async function getScreenshot(uuid: string): Promise<Response> {
  const k = key();
  const res = await fetch(`https://urlscan.io/screenshots/${uuid}.png`, {
    headers: k ? { "API-Key": k } : {},
    cache: "no-store",
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) {
    return new Response("Screenshot not available yet", { status: res.status === 404 ? 404 : 502 });
  }
  return new Response(res.body, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
