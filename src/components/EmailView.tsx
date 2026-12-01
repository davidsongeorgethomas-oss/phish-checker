"use client";

import type { Finding } from "@/lib/analyzer/types";
import { defangText } from "@/lib/defang";
import { SEVERITY_STYLE } from "./FindingsList";

interface Range {
  start: number;
  end: number;
  finding: Finding;
}

const MARK_STYLE = {
  critical: "bg-red-200/80 decoration-red-600 dark:bg-red-900/70",
  high: "bg-orange-200/80 decoration-orange-600 dark:bg-orange-900/60",
  medium: "bg-amber-200/80 decoration-amber-600 dark:bg-amber-900/60",
  low: "bg-sky-200/70 decoration-sky-600 dark:bg-sky-900/60",
  info: "bg-slate-200 dark:bg-slate-700",
} as const;

/** Turn a finding's evidence back into the phrase as it appears in the email body. */
function phrasesFor(f: Finding): string[] {
  if (!f.evidence) return [];
  if (f.category === "content") return [f.evidence];
  if (f.category === "links" || f.category === "reputation") {
    const undefanged = f.evidence.replace(/^hxxp/i, "http").replace(/\[\.\]/g, ".").replace(/…$/, "");
    const [text, href] = undefanged.split(" → ");
    return href ? [text, href] : [text];
  }
  return [];
}

function findRanges(text: string, findings: Finding[]): Range[] {
  const lower = text.toLowerCase();
  const ranges: Range[] = [];
  for (const f of findings) {
    for (const phrase of phrasesFor(f)) {
      const p = phrase.trim().toLowerCase();
      if (p.length < 3) continue;
      let idx = lower.indexOf(p);
      let guard = 0;
      while (idx !== -1 && guard++ < 20) {
        ranges.push({ start: idx, end: idx + p.length, finding: f });
        idx = lower.indexOf(p, idx + p.length);
      }
    }
  }
  // Keep non-overlapping ranges, most severe first.
  const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  ranges.sort((a, b) => order[a.finding.severity] - order[b.finding.severity] || a.start - b.start);
  const kept: Range[] = [];
  for (const r of ranges) {
    if (!kept.some((k) => r.start < k.end && k.start < r.end)) kept.push(r);
  }
  return kept.sort((a, b) => a.start - b.start);
}

export function EmailView({
  subject,
  from,
  fromName,
  replyTo,
  text,
  findings,
}: {
  subject?: string;
  from?: string;
  fromName?: string;
  replyTo?: string;
  text: string;
  findings: Finding[];
}) {
  const ranges = findRanges(text, findings);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  ranges.forEach((r, i) => {
    if (r.start > pos) parts.push(defangText(text.slice(pos, r.start)));
    parts.push(
      <mark
        key={i}
        tabIndex={0}
        className={`group relative cursor-help rounded px-0.5 text-inherit underline decoration-2 underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${MARK_STYLE[r.finding.severity]}`}
      >
        {defangText(text.slice(r.start, r.end))}
        <span
          role="tooltip"
          className="pointer-events-none invisible absolute bottom-full left-0 z-20 mb-2 w-64 max-w-[80vw] rounded-lg bg-slate-900 p-3 text-left font-sans text-xs leading-snug text-white opacity-0 shadow-xl transition-opacity group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100 dark:bg-slate-700"
        >
          <span className="mb-1 flex items-center gap-1.5 font-semibold">
            <span className={`h-2 w-2 rounded-full ${SEVERITY_STYLE[r.finding.severity].dot}`} />
            {r.finding.title}
          </span>
          {r.finding.explanation}
        </span>
      </mark>,
    );
    pos = r.end;
  });
  if (pos < text.length) parts.push(defangText(text.slice(pos)));

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {(subject || from) && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-950/50">
          {from && (
            <>
              <dt className="text-slate-500">From</dt>
              <dd className="break-all text-slate-800 dark:text-slate-200">
                {fromName ? `${fromName} ` : ""}
                <span className="text-slate-500">&lt;{from}&gt;</span>
              </dd>
            </>
          )}
          {replyTo && (
            <>
              <dt className="text-slate-500">Reply-To</dt>
              <dd className="break-all text-slate-800 dark:text-slate-200">{replyTo}</dd>
            </>
          )}
          {subject && (
            <>
              <dt className="text-slate-500">Subject</dt>
              <dd className="font-medium text-slate-900 dark:text-white">{subject}</dd>
            </>
          )}
        </dl>
      )}
      <div className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words px-4 py-4 font-mono text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
        {parts.length ? parts : <span className="text-slate-400">(empty message body)</span>}
      </div>
      {ranges.length > 0 && (
        <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-slate-800">
          Hover or tap the highlighted parts to see why they&apos;re suspicious. Links are shown &quot;defanged&quot; (hxxp, [.]) so they can&apos;t be clicked.
        </p>
      )}
    </div>
  );
}
