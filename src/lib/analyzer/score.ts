import type { Finding, RiskLevel } from "./types";

export const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 } as const;

/** Add up points (max 100). A single critical finding guarantees at least "high risk". */
export function computeScore(findings: Finding[]): { score: number; level: RiskLevel } {
  let score = findings.reduce((sum, f) => sum + f.points, 0);
  if (findings.some((f) => f.severity === "critical")) score = Math.max(score, 70);
  score = Math.max(0, Math.min(100, Math.round(score)));
  const level: RiskLevel = score >= 60 ? "high" : score >= 25 ? "suspicious" : "low";
  return { score, level };
}

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.points - a.points,
  );
}
