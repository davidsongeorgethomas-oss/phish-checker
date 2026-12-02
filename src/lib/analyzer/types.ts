// Shared types for the phishing analyzer.

export type Severity = "info" | "low" | "medium" | "high" | "critical";

export type Category =
  | "headers"
  | "links"
  | "content"
  | "attachments"
  | "reputation";

export interface Finding {
  /** Stable machine id, e.g. "spf-fail". */
  id: string;
  category: Category;
  severity: Severity;
  /** Short title shown in the red-flags list. */
  title: string;
  /** Plain-English explanation for non-technical users. */
  explanation: string;
  /** Points added to the risk score. */
  points: number;
  /** Optional piece of the email this finding is about (a phrase, a link, a header value). */
  evidence?: string;
}

export interface EmailLink {
  /** The real destination (href). */
  href: string;
  /** Visible text of the link, if it came from HTML. */
  text?: string;
}

export interface ParsedEmail {
  hasHeaders: boolean;
  from?: { address: string; name: string };
  replyTo?: string;
  returnPath?: string;
  subject?: string;
  /** Raw Authentication-Results / Received-SPF header values. */
  authHeaders: string[];
  /** Plain text body (HTML converted to text when needed). */
  text: string;
  links: EmailLink[];
  attachments: string[];
}

export type RiskLevel = "low" | "suspicious" | "high";

export interface AnalysisResult {
  /** What was pasted: a whole email, a single link or a single email address. */
  inputKind: "email" | "link" | "address";
  score: number;
  level: RiskLevel;
  findings: Finding[];
  email: {
    hasHeaders: boolean;
    from?: string;
    fromName?: string;
    replyTo?: string;
    subject?: string;
    text: string;
    links: EmailLink[];
    attachments: string[];
  };
}
