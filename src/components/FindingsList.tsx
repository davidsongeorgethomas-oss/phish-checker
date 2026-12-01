import type { Finding, Severity } from "@/lib/analyzer/types";
import { defangText } from "@/lib/defang";

export const SEVERITY_STYLE: Record<Severity, { dot: string; label: string; chip: string }> = {
  critical: { dot: "bg-red-600", label: "Critical", chip: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  high: { dot: "bg-orange-500", label: "High", chip: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300" },
  medium: { dot: "bg-amber-400", label: "Medium", chip: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  low: { dot: "bg-sky-400", label: "Low", chip: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  info: { dot: "bg-slate-400", label: "Info", chip: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
};

const CATEGORY_LABEL = {
  headers: "Sender",
  links: "Links",
  content: "Wording",
  attachments: "Attachment",
  reputation: "Threat database",
} as const;

export function FindingsList({ findings }: { findings: Finding[] }) {
  const flags = findings.filter((f) => f.severity !== "info");
  const notes = findings.filter((f) => f.severity === "info");

  return (
    <div className="space-y-3">
      {flags.length === 0 && (
        <p className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300">
          No red flags found. That&apos;s a good sign, but no tool catches everything. If you weren&apos;t expecting this email, be careful anyway.
        </p>
      )}
      <ul className="space-y-3">
        {flags.map((f, i) => (
          <li key={`${f.id}-${i}`} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY_STYLE[f.severity].dot}`} aria-hidden />
              <h4 className="font-semibold text-slate-900 dark:text-slate-100">{f.title}</h4>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLE[f.severity].chip}`}>{SEVERITY_STYLE[f.severity].label}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-400">{CATEGORY_LABEL[f.category]}</span>
              <span className="ml-auto text-xs tabular-nums text-slate-400">+{f.points}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.explanation}</p>
            {f.evidence && (
              <code className="mt-2 block break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-400">
                {defangText(f.evidence)}
              </code>
            )}
          </li>
        ))}
      </ul>
      {notes.map((f, i) => (
        <p key={`note-${i}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-200">ℹ️ {f.title}.</span> {f.explanation}
        </p>
      ))}
    </div>
  );
}
