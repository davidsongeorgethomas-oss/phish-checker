"use client";

import { useEffect, useRef, useState } from "react";
import type { AnalyzeResponse } from "@/lib/apiTypes";
import type { RiskLevel } from "@/lib/analyzer/types";
import { SAMPLES } from "@/lib/samples";
import { EmailView } from "./EmailView";
import { FindingsList } from "./FindingsList";
import { Icon } from "./Icon";
import { LinkPreview } from "./LinkPreview";
import { RiskGauge } from "./RiskGauge";

const MAX_CHARS = 1_000_000;

const SERVICE_LABEL: Record<string, string> = {
  ok: "Checked",
  "not-configured": "Not set up",
  "rate-limited": "Busy, skipped",
  error: "Unavailable",
  skipped: "Skipped",
  refused: "Unavailable",
};

const PROGRESS_STEPS = [
  "Reading the sender details",
  "Checking every link",
  "Looking links up in threat databases",
  "Writing a plain-English explanation",
];

const VERDICT: Record<RiskLevel, { label: string; fallbackTitle: string; band: string; icon: "alert" | "info" | "shield" }> = {
  high: { label: "High risk", fallbackTitle: "This email shows strong signs of phishing.", band: "bg-red-600 text-white", icon: "alert" },
  suspicious: { label: "Suspicious", fallbackTitle: "This email has several warning signs.", band: "bg-amber-500 text-amber-950", icon: "alert" },
  low: { label: "Low risk", fallbackTitle: "No strong signs of phishing found.", band: "bg-emerald-600 text-white", icon: "shield" },
};

