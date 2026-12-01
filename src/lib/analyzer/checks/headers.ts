import {
  brandsMentioned,
  domainOfEmail,
  FREE_MAIL_DOMAINS,
  isOfficialDomain,
  registrableDomain,
  toUnicodeHost,
} from "../domains";
import { findLookalike } from "../lookalike";
import type { Finding, ParsedEmail } from "../types";

type AuthResult = string | undefined;

/** Read spf/dkim/dmarc results from Authentication-Results (topmost header = your mail provider's verdict). */
export function readAuthResults(authHeaders: string[]): { spf: AuthResult; dkim: AuthResult; dmarc: AuthResult } {
  const pick = (name: string) => {
    for (const h of authHeaders) {
      if (/^received-spf:/i.test(h)) {
        if (name === "spf") {
          const m = h.match(/^received-spf:\s*([a-z]+)/i);
          if (m) return m[1].toLowerCase();
        }
        continue;
      }
      const m = h.match(new RegExp(`\\b${name}=([a-z]+)`, "i"));
      if (m) return m[1].toLowerCase();
    }
    return undefined;
  };
  return { spf: pick("spf"), dkim: pick("dkim"), dmarc: pick("dmarc") };
}

export function checkHeaders(email: ParsedEmail): Finding[] {
  const findings: Finding[] = [];

  if (!email.hasHeaders) {
    findings.push({
      id: "no-headers",
      category: "headers",
      severity: "info",
      title: "Sender checks skipped",
      explanation:
        "Only the message body was pasted, so we couldn't check who really sent it. For a full check, paste the original email including headers (Gmail: ⋮ → Show original. Outlook: ⋯ → View → View message source).",
      points: 0,
    });
    return findings;
  }

  // --- SPF / DKIM / DMARC ---
  const auth = readAuthResults(email.authHeaders);
  if (!auth.spf && !auth.dkim && !auth.dmarc) {
    findings.push({
      id: "auth-missing",
      category: "headers",
      severity: "low",
      title: "No sender verification results",
      explanation:
        "The email has no SPF, DKIM or DMARC results, so we can't confirm the sender's domain really sent it. This is normal for some copied emails, but legitimate companies almost always pass these checks.",
      points: 5,
    });
  } else {
    if (auth.dmarc && ["fail", "quarantine", "reject"].includes(auth.dmarc)) {
      findings.push({
        id: "dmarc-fail",
        category: "headers",
        severity: "high",
        title: "Failed DMARC check",
        explanation:
          "DMARC is the rule a company publishes to say which servers may send email in its name. This email failed it, which strongly suggests the sender address is forged.",
        points: 25,
        evidence: `dmarc=${auth.dmarc}`,
      });
    }
    if (auth.spf && ["fail", "softfail"].includes(auth.spf)) {
      findings.push({
        id: "spf-fail",
        category: "headers",
        severity: auth.spf === "fail" ? "high" : "medium",
        title: auth.spf === "fail" ? "Failed SPF check" : "SPF soft-fail",
        explanation:
          "SPF lists the servers allowed to send email for a domain. This email came from a server that isn't on that list, a common sign of spoofing.",
        points: auth.spf === "fail" ? 15 : 8,
        evidence: `spf=${auth.spf}`,
      });
    }
    if (auth.dkim && ["fail", "permerror"].includes(auth.dkim)) {
      findings.push({
        id: "dkim-fail",
        category: "headers",
        severity: "medium",
        title: "Failed DKIM signature",
        explanation:
          "DKIM is a digital signature that proves the email wasn't changed and came from the domain it claims. The signature on this email didn't check out.",
        points: 12,
        evidence: `dkim=${auth.dkim}`,
      });
    }
    if (auth.spf === "pass" && auth.dkim === "pass" && (!auth.dmarc || auth.dmarc === "pass")) {
      findings.push({
        id: "auth-pass",
        category: "headers",
        severity: "info",
        title: "Sender domain verified",
        explanation:
          "SPF and DKIM passed, so the email really came from the domain shown. Note: scammers can register their own lookalike domains that also pass, so check the domain name itself too.",
        points: 0,
      });
    }
  }

  const fromAddr = email.from?.address;
  const fromDomain = domainOfEmail(fromAddr);
  const fromReg = fromDomain ? registrableDomain(fromDomain) : null;

  // --- Reply-To / Return-Path mismatches ---
  const replyDomain = domainOfEmail(email.replyTo);
  if (fromReg && replyDomain && registrableDomain(replyDomain) !== fromReg) {
    const freeMail = FREE_MAIL_DOMAINS.has(registrableDomain(replyDomain)) && !FREE_MAIL_DOMAINS.has(fromReg);
    findings.push({
      id: "reply-to-mismatch",
      category: "headers",
      severity: freeMail ? "high" : "medium",
      title: "Replies go to a different address",
      explanation: freeMail
        ? `The email claims to be from ${fromReg}, but if you hit Reply your message goes to a free ${registrableDomain(replyDomain)} account. Real companies don't do this; scammers do it to receive your answers.`
        : `The email is from ${fromReg}, but replies go to ${registrableDomain(replyDomain)}. This is sometimes legitimate, but it is also a classic trick to redirect your answers to a scammer.`,
      points: freeMail ? 25 : 12,
      evidence: email.replyTo,
    });
  }

  const rpDomain = domainOfEmail(email.returnPath);
  if (fromReg && rpDomain && registrableDomain(rpDomain) !== fromReg) {
    findings.push({
      id: "return-path-mismatch",
      category: "headers",
      severity: "low",
      title: "Bounce address uses another domain",
      explanation: `Bounced emails go to ${registrableDomain(rpDomain)}, not ${fromReg}. Newsletters and mailing services often do this legitimately, so on its own this is only a weak signal.`,
      points: 4,
      evidence: email.returnPath,
    });
  }

  // --- Display name impersonation ---
  const name = email.from?.name ?? "";
  if (fromReg && name) {
    const brands = brandsMentioned(name).filter((b) => !isOfficialDomain(b, fromReg));
    if (brands.length) {
      const freeMail = FREE_MAIL_DOMAINS.has(fromReg);
      findings.push({
        id: "display-name-brand",
        category: "headers",
        severity: freeMail ? "critical" : "high",
        title: `Pretends to be ${capitalize(brands[0])}`,
        explanation: freeMail
          ? `The sender's name says "${name}", but the email was sent from a free ${fromReg} account. ${capitalize(brands[0])} would never email you from a personal account.`
          : `The sender's name says "${name}", but the email actually came from ${fromReg}, which is not an official ${capitalize(brands[0])} domain.`,
        points: freeMail ? 40 : 30,
        evidence: `${name} <${fromAddr}>`,
      });
    }
    const embedded = name.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    if (embedded && embedded[0].toLowerCase() !== fromAddr) {
      findings.push({
        id: "display-name-address",
        category: "headers",
        severity: "high",
        title: "Fake address in the sender name",
        explanation: `The sender name shows "${embedded[0]}", but the real address is ${fromAddr}. Putting a trusted address in the name is a trick to fool people who only glance at the sender.`,
        points: 20,
        evidence: name,
      });
    }
  }

  // --- Lookalike sender domain ---
  if (fromDomain) {
    const look = findLookalike(fromDomain);
    if (look) {
      findings.push({
        id: "sender-lookalike",
        category: "headers",
        severity: "critical",
        title: "Sender domain imitates a brand",
        explanation: `The sender domain ${toUnicodeHost(fromDomain)} is made to look like ${capitalize(look.brand)}, but it isn't one of their real domains.`,
        points: 35,
        evidence: fromAddr,
      });
    } else if (fromDomain.includes("xn--")) {
      findings.push({
        id: "sender-punycode",
        category: "headers",
        severity: "high",
        title: "Sender domain uses look-alike characters",
        explanation: `The sender domain is written with special international characters (${toUnicodeHost(fromDomain)}). These can look identical to normal letters and are often used to fake well-known names.`,
        points: 20,
        evidence: fromDomain,
      });
    }
  }

  return findings;
}

export function capitalize(s: string): string {
  const special: Record<string, string> = {
    paypal: "PayPal", linkedin: "LinkedIn", icloud: "iCloud", docusign: "DocuSign",
    onedrive: "OneDrive", sharepoint: "SharePoint", whatsapp: "WhatsApp",
    bankofamerica: "Bank of America", wellsfargo: "Wells Fargo", irs: "IRS",
    dhl: "DHL", ups: "UPS", usps: "USPS", hsbc: "HSBC", fedex: "FedEx",
  };
  return special[s] ?? s.charAt(0).toUpperCase() + s.slice(1);
}
