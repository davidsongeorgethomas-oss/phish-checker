import { domainToUnicode } from "node:url";

/** Second-level suffixes where the registrable domain has three labels (e.g. bbc.co.uk). */
const MULTI_PART_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk",
  "com.au", "net.au", "org.au", "edu.au", "gov.au",
  "co.in", "net.in", "org.in", "gov.in", "ac.in",
  "co.nz", "co.za", "co.jp", "ne.jp", "or.jp",
  "com.br", "com.mx", "com.ar", "com.sg", "com.my", "com.ph",
  "com.tr", "com.cn", "com.hk", "com.tw", "co.kr", "co.id",
  "com.ng", "com.pk", "com.sa", "com.eg",
]);

/** Brands that phishers commonly impersonate, with their real domains. */
export const BRANDS: Record<string, string[]> = {
  microsoft: ["microsoft.com", "live.com", "outlook.com", "office.com", "microsoftonline.com", "office365.com", "sharepoint.com", "onmicrosoft.com", "azure.com", "msn.com", "hotmail.com", "skype.com", "xbox.com"],
  outlook: ["outlook.com", "live.com", "microsoft.com", "office.com"],
  onedrive: ["onedrive.com", "live.com", "microsoft.com", "sharepoint.com"],
  sharepoint: ["sharepoint.com", "microsoft.com"],
  google: ["google.com", "gmail.com", "youtube.com", "googlemail.com", "goo.gl", "g.co", "googleapis.com", "googleusercontent.com", "gstatic.com", "googleadservices.com", "googlesyndication.com", "google.co.uk", "google.co.in"],
  gmail: ["gmail.com", "google.com", "googlemail.com"],
  apple: ["apple.com", "icloud.com", "me.com", "apple.news"],
  icloud: ["icloud.com", "apple.com"],
  paypal: ["paypal.com", "paypal.me", "paypal-communication.com"],
  amazon: ["amazon.com", "amazon.co.uk", "amazon.in", "amazon.de", "amazon.ca", "amazon.com.au", "amazonaws.com", "aws.amazon.com", "amazon.fr", "amazon.es", "amazon.it", "amazon.co.jp", "amazonses.com", "a2z.com"],
  netflix: ["netflix.com"],
  facebook: ["facebook.com", "fb.com", "meta.com", "facebookmail.com"],
  instagram: ["instagram.com", "facebookmail.com", "meta.com"],
  whatsapp: ["whatsapp.com", "whatsapp.net", "meta.com"],
  linkedin: ["linkedin.com", "lnkd.in"],
  dropbox: ["dropbox.com", "dropboxmail.com"],
  docusign: ["docusign.com", "docusign.net"],
  adobe: ["adobe.com", "adobesign.com"],
  dhl: ["dhl.com", "dhl.de", "dhl.co.uk"],
  fedex: ["fedex.com"],
  ups: ["ups.com"],
  usps: ["usps.com"],
  chase: ["chase.com", "jpmorgan.com"],
  wellsfargo: ["wellsfargo.com"],
  bankofamerica: ["bankofamerica.com", "bofa.com"],
  citibank: ["citi.com", "citibank.com"],
  hsbc: ["hsbc.com", "hsbc.co.uk"],
  coinbase: ["coinbase.com"],
  binance: ["binance.com"],
  steam: ["steampowered.com", "steamcommunity.com"],
  zoom: ["zoom.us", "zoom.com"],
  twitter: ["twitter.com", "x.com"],
  irs: ["irs.gov"],
};

export const URL_SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
  "rebrand.ly", "cutt.ly", "shorturl.at", "rb.gy", "t.ly", "tiny.cc",
  "bl.ink", "short.io", "s.id", "v.gd", "qrco.de", "lnkd.in", "tr.im",
  "shorte.st", "adf.ly", "bitly.com", "x.co", "urlz.fr", "clck.ru",
]);

/** TLDs heavily abused for phishing (cheap or free, or confusable with file names). */
export const RISKY_TLDS = new Set([
  "zip", "mov", "top", "xyz", "click", "link", "work", "gq", "tk", "ml", "cf",
  "ga", "buzz", "rest", "fit", "cam", "support", "country", "kim", "loan",
  "icu", "cyou", "sbs", "lol", "monster", "quest",
]);

export function safeUrl(href: string): URL | null {
  try {
    const u = new URL(href.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u;
  } catch {
    return null;
  }
}

export function hostnameOf(href: string): string | null {
  const u = safeUrl(href);
  return u ? u.hostname.toLowerCase().replace(/\.$/, "") : null;
}

export function isIpAddress(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[");
}

/** Best-effort registrable domain ("login.paypal.com" -> "paypal.com"). */
export function registrableDomain(host: string): string {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (isIpAddress(h)) return h;
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  const lastTwo = parts.slice(-2).join(".");
  if (MULTI_PART_SUFFIXES.has(lastTwo)) return parts.slice(-3).join(".");
  return lastTwo;
}

export function domainOfEmail(address?: string): string | null {
  if (!address) return null;
  const at = address.lastIndexOf("@");
  if (at < 0) return null;
  return address.slice(at + 1).toLowerCase().replace(/[>\s]/g, "");
}

export function toUnicodeHost(host: string): string {
  try {
    return domainToUnicode(host) || host;
  } catch {
    return host;
  }
}

/** Map of characters that look like Latin letters (Cyrillic, Greek, digits). */
const CONFUSABLES: Record<string, string> = {
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x",
  "і": "i", "ј": "j", "ѕ": "s", "һ": "h", "ԁ": "d", "ɡ": "g", "ⅼ": "l",
  "ο": "o", "α": "a", "ν": "v", "τ": "t", "ρ": "p", "ι": "i", "κ": "k",
  "0": "o", "1": "l", "3": "e", "5": "s", "7": "t", "@": "a", "$": "s",
};

/** Reduce a label to a "skeleton" so micros0ft and mіcrosoft (Cyrillic і) both become microsoft. */
export function skeletons(label: string): string[] {
  let s = label.toLowerCase().normalize("NFKC");
  s = [...s].map((c) => CONFUSABLES[c] ?? c).join("");
  const base = s.replace(/[^a-z]/g, "");
  // Also try the classic multi-letter tricks: "rn" looks like "m", "vv" looks like "w".
  const tricks = base.replace(/rn/g, "m").replace(/vv/g, "w");
  return tricks === base ? [base] : [base, tricks];
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** True if `domain` (registrable) is one of the brand's official domains. */
export function isOfficialDomain(brand: string, domain: string): boolean {
  return (BRANDS[brand] ?? []).some((d) => domain === d || domain.endsWith("." + d));
}

export function isAnyOfficialDomain(domain: string): boolean {
  return Object.keys(BRANDS).some((b) => isOfficialDomain(b, domain));
}

/** Detect brand names mentioned in free text (e.g. a display name). */
export function brandsMentioned(text: string): string[] {
  const lower = text.toLowerCase();
  const joined = lower.replace(/[^a-z0-9]/g, "");
  const words = new Set(lower.split(/[^a-z0-9]+/));
  return Object.keys(BRANDS).filter((b) => (b.length >= 5 && joined.includes(b)) || words.has(b));
}

export const FREE_MAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "outlook.com", "hotmail.com",
  "live.com", "aol.com", "icloud.com", "proton.me", "protonmail.com",
  "gmx.com", "mail.com", "yandex.com", "zoho.com",
]);

export { defang } from "../defang";
