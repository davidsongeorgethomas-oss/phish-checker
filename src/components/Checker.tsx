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
import { SCAN_STEPS, ScanAnimation } from "./ScanAnimation";

const MAX_CHARS = 1_000_000;

const SERVICE_LABEL: Record<string, string> = {
  ok: "Checked",
  "not-configured": "Not set up",
  "rate-limited": "Busy, skipped",
  error: "Unavailable",
  skipped: "Skipped",
  refused: "Unavailable",
};


const KIND_LABEL: Record<string, string> = { link: "Link check", address: "Email address check" };

const VERDICT: Record<RiskLevel, { label: string; fallbackTitle: string; band: string; icon: "alert" | "info" | "shield" }> = {
  high: { label: "High risk", fallbackTitle: "This email shows strong signs of phishing.", band: "bg-[#b42318] text-white", icon: "alert" },
  suspicious: { label: "Suspicious", fallbackTitle: "This email has several warning signs.", band: "bg-highlight text-ink", icon: "alert" },
  low: { label: "Low risk", fallbackTitle: "No strong signs of phishing found.", band: "bg-[#1f6b4a] text-white", icon: "shield" },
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
    const t = setInterval(() => setStep((s) => Math.min(s + 1, SCAN_STEPS.length - 1)), 1400);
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
    <div className="space-y-12">
      {/* ---------- Input ---------- */}
      <section aria-labelledby="paste-label" className="rounded-[14px] bg-white shadow-[0_1px_2px_rgba(14,47,59,0.06),0_30px_60px_-30px_rgba(14,47,59,0.45)] ring-1 ring-petrol/10">
        <div className="p-5 sm:p-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <label id="paste-label" htmlFor="email" className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-[28px]">
            Paste the email you want to check
          </label>
          <span className="flex items-baseline gap-4 text-sm text-faint">
            {raw.length > 0 && <span className="font-mono text-xs tabular-nums">{raw.length.toLocaleString()} characters</span>}
            {raw && !loading && (
              <button type="button" onClick={reset} className="press rounded-sm font-medium text-muted underline decoration-line underline-offset-4 hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-petrol">
                Clear
              </button>
            )}
          </span>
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
          placeholder="Paste the whole email here (sender, subject and message), or just a single link or email address."
          className="h-56 w-full resize-y rounded-[6px] border border-line bg-paper/50 p-4 font-mono text-[13px] leading-relaxed text-ink outline-none transition-[border-color,background-color,box-shadow] duration-200 placeholder:font-sans placeholder:text-base placeholder:text-faint focus:border-petrol-3 focus:bg-white focus:ring-4 focus:ring-petrol-3/15 sm:h-64"
        />

        <details id="paste-help" className="group mt-3 text-sm text-muted">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium text-petrol-2 underline decoration-petrol-3/30 underline-offset-4 hover:decoration-petrol-2 focus-visible:outline-2 focus-visible:outline-petrol [&::-webkit-details-marker]:hidden">
            <Icon name="info" className="h-4 w-4" />
            For the most accurate result, paste the original email
            <Icon name="chevronRight" className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-90" />
          </summary>
          <div className="mt-3 grid gap-2 rounded-[6px] border border-line-soft bg-paper/60 p-4 sm:grid-cols-2">
            <p>
              <strong className="font-semibold text-ink">Gmail:</strong> open the email → ⋮ (More) → <em>Show original</em> → <em>Copy to clipboard</em>
            </p>
            <p>
              <strong className="font-semibold text-ink">Outlook:</strong> open the email → ⋯ (More) → <em>View</em> → <em>View message source</em>
            </p>
            <p className="sm:col-span-2 text-faint">
              Just the message text works too, but the sender checks will be skipped. You can also check a single link (like example.com/login) or a single email address.
            </p>
          </div>
        </details>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => analyze()}
            disabled={loading}
            className="press group/btn inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-[10px] bg-petrol px-7 text-base font-semibold text-white shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_6px_16px_-6px_rgba(14,47,59,0.55)] hover:bg-petrol-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol disabled:cursor-wait disabled:bg-petrol/85"
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none" aria-hidden />
            ) : (
              <Icon name="shield" className="h-5 w-5 text-coral" />
            )}
            {loading ? "Checking…" : "Check this email"}
            {!loading && <Icon name="arrowRight" className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />}
          </button>
          <span className="hidden items-center gap-1.5 text-sm text-faint lg:inline-flex">
            or press <kbd className="rounded-[5px] border border-b-2 border-line bg-paper px-1.5 py-0.5 font-mono text-xs text-muted">Ctrl</kbd>+<kbd className="rounded-[5px] border border-b-2 border-line bg-paper px-1.5 py-0.5 font-mono text-xs text-muted">Enter</kbd>
          </span>
        </div>

        <div className="mt-7 border-t border-line-soft pt-5">
          <p className="text-sm text-muted">No email handy? Try an example:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={loading}
                onClick={() => trySample(s.id)}
                className="press min-h-9 rounded-full border border-line bg-paper/60 px-4 text-sm font-medium text-ink-soft hover:border-coral hover:bg-signal-soft hover:text-signal focus-visible:outline-2 focus-visible:outline-petrol disabled:opacity-50"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-[6px] border border-signal/30 bg-signal-soft px-4 py-3 text-sm text-signal">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-faint">
          <Icon name="lock" className="mt-px h-3.5 w-3.5 shrink-0" />
          Your email is not stored or logged. To check it, links are looked up in Google Safe Browsing and VirusTotal, and the text (with email addresses and phone numbers removed) is sent to Anthropic&apos;s AI for the explanation.
        </p>
        </div>
      </section>

      {/* ---------- Progress ---------- */}
      {loading && (
        <section aria-live="polite" className="animate-rise-in rounded-[14px] bg-white p-6 ring-1 ring-petrol/10 sm:p-8">
          <ScanAnimation step={step} />
        </section>
      )}

      {/* ---------- Results ---------- */}
      {result && verdict && (
        <div ref={resultsRef} className="animate-rise-in scroll-mt-20 space-y-10" aria-live="polite">
          <section aria-label="Verdict" className="overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(14,47,59,0.06),0_30px_60px_-30px_rgba(14,47,59,0.45)] ring-1 ring-petrol/10">
            <div className={`flex items-center gap-2.5 px-6 py-3 text-sm font-semibold sm:px-8 ${verdict.band}`}>
              <Icon name={verdict.icon} className="h-5 w-5" />
              {verdict.label}
              <span className="ml-auto opacity-90">
                {KIND_LABEL[result.inputKind] ? `${KIND_LABEL[result.inputKind]} · ` : ""}
                {flagCount === 0 ? "No red flags" : `${flagCount} red flag${flagCount === 1 ? "" : "s"}`}
              </span>
            </div>
            <div className="grid gap-8 p-6 md:grid-cols-[auto_1fr] md:items-start md:gap-12 sm:p-10">
              <RiskGauge score={result.score} level={result.level} />
              <div>
                <h2 className="text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[38px]">
                  {result.ai?.headline ?? verdict.fallbackTitle}
                </h2>
                {result.ai ? (
                  <p className="mt-4 text-pretty leading-relaxed text-muted">{result.ai.explanation}</p>
                ) : (
                  <p className="mt-4 text-muted">See the red flags below for details.</p>
                )}
                {result.ai && result.ai.advice.length > 0 && (
                  <div className="mt-6 rounded-[10px] bg-paper p-5">
                    <p className="font-semibold text-ink">What to do now</p>
                    <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-soft">
                      {result.ai.advice.map((a, i) => (
                        <li key={i} className="flex gap-2.5">
                          <Icon name="arrowRight" className="mt-0.5 h-4 w-4 shrink-0 text-signal" />
                          {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.ai && (
                  <p className="mt-5 flex items-center gap-1.5 text-xs text-faint">
                    <Icon name="sparkles" className="h-3.5 w-3.5" />
                    Explanation written by AI. The score comes from the security checks.
                  </p>
                )}
              </div>
            </div>
          </section>

          <div className="animate-rise-in grid gap-10 lg:grid-cols-2 lg:gap-8" style={{ animationDelay: "150ms" }}>
            <section aria-labelledby="flags-heading">
              <h3 id="flags-heading" className="mb-5 flex items-center gap-2.5 text-2xl font-bold tracking-[-0.025em] text-ink">
                <Icon name="flag" className="h-5 w-5 text-signal" />
                Red flags
              </h3>
              <FindingsList findings={result.findings} />
            </section>
            <section aria-labelledby="email-heading">
              <h3 id="email-heading" className="mb-5 flex items-center gap-2.5 text-2xl font-bold tracking-[-0.025em] text-ink">
                <Icon name="mail" className="h-5 w-5 text-signal" />
                {result.inputKind === "email" ? "The email" : "What you pasted"}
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
                <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                  <Icon name="paperclip" className="h-4 w-4 text-faint" />
                  Attachments: <span className="font-mono">{result.email.attachments.join(", ")}</span>
                </p>
              )}
            </section>
          </div>

          <section aria-labelledby="links-heading" className="animate-rise-in" style={{ animationDelay: "300ms" }}>
            <h3 id="links-heading" className="flex items-center gap-2.5 text-2xl font-bold tracking-[-0.025em] text-ink">
              <Icon name="link" className="h-5 w-5 text-signal" />
              Where the links really go
            </h3>
            <p className="mb-5 mt-2 text-sm text-muted">Never click links in a suspicious email. Use the safe preview instead.</p>
            <LinkPreview links={result.email.links} findings={result.findings} isSample={Boolean(sampleId)} />
          </section>

          <section aria-labelledby="checks-heading" className="animate-rise-in rounded-[14px] border border-line bg-white p-5 sm:p-6" style={{ animationDelay: "400ms" }}>
            <h3 id="checks-heading" className="font-semibold text-ink">What we checked</h3>
            <ul className="mt-3 flex flex-wrap gap-2 text-xs">
              {["Sender", "Links", "Wording", "Attachments"].map((name) => (
                <CheckPill key={name} name={name} ok label="Checked" />
              ))}
              {result.services.map((s) => (
                <CheckPill key={s.name} name={s.name} ok={s.status === "ok"} label={SERVICE_LABEL[s.status] ?? s.status} title={s.detail} />
              ))}
            </ul>
            <p className="mt-4 text-xs text-faint">
              Phish Checker is independent and not affiliated with or endorsed by Google, VirusTotal, urlscan.io or Anthropic.
            </p>
          </section>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={reset}
              className="press inline-flex min-h-12 items-center gap-2 rounded-[10px] border border-petrol/25 bg-white px-6 font-semibold text-petrol hover:border-petrol hover:bg-petrol hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol"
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
      className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 ring-1 ${ok ? "bg-emerald-50 text-emerald-800 ring-emerald-200/70" : "bg-paper text-muted ring-line"}`}
    >
      <Icon name={ok ? "check" : "minus"} className="h-3.5 w-3.5" />
      <span className="font-medium">{name}</span>
      {!ok && <span className="text-faint">· {label}</span>}
      {ok && <span className="sr-only">: {label}</span>}
    </li>
  );
}
