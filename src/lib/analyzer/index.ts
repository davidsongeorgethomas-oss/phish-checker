import { checkAttachments } from "./checks/attachments";
import { checkContent } from "./checks/content";
import { checkHeaders } from "./checks/headers";
import { checkLinks } from "./checks/links";
import { FREE_MAIL_DOMAINS } from "./domains";
import { classifyInput, type InputKind } from "./input";
import { parseEmail } from "./parse";
import { computeScore, sortFindings } from "./score";
import type { AnalysisResult, Finding, ParsedEmail } from "./types";

export { classifyInput, type InputKind } from "./input";
export { parseEmail } from "./parse";
export { computeScore, sortFindings } from "./score";
export type * from "./types";

/**
 * Parse whatever was pasted. A single link is checked as a link; a single email address
 * has its domain checked like a link (lookalikes, risky endings, threat databases, domain age).
 */
export async function parseInput(raw: string): Promise<{ email: ParsedEmail; kind: InputKind; addressDomain?: string }> {
  const input = classifyInput(raw);
  const email = await parseEmail(input.text);
  if (input.kind === "address" && input.addressDomain) {
    email.links = [{ href: `https://${input.addressDomain}/` }];
  }
  return { email, kind: input.kind, addressDomain: input.addressDomain };
}

function inputNote(kind: InputKind, addressDomain?: string): Finding[] {
  if (kind === "link") {
    return [
      {
        id: "link-only",
        category: "links",
        severity: "info",
        title: "Only a link was checked",
        explanation:
          "We checked this link on its own: its web address, Google Safe Browsing, VirusTotal and how old the website is. If it came in an email, paste the whole email to also check the sender and the wording.",
        points: 0,
      },
    ];
  }
  if (kind === "address") {
    const notes: Finding[] = [
      {
        id: "address-only",
        category: "headers",
        severity: "info",
        title: "Only an email address was checked",
        explanation:
          "We checked the website part of this address (after the @): lookalike names, Google Safe Browsing, VirusTotal and how old it is. An address on its own can't prove an email is safe, because scammers often use ordinary-looking or even real, hacked accounts. Paste the whole email for a full check.",
        points: 0,
      },
    ];
    if (addressDomain && FREE_MAIL_DOMAINS.has(addressDomain)) {
      notes.push({
        id: "address-free-mail",
        category: "headers",
        severity: "info",
        title: "Free email service",
        explanation: `${addressDomain} is a free email service, so anyone can create an address there. Real companies rarely email you from free addresses about accounts, payments or deliveries.`,
        points: 0,
      });
    }
    return notes;
  }
  return [];
}

/** Run all offline (rule-based) checks. No network calls. */
export function runRuleChecks(email: ParsedEmail, kind: InputKind = "email", addressDomain?: string): Finding[] {
  const header = kind === "email" ? checkHeaders(email) : inputNote(kind, addressDomain);
  return [
    ...header,
    ...checkLinks(email),
    ...checkContent(email),
    ...checkAttachments(email),
  ];
}

export function buildResult(email: ParsedEmail, findings: Finding[], kind: InputKind = "email"): AnalysisResult {
  const sorted = sortFindings(findings);
  const { score, level } = computeScore(sorted);
  return {
    inputKind: kind,
    score,
    level,
    findings: sorted,
    email: {
      hasHeaders: email.hasHeaders,
      from: email.from?.address,
      fromName: email.from?.name,
      replyTo: email.replyTo,
      subject: email.subject,
      text: email.text.slice(0, 20_000),
      links: email.links,
      attachments: email.attachments,
    },
  };
}

/** Parse + rule checks in one call (used by tests and as the offline fallback). */
export async function analyzeEmail(raw: string): Promise<AnalysisResult> {
  const { email, kind, addressDomain } = await parseInput(raw);
  return buildResult(email, runRuleChecks(email, kind, addressDomain), kind);
}
