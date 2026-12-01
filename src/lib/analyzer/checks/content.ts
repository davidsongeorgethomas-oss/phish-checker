import type { Finding, ParsedEmail, Severity } from "../types";

interface Rule {
  id: string;
  severity: Severity;
  points: number;
  title: string;
  explanation: string;
  patterns: RegExp[];
}

const RULES: Rule[] = [
  {
    id: "urgency",
    severity: "medium",
    points: 10,
    title: "Pressures you to act fast",
    explanation:
      "The message pushes you to act immediately. Scammers create urgency so you click before you think. Real companies rarely give you only hours to respond.",
    patterns: [
      /\b(within|in the next)\s+(24|48|72|12|2|1)\s*(hours?|hrs?|h)\b/i,
      /\burgent(ly)?\b/i,
      /\bimmediate(ly)? (action|attention|response)\b/i,
      /\bact (now|immediately|fast|quickly)\b/i,
      /\b(final|last) (notice|warning|reminder)\b/i,
      /\bexpires? (today|tonight|soon|in \d+)/i,
      /\bas soon as possible\b/i,
      /\btime[- ]sensitive\b/i,
    ],
  },
  {
    id: "threat",
    severity: "medium",
    points: 12,
    title: "Threatens to close or lock your account",
    explanation:
      "The message warns that your account will be suspended, locked or deleted. This fear tactic is used to rush you into handing over your details.",
    patterns: [
      /\b(account|mailbox|access|service)\b[^.\n]{0,40}\b(suspend|suspended|locked|disabled|terminated|deactivated|closed|deleted|restricted|on hold)\b/i,
      /\b(suspend|lock|disable|terminate|deactivate|close|delete|restrict)\w*\b[^.\n]{0,30}\b(your )?(account|mailbox|access)\b/i,
      /\bunusual (sign[- ]?in|login|activity)\b/i,
      /\b(legal action|arrest|warrant|penalt(y|ies)|fine of)\b/i,
    ],
  },
  {
    id: "credential-request",
    severity: "high",
    points: 18,
    title: "Asks you to log in or confirm your details",
    explanation:
      "The email asks you to verify your account, confirm your password or sign in through a link. Legitimate services don't ask you to do this from an email. Go to the website yourself instead.",
    patterns: [
      /\b(verify|confirm|validate|update|re-?activate|unlock|restore)\b[^.\n]{0,25}\b(your )?(account|identity|password|credentials|login|details|information|mailbox|email)\b/i,
      /\b(enter|provide|re-?enter|submit)\b[^.\n]{0,20}\b(password|passcode|credentials|login details)\b/i,
      /\bsign[- ]?in\b[^.\n]{0,25}\b(to (avoid|keep|restore|confirm|verify))\b/i,
      /\bpassword (expires?|expired|will expire)\b/i,
      /\bmailbox (is )?(full|storage|quota)\b/i,
    ],
  },
  {
    id: "sensitive-data",
    severity: "high",
    points: 18,
    title: "Asks for sensitive information",
    explanation:
      "The message asks for things like a one-time code, PIN, card number or social security number. No real company asks for these by email.",
    patterns: [
      /\b(one[- ]time (pass)?code|otp|verification code|security code|2fa code)\b/i,
      /\b(pin|cvv|cvc)\b/i,
      /\b(credit|debit) card (number|details)\b/i,
      /\b(social security|ssn|national insurance|aadhaar|pan card|tax id)\b/i,
      /\b(bank|login) (details|credentials)\b/i,
    ],
  },
  {
    id: "payment-change",
    severity: "high",
    points: 20,
    title: "Payment or bank-details request",
    explanation:
      "The email talks about changing bank details, wiring money, paying an invoice or buying gift cards. This is how invoice and CEO fraud works. Always confirm by phone using a number you already know.",
    patterns: [
      /\b(new|updated|changed?) (bank|banking|account|payment) (details|information|account)\b/i,
      /\bwire transfer\b/i,
      /\b(gift ?cards?|itunes cards?|google play cards?|steam cards?)\b/i,
      /\b(bitcoin|btc|crypto(currency)?|usdt|wallet address)\b/i,
      /\b(overdue|outstanding|unpaid) (invoice|payment|balance)\b/i,
      /\bpayment (failed|declined|was unsuccessful)\b/i,
      /\bupdate (your )?(billing|payment) (info|information|details|method)\b/i,
    ],
  },
  {
    id: "too-good",
    severity: "medium",
    points: 12,
    title: "Promises money or a prize",
    explanation:
      "The message says you've won something, are owed a refund, or can claim an inheritance. If it sounds too good to be true, it almost always is.",
    patterns: [
      /\b(you('ve| have)? won|winner|congratulations[,!]? you)\b/i,
      /\b(lottery|jackpot|inheritance|beneficiary|unclaimed (funds|prize))\b/i,
      /\b(claim|receive) your (prize|reward|refund|gift|compensation)\b/i,
      /\btax refund\b/i,
    ],
  },
  {
    id: "generic-greeting",
    severity: "low",
    points: 6,
    title: "Generic greeting",
    explanation:
      "The email doesn't use your name (\"Dear customer\", \"Dear user\"). Companies you have an account with usually know your name. Mass phishing emails don't.",
    patterns: [
      /\b(dear|hello|hi)[,]?\s+(valued )?(customer|user|client|member|account ?holder|sir\/madam|sir or madam|beneficiary|email user|subscriber)\b/i,
    ],
  },
  {
    id: "secrecy",
    severity: "medium",
    points: 10,
    title: "Asks you to keep it secret",
    explanation:
      "The sender asks you to keep this confidential or not tell anyone. Scammers do this so nobody warns you.",
    patterns: [
      /\b(keep (this|it) (confidential|between us|private|secret)|don'?t (tell|discuss|share)( this)? with anyone)\b/i,
      /\b(i'?m|i am) (in a meeting|unavailable|busy)\b[^.\n]{0,60}\b(can you|could you|need you)\b/i,
    ],
  },
];

export function checkContent(email: ParsedEmail): Finding[] {
  const haystack = `${email.subject ?? ""}\n${email.text}`.slice(0, 50_000);
  const findings: Finding[] = [];

  for (const rule of RULES) {
    for (const re of rule.patterns) {
      const m = haystack.match(re);
      if (m) {
        findings.push({
          id: rule.id,
          category: "content",
          severity: rule.severity,
          title: rule.title,
          explanation: rule.explanation,
          points: rule.points,
          evidence: m[0].trim(),
        });
        break;
      }
    }
  }
  return findings;
}