export function Checker() {
  const [raw, setRaw] = useState("");
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Advance the progress message while waiting, so people can see work is happening.
  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, PROGRESS_STEPS.length - 1)), 1400);
    return () => clearInterval(t);
  }, [loading]);

  async function analyze(text = raw, fromSample: string | null = sampleId) {
    if (!text.trim()) {
      setError("Paste an email first, or try one of the examples.");
      inputRef.current?.focus();
      return;
    }
    setStep(0);
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: text }),
      });
      const data = (await res.json()) as AnalyzeResponse & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      setResult(data);
      setSampleId(fromSample);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function trySample(id: string) {
    const s = SAMPLES.find((x) => x.id === id);
    if (!s) return;
    setRaw(s.raw);
    setSampleId(id);
    void analyze(s.raw, id);
  }

  function reset() {
    setRaw("");
    setSampleId(null);
    setResult(null);
    setError(null);
    document.getElementById("top")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 300);
  }

  const verdict = result ? VERDICT[result.level] : null;
  const flagCount = result ? result.findings.filter((f) => f.severity !== "info").length : 0;

  return (
    <div className="space-y-10">
      {/* ---------- Input ---------- */}
      <section aria-labelledby="paste-label" className="rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.12)] sm:p-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <label id="paste-label" htmlFor="email" className="text-base font-semibold text-slate-900">
            Paste the email you want to check
          </label>
          {raw && !loading && (
            <button type="button" onClick={reset} className="rounded-md text-sm font-medium text-slate-500 transition hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600">
              Clear
            </button>
          )}
        </div>

        <textarea
          id="email"
          ref={inputRef}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setSampleId(null);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !loading) {
              e.preventDefault();
              void analyze();
            }
          }}
          maxLength={MAX_CHARS}
          spellCheck={false}
          aria-describedby="paste-help"
          placeholder="Paste the whole email here: the sender, subject and message."
          className="h-52 w-full resize-y rounded-2xl border border-slate-300 bg-slate-50/60 p-4 font-mono text-[13px] leading-relaxed text-slate-800 outline-none transition placeholder:font-sans placeholder:text-[15px] placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-600/10 sm:h-60"
        />

        <details id="paste-help" className="group mt-3 rounded-xl text-sm text-slate-600">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md font-medium text-blue-700 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
            <Icon name="info" className="h-4 w-4" />
            For the most accurate result, paste the original email
            <span className="transition group-open:rotate-90" aria-hidden>›</span>
          </summary>
          <div className="mt-2 grid gap-2 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <p>
              <strong className="font-semibold text-slate-800">Gmail:</strong> open the email → ⋮ (More) → <em>Show original</em> → <em>Copy to clipboard</em>
            </p>
            <p>
              <strong className="font-semibold text-slate-800">Outlook:</strong> open the email → ⋯ (More) → <em>View</em> → <em>View message source</em>
            </p>
            <p className="sm:col-span-2 text-slate-500">Just the message text works too, but the sender checks will be skipped.</p>
          </div>
        </details>

        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => analyze()}
            disabled={loading}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-7 text-base font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 active:scale-[0.99] disabled:cursor-wait disabled:bg-blue-700/80"
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none" aria-hidden />
            ) : (
              <Icon name="shield" className="h-5 w-5" />
            )}
            {loading ? "Checking…" : "Check this email"}
          </button>
          <span className="hidden text-xs text-slate-400 lg:inline">or press Ctrl + Enter</span>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-sm text-slate-500">No email handy? Try an example:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={loading}
                onClick={() => trySample(s.id)}
                className="min-h-9 rounded-full border border-slate-200 bg-white px-3.5 text-sm text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <Icon name="lock" className="mt-px h-3.5 w-3.5 shrink-0" />
          Your email is not stored or logged. To check it, links are looked up in Google Safe Browsing and VirusTotal, and the text (with email addresses and phone numbers removed) is sent to Anthropic&apos;s AI for the explanation.
        </p>
      </section>

      {/* ---------- Progress ---------- */}
      {loading && (
        <section aria-live="polite" className="animate-rise-in rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="font-semibold text-slate-900">Checking your email…</p>
          <ol className="mt-4 space-y-2.5">
            {PROGRESS_STEPS.map((label, i) => (
              <li key={label} className={`flex items-center gap-3 text-sm transition-colors ${i <= step ? "text-slate-800" : "text-slate-400"}`}>
                {i < step ? (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                    <Icon name="check" className="h-3.5 w-3.5" />
                  </span>
                ) : i === step ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent motion-reduce:animate-none" aria-hidden />
                ) : (
                  <span className="h-5 w-5 rounded-full border-2 border-slate-200" aria-hidden />
                )}
                {label}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-slate-500">This usually takes 5 to 10 seconds.</p>
        </section>
      )}

      {/* ---------- Results ---------- */}
      {result && verdict && (
        <div ref={resultsRef} className="animate-rise-in scroll-mt-20 space-y-10" aria-live="polite">
          <section aria-label="Verdict" className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.18)]">
            <div className={`flex items-center gap-2 px-6 py-3 text-sm font-semibold uppercase tracking-wide ${verdict.band}`}>
              <Icon name={verdict.icon} className="h-5 w-5" />
              {verdict.label}
              <span className="ml-auto font-medium normal-case tracking-normal opacity-90">
                {flagCount === 0 ? "No red flags" : `${flagCount} red flag${flagCount === 1 ? "" : "s"}`}
              </span>
            </div>
            <div className="grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-start md:gap-10 sm:p-8">
              <RiskGauge score={result.score} level={result.level} />
              <div>
                <h2 className="text-balance text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px] sm:leading-tight">
                  {result.ai?.headline ?? verdict.fallbackTitle}
                </h2>
                {result.ai ? (
                  <p className="mt-3 text-pretty leading-relaxed text-slate-600">{result.ai.explanation}</p>
                ) : (
                  <p className="mt-3 text-slate-600">See the red flags below for details.</p>
                )}
                {result.ai && result.ai.advice.length > 0 && (
                  <div className="mt-5 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
                    <p className="text-sm font-semibold text-slate-900">What to do now</p>
                    <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-700">
                      {result.ai.advice.map((a, i) => (
                        <li key={i} className="flex gap-2.5">
                          <Icon name="arrowRight" className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                          {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.ai && (
                  <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
                    <Icon name="sparkles" className="h-3.5 w-3.5" />
                    Explanation written by AI. The score comes from the security checks.
                  </p>
                )}
              </div>
            </div>
          </section>

          <div className="grid gap-10 lg:grid-cols-2 lg:gap-8">
            <section aria-labelledby="flags-heading">
              <h3 id="flags-heading" className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Icon name="flag" className="h-5 w-5 text-slate-400" />
                Red flags
              </h3>
              <FindingsList findings={result.findings} />
            </section>
            <section aria-labelledby="email-heading">
              <h3 id="email-heading" className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Icon name="mail" className="h-5 w-5 text-slate-400" />
                The email
              </h3>
              <EmailView
                subject={result.email.subject}
                from={result.email.from}
                fromName={result.email.fromName}
                replyTo={result.email.replyTo}
                text={result.email.text}
                findings={result.findings}
              />
              {result.email.attachments.length > 0 && (
                <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                  <Icon name="paperclip" className="h-4 w-4 text-slate-400" />
                  Attachments: <span className="font-mono">{result.email.attachments.join(", ")}</span>
                </p>
              )}
            </section>
          </div>

          <section aria-labelledby="links-heading">
            <h3 id="links-heading" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Icon name="link" className="h-5 w-5 text-slate-400" />
              Where the links really go
            </h3>
            <p className="mb-4 mt-1 text-sm text-slate-600">Never click links in a suspicious email. Use the safe preview instead.</p>
            <LinkPreview links={result.email.links} findings={result.findings} isSample={Boolean(sampleId)} />
          </section>

          <section aria-labelledby="checks-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 id="checks-heading" className="text-sm font-semibold text-slate-900">What we checked</h3>
            <ul className="mt-3 flex flex-wrap gap-2 text-xs">
              {["Sender", "Links", "Wording", "Attachments"].map((name) => (
                <CheckPill key={name} name={name} ok label="Checked" />
              ))}
              {result.services.map((s) => (
                <CheckPill key={s.name} name={s.name} ok={s.status === "ok"} label={SERVICE_LABEL[s.status] ?? s.status} title={s.detail} />
              ))}
            </ul>
          </section>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 font-semibold text-slate-800 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Icon name="refresh" className="h-5 w-5" />
              Check another email
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CheckPill({ name, ok, label, title }: { name: string; ok: boolean; label: string; title?: string }) {
  return (
    <li
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ring-1 ${ok ? "bg-emerald-50 text-emerald-800 ring-emerald-100" : "bg-slate-50 text-slate-600 ring-slate-200"}`}
    >
      <Icon name={ok ? "check" : "minus"} className="h-3.5 w-3.5" />
      <span className="font-medium">{name}</span>
      {!ok && <span className="text-slate-500">· {label}</span>}
      {ok && <span className="sr-only">: {label}</span>}
    </li>
  );
}
