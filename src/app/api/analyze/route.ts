import { buildResult, classifyInput, parseInput, runRuleChecks } from "@/lib/analyzer";
import { domainOfEmail } from "@/lib/analyzer/domains";
import { explainWithAI } from "@/lib/server/explain";
import { checkReputation } from "@/lib/server/reputation";
import { analyzeLimiter, clientIp } from "@/lib/server/store";
import { urlscanConfigured } from "@/lib/server/urlscan";

export const maxDuration = 45;

const MAX_CHARS = 1_000_000; // ~1 MB; raw emails with attachments can be large

export async function POST(req: Request) {
  const { success, reset } = await analyzeLimiter.limit(clientIp(req));
  if (!success) {
    const mins = Math.max(1, Math.ceil((reset - Date.now()) / 60_000));
    return Response.json({ error: `Too many checks. Please wait about ${mins} minute${mins > 1 ? "s" : ""} and try again.` }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = ((await req.json()) as { email?: unknown }).email;
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  if (typeof raw !== "string" || !raw.trim()) {
    return Response.json({ error: "Please paste an email first." }, { status: 400 });
  }
  if (raw.length > MAX_CHARS) {
    return Response.json({ error: "That email is too large (over 1 MB). Try removing the attachment part at the bottom." }, { status: 413 });
  }
  // A single link or email address is fine on its own; anything else needs to look like an email.
  if (classifyInput(raw).kind === "email" && raw.trim().length < 20) {
    return Response.json(
      { error: "That's too short to check. Paste the whole email, or just a single link (like https://example.com) or email address." },
      { status: 400 },
    );
  }

  try {
    const { email, kind, addressDomain } = await parseInput(raw);
    const ruleFindings = runRuleChecks(email, kind, addressDomain);
    const reputation = await checkReputation(email.links, addressDomain ?? domainOfEmail(email.from?.address));
    const result = buildResult(email, [...ruleFindings, ...reputation.findings], kind);

    const ai = await explainWithAI({
      level: result.level,
      score: result.score,
      subject: email.subject,
      text: email.text,
      findings: result.findings,
      inputKind: kind,
    });

    return Response.json(
      {
        ...result,
        ai: ai.result,
        services: [
          ...reputation.services,
          { name: "AI explanation", status: ai.status === "ok" ? "ok" : ai.status },
          { name: "Safe link preview (urlscan.io)", status: urlscanConfigured() ? "ok" : "not-configured" },
        ],
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    // Never log the email itself.
    console.error("analyze failed");
    return Response.json({ error: "Something went wrong while analyzing. Please try again." }, { status: 500 });
  }
}
