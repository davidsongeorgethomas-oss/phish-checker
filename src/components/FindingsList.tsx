import type { Finding, Severity } from "@/lib/analyzer/types";
import { defangText } from "@/lib/defang";
import { Icon } from "./Icon";

export const SEVERITY_STYLE: Record<Severity, { dot: string; label: string; chip: string; edge: string }> = {
  critical: { dot: "bg-red-600", label: "Critical", chip: "bg-red-50 text-red-700 ring-red-200", edge: "before:bg-red-600" },
  high: { dot: "bg-orange-500", label: "High", chip: "bg-orange-50 text-orange-700 ring-orange-200", edge: "before:bg-orange-500" },
  medium: { dot: "bg-amber-400", label: "Medium", chip: "bg-amber-50 text-amber-800 ring-amber-200", edge: "before:bg-amber-400" },
  low: { dot: "bg-sky-400", label: "Low", chip: "bg-sky-50 text-sky-700 ring-sky-200", edge: "before:bg-sky-400" },
  info: { dot: "bg-slate-400", label: "Info", chip: "bg-slate-50 text-slate-600 ring-slate-200", edge: "before:bg-slate-300" },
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
        <p className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-900">
          <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          No red flags found. That&apos;s a good sign, but no tool catches everything. If you weren&apos;t expecting this email, be careful anyway.
        </p>
      )}
      <ul className="space-y-3">
        {flags.map((f, i) => {
          const s = SEVERITY_STYLE[f.severity];
          return (
            <li
              key={`${f.id}-${i}`}
              style={{ animationDelay: `${Math.min(i, 10) * 60}ms` }}
              className={`animate-rise-in relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pl-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,box-shadow] duration-200 before:absolute before:inset-y-0 before:left-0 before:w-1 motion-safe:hover:-translate-y-0.5 hover:shadow-md ${s.edge}`}
            >
              <div className="flex items-start gap-3">
                <h4 className="flex-1 font-semibold leading-snug text-slate-900">{f.title}</h4>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${s.chip}`}>{s.label}</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.explanation}</p>
              {f.evidence && (
                <code className="mt-3 block break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 ring-1 ring-slate-100">
                  {defangText(f.evidence)}
                </code>
              )}
              <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                <span>{CATEGORY_LABEL[f.category]}</span>
                <span aria-hidden>·</span>
                <span className="tabular-nums">+{f.points} points</span>
              </p>
            </li>
          );
        })}
      </ul>
      {notes.map((f, i) => (
        <p key={`note-${i}`} className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
          <Icon name="info" className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
          <span>
            <span className="font-semibold text-slate-800">{f.title}.</span> {f.explanation}
          </span>
        </p>
      ))}
    </div>
  );
}
