import { checkAttachments } from "./checks/attachments";
import { checkContent } from "./checks/content";
import { checkHeaders } from "./checks/headers";
import { checkLinks } from "./checks/links";
import { parseEmail } from "./parse";
import { computeScore, sortFindings } from "./score";
import type { AnalysisResult, Finding, ParsedEmail } from "./types";

export { parseEmail } from "./parse";
export { computeScore, sortFindings } from "./score";
export type * from "./types";

/** Run all offline (rule-based) checks. No network calls. */
export function runRuleChecks(email: ParsedEmail): Finding[] {
  return [
    ...checkHeaders(email),
    ...checkLinks(email),
    ...checkContent(email),
    ...checkAttachments(email),
  ];
}

export function buildResult(email: ParsedEmail, findings: Finding[]): AnalysisResult {
  const sorted = sortFindings(findings);
  const { score, level } = computeScore(sorted);
  return {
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
  const email = await parseEmail(raw);
  return buildResult(email, runRuleChecks(email));
}
