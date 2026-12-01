"use client";

import { useRef, useState } from "react";
import type { AnalyzeResponse } from "@/lib/apiTypes";
import { SAMPLES } from "@/lib/samples";
import { EmailView } from "./EmailView";
import { FindingsList } from "./FindingsList";
import { LinkPreview } from "./LinkPreview";
import { RiskGauge } from "./RiskGauge";

const MAX_CHARS = 1_000_000;

const SERVICE_LABEL: Record<string, string> = {
  ok: "✓",
  "not-configured": "not set up",
  "rate-limited": "busy, skipped",
  error: "unavailable",
  skipped: "skipped",
  refused: "unavailable",
};

export function Checker() {
  const [raw, setRaw] = useState("");
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  async function analyze(text = raw, fromSample: string | null = sampleId) {
    if (!text.trim()) {
      setError("Paste an email first, or try a sample.");
      return;
    }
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
        setError(data.error ?? "Something went wrong.");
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

  return (
    <div className="space-y-10">
      {/* ---------- Input ---------- */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">
          Paste the suspicious email
        </label>
        <textarea
          id="email"
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setSampleId(null);
          }}
          maxLength={MAX_CHARS}
          spellCheck={false}
          placeholder={"For the best results, paste the original email including headers:\n• Gmail: open the email → ⋮ (three dots) → Show original → Copy to clipboard\n• Outlook: open the email → ⋯ → View → View message source\n\nYou can also paste just the message text."}
          className="h-64 w-full resize-y rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-[13px] text-slate-800 outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:bg-slate-950"
        />
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => analyze()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-70"
          >
            {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />}
            {loading ? "Analyzing…" : "Analyze email"}
          </button>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-500">or try a sample:</span>
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={loading}
                onClick={() => trySample(s.id)}
                className="rounded-full border border-slate-300 px-3 py-1 text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
        <p className="mt-3 text-xs text-slate-500">
          🔒 Your email is not stored or logged. To analyze it, links are checked with Google Safe Browsing and VirusTotal, and the text (with email addresses and phone numbers removed) is sent to Anthropic&apos;s AI for the explanation.
        </p>
      </section>

      {/* ---------- Results ---------- */}
      {result && (
        <div ref={resultsRef} className="scroll-mt-6 space-y-8">
          <section className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-[auto_1fr] md:items-center dark:border-slate-800 dark:bg-slate-900">
            <RiskGauge score={result.score} level={result.level} />
            <div>
              {result.ai ? (
                <>
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{result.ai.headline}</h2>
                  <p className="mt-2 leading-relaxed text-slate-700 dark:text-slate-300">{result.ai.explanation}</p>
                  {result.ai.advice.length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {result.ai.advice.map((a, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-indigo-600">→</span>
                          {a}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 text-xs text-slate-400">Explanation written by AI. The score comes from the security checks.</p>
                </>
              ) : (
                <>
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                    {result.level === "high"
                      ? "This email shows strong signs of phishing."
                      : result.level === "suspicious"
                        ? "This email has several warning signs."
                        : "No strong signs of phishing found."}
                  </h2>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">
                    {result.findings.filter((f) => f.severity !== "info").length} red flag(s) found. See the details below.
                  </p>
                </>
              )}
            </div>
          </section>

          <div className="grid gap-8 lg:grid-cols-2">
            <section>
              <h3 className="mb-3 text-lg font-bold text-slate-900 dark:text-white">🚩 Red flags</h3>
              <FindingsList findings={result.findings} />
            </section>
            <section>
              <h3 className="mb-3 text-lg font-bold text-slate-900 dark:text-white">✉️ The email</h3>
              <EmailView
                subject={result.email.subject}
                from={result.email.from}
                fromName={result.email.fromName}
                replyTo={result.email.replyTo}
                text={result.email.text}
                findings={result.findings}
              />
              {result.email.attachments.length > 0 && (
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                  📎 Attachments: <span className="font-mono">{result.email.attachments.join(", ")}</span>
                </p>
              )}
            </section>
          </div>

          <section>
            <h3 className="mb-1 text-lg font-bold text-slate-900 dark:text-white">🔗 Links: see where they really go</h3>
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Never click links in a suspicious email. Use the safe preview instead.</p>
            <LinkPreview links={result.email.links} findings={result.findings} isSample={Boolean(sampleId)} />
          </section>

          <section className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800">
            <span className="font-medium">Checks run:</span>
            <span>Sender ✓</span>
            <span>Links ✓</span>
            <span>Wording ✓</span>
            <span>Attachments ✓</span>
            {result.services.map((s) => (
              <span key={s.name} title={s.detail}>
                {s.name} {SERVICE_LABEL[s.status] ?? s.status}
              </span>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
