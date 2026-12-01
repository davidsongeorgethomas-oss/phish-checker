import type { AnalysisResult } from "./analyzer/types";

export interface ServiceStatus {
  name: string;
  status: "ok" | "skipped" | "error" | "not-configured" | "rate-limited" | "refused";
  detail?: string;
}

export interface AnalyzeResponse extends AnalysisResult {
  ai: { headline: string; explanation: string; advice: string[]; model: string } | null;
  services: ServiceStatus[];
}

export type ScanResponse =
  | { status: "pending" }
  | { status: "error"; error: string }
  | {
      status: "done";
      submittedUrl: string;
      finalUrl: string;
      finalDomain: string;
      redirects: string[];
      title?: string;
      ip?: string;
      country?: string;
      server?: string;
      malicious: boolean;
      score?: number;
      brands: string[];
      categories: string[];
      hasScreenshot: boolean;
    };
