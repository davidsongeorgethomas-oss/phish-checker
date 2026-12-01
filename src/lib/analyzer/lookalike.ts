import {
  BRANDS,
  toUnicodeHost,
  isAnyOfficialDomain,
  levenshtein,
  registrableDomain,
  skeletons,
} from "./domains";

export interface LookalikeMatch {
  brand: string;
  kind: "lookalike" | "brand-in-subdomain" | "brand-in-name";
}

const BRAND_NAMES = Object.keys(BRANDS).filter((b) => b.length >= 4);
/** Short brands (dhl, ups, irs) only count as an exact hyphen-separated word. */
const ALL_BRANDS = Object.keys(BRANDS);

/**
 * Does this hostname try to look like a well-known brand without being one?
 * e.g. micros0ft.com, paypa1.com, paypal.com.secure-login.xyz, amazon-billing.net
 */
export function findLookalike(asciiHost: string): LookalikeMatch | null {
  const reg0 = registrableDomain(asciiHost);
  if (isAnyOfficialDomain(reg0)) return null;
  // Decode punycode (xn--...) so look-alike letters can be compared.
  const host = toUnicodeHost(asciiHost);
  const reg = registrableDomain(host);

  const regLabel = reg.split(".")[0];
  const subLabels = host.slice(0, Math.max(0, host.length - reg.length - 1)).split(".").filter(Boolean);

  // 1) The main domain name itself imitates a brand.
  for (const sk of skeletons(regLabel)) {
    for (const brand of BRAND_NAMES) {
      if (sk === brand && regLabel !== brand) return { brand, kind: "lookalike" };
      if (sk === brand) return { brand, kind: "brand-in-name" }; // e.g. paypal.xyz
      if (brand.length >= 6 && Math.abs(sk.length - brand.length) <= 1 && levenshtein(sk, brand) === 1) {
        return { brand, kind: "lookalike" };
      }
    }
    // Brand as a hyphen-separated part: "paypal-secure", "secure-amazon-billing".
    for (const token of regLabel.split("-")) {
      for (const tsk of skeletons(token)) {
        for (const brand of ALL_BRANDS) {
          if (tsk === brand && regLabel.includes("-")) return { brand, kind: "brand-in-name" };
        }
      }
    }
    for (const brand of BRAND_NAMES) {
      if (brand.length >= 6 && sk.startsWith(brand) && sk !== brand) return { brand, kind: "brand-in-name" };
    }
  }

  // 2) A brand appears in the subdomain part: paypal.com.account-check.xyz
  for (const label of subLabels) {
    for (const token of label.split("-")) {
      for (const sk of skeletons(token)) {
        for (const brand of ALL_BRANDS) {
          if (sk === brand) return { brand, kind: "brand-in-subdomain" };
        }
      }
    }
  }

  return null;
}
