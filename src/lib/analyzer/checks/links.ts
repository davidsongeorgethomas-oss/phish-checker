import {
  defang,
  isIpAddress,
  registrableDomain,
  RISKY_TLDS,
  safeUrl,
  toUnicodeHost,
  URL_SHORTENERS,
} from "../domains";
import { findLookalike } from "../lookalike";
import type { Finding, ParsedEmail } from "../types";
import { capitalize } from "./headers";

/** Email marketing click-trackers: link text often shows the brand while href goes through these. */
const CLICK_TRACKERS = [
  "list-manage.com", "mailchimp.com", "sendgrid.net", "mandrillapp.com", "mailgun.org",
  "sparkpostmail.com", "exacttarget.com", "hubspotlinks.com", "hs-sites.com", "mktoweb.com",
  "constantcontact.com", "rs6.net", "klaviyomail.com", "klclick.com", "cmail19.com",
  "cmail20.com", "createsend.com", "awstrack.me", "mailjet.com", "sendibt3.com",
  "safelinks.protection.outlook.com", "urldefense.com", "urldefense.proofpoint.com", "mimecast.com",
];

function isTracker(host: string): boolean {
  return CLICK_TRACKERS.some((t) => host === t || host.endsWith("." + t));
}

const DOMAIN_IN_TEXT = /\b((?:[a-z0-9-]+\.)+[a-z]{2,})\b/i;

export function checkLinks(email: ParsedEmail): Finding[] {
  const findings: Finding[] = [];
  const seen = new Set<string>();
  const add = (f: Finding, key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    findings.push(f);
  };

  for (const link of email.links) {
    const u = safeUrl(link.href);
    if (!u) continue;
    const host = u.hostname.toLowerCase().replace(/\.$/, "");
    const reg = registrableDomain(host);
    const shown = defang(link.href.length > 90 ? link.href.slice(0, 90) + "…" : link.href);

    // 1) Visible text shows one website, link goes to another.
    if (link.text) {
      const m = link.text.match(DOMAIN_IN_TEXT);
      if (m && !/@/.test(link.text)) {
        const textHost = m[1].toLowerCase();
        const textReg = registrableDomain(textHost);
        const looksLikeDomain = /\.[a-z]{2,}$/i.test(textHost) && !/\.(png|jpg|gif|pdf|docx?)$/i.test(textHost);
        if (looksLikeDomain && textReg !== reg) {
          const tracker = isTracker(host);
          add(
            {
              id: "link-text-mismatch",
              category: "links",
              severity: tracker ? "low" : "high",
              title: "Link text doesn't match where it goes",
              explanation: tracker
                ? `A link says "${textHost}" but goes through the email-tracking service ${reg} first. Newsletters do this legitimately, but check where it ends up.`
                : `A link shows "${textHost}" but actually takes you to ${toUnicodeHost(reg)}. This is one of the most common phishing tricks.`,
              points: tracker ? 3 : 30,
              evidence: `${link.text} → ${shown}`,
            },
            `mismatch:${textReg}:${reg}`,
          );
        }
      }
    }

    // 2) Look-alike of a brand.
    const look = findLookalike(host);
    if (look) {
      const titles = {
        "lookalike": `Fake ${capitalize(look.brand)} website`,
        "brand-in-name": `Uses the ${capitalize(look.brand)} name in a different website`,
        "brand-in-subdomain": `Hides the ${capitalize(look.brand)} name in a different website`,
      } as const;
      const explanations = {
        "lookalike": `${toUnicodeHost(host)} is spelled to look like ${capitalize(look.brand)} but it is a different website.`,
        "brand-in-name": `${toUnicodeHost(reg)} contains "${look.brand}" but is not an official ${capitalize(look.brand)} website. Anyone can register names like this.`,
        "brand-in-subdomain": `The address starts with "${look.brand}" to look trustworthy, but the real website is ${toUnicodeHost(reg)}. Always read the part just before .com/.net, not the start.`,
      } as const;
      add(
        {
          id: "link-lookalike",
          category: "links",
          severity: "critical",
          title: titles[look.kind],
          explanation: explanations[look.kind],
          points: 35,
          evidence: shown,
        },
        `look:${reg}`,
      );
    }

    // 3) International look-alike characters (punycode).
    if (host.includes("xn--") || /[^\x00-\x7f]/.test(host)) {
      add(
        {
          id: "link-punycode",
          category: "links",
          severity: "high",
          title: "Link uses look-alike characters",
          explanation: `The web address ${toUnicodeHost(host)} uses international characters that can look identical to normal letters, a trick to imitate real websites.`,
          points: 25,
          evidence: shown,
        },
        `puny:${host}`,
      );
    }

    // 4) Raw IP address.
    if (isIpAddress(host)) {
      add(
        {
          id: "link-ip",
          category: "links",
          severity: "high",
          title: "Link goes to a bare IP address",
          explanation: "A link points to a number (IP address) instead of a website name. Real companies use their domain name; scammers use IPs to avoid being identified.",
          points: 25,
          evidence: shown,
        },
        `ip:${host}`,
      );
    }

    // 5) "@" trick: http://paypal.com@evil.com goes to evil.com.
    if (u.username || u.password) {
      add(
        {
          id: "link-userinfo",
          category: "links",
          severity: "high",
          title: "Link hides its real destination",
          explanation: `The link contains an "@" sign. Everything before it is ignored by the browser, so it really goes to ${toUnicodeHost(host)}.`,
          points: 25,
          evidence: shown,
        },
        `userinfo:${host}`,
      );
    }

    // 6) URL shortener.
    if (URL_SHORTENERS.has(reg) || URL_SHORTENERS.has(host)) {
      add(
        {
          id: "link-shortener",
          category: "links",
          severity: "medium",
          title: "Shortened link hides the destination",
          explanation: `The link uses the shortening service ${host}, which hides where it really goes. Use the safe preview to see the final page.`,
          points: 10,
          evidence: shown,
        },
        "shortener",
      );
    }

    // 7) Risky top-level domain.
    const tld = host.split(".").pop() ?? "";
    if (RISKY_TLDS.has(tld)) {
      add(
        {
          id: "link-risky-tld",
          category: "links",
          severity: "low",
          title: `Website ending often used by scammers (.${tld})`,
          explanation: `Addresses ending in .${tld} are cheap to register and frequently used for short-lived scam sites.`,
          points: 8,
          evidence: shown,
        },
        "tld",
      );
    }

    // 8) Very deep subdomains (login.secure.account.verify.example.com).
    if (host.split(".").length - reg.split(".").length >= 3 && !isTracker(host)) {
      add(
        {
          id: "link-deep-subdomain",
          category: "links",
          severity: "low",
          title: "Unusually long web address",
          explanation: `${toUnicodeHost(host)} stacks many words before the real domain (${reg}) to look official.`,
          points: 5,
          evidence: shown,
        },
        "deep",
      );
    }
  }

  return findings;
}
