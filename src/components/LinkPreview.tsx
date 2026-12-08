"use client";

import { useEffect, useRef, useState } from "react";
import type { EmailLink, Finding } from "@/lib/analyzer/types";
import type { ScanResponse } from "@/lib/apiTypes";
import { defang } from "@/lib/defang";
import { Icon } from "./Icon";

type State =
  | { phase: "idle" }
  | { phase: "starting" }
  | { phase: "scanning"; id: string; seconds: number }
  | { phase: "done"; id: string; result: Extract<ScanResponse, { status: "done" }> }
  | { phase: "error"; message: string };

function hostOf(href: string): string {
  try {
    return new URL(href).hostname;
  } catch {
    return href;
  }
}

/** Order links: ones mentioned in findings first. */
function rankLinks(links: EmailLink[], findings: Finding[]): EmailLink[] {
  const flagged = findings
    .filter((f) => f.category === "links" || f.category === "reputation")
    .map((f) => (f.evidence ?? "").replace(/^hxxp/i, "http").replace(/\[\.\]/g, "."));
  const score = (l: EmailLink) => (flagged.some((e) => e.includes(hostOf(l.href))) ? 0 : 1);
  const seen = new Set<string>();
  return [...links]
    .filter((l) => (seen.has(l.href) ? false : (seen.add(l.href), true)))
    .sort((a, b) => score(a) - score(b));
}

type ScanOutcome = Extract<ScanResponse, { status: "done" }> | { status: "error"; error: string };

/** urlscan needs ~10–30 seconds. Wait a bit, then poll every 4 seconds for up to 2 minutes. */
async function pollScan(id: string, onProgress: (seconds: number) => void, isCancelled: () => boolean): Promise<ScanOutcome | null> {
  const started = Date.now();
  onProgress(0);
  await new Promise((r) => setTimeout(r, 8000));
  while (!isCancelled()) {
    const seconds = Math.round((Date.now() - started) / 1000);
    onProgress(seconds);
    const poll = await fetch(`/api/scan/${id}`, { cache: "no-store" });
    const result = (await poll.json()) as ScanResponse;
    if (result.status !== "pending") return result;
    if (seconds > 120) {
      return { status: "error", error: "The preview is taking too long. The site may be down or blocking scanners." };
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  return null;
}

export function LinkPreview({ links, findings, isSample }: { links: EmailLink[]; findings: Finding[]; isSample: boolean }) {
  const ranked = rankLinks(links, findings);
  const [selected, setSelected] = useState<string | null>(null);
  const [state, setState] = useState<State>({ phase: "idle" });
  const cancelled = useRef(false);

  useEffect(() => () => void (cancelled.current = true), []);

  async function preview(href: string) {
    setSelected(href);
    setState({ phase: "starting" });
    cancelled.current = false;
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: href }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setState({ phase: "error", message: data.error ?? "Couldn't start the preview." });
        return;
      }
      const id = data.id;
      const outcome = await pollScan(id, (seconds) => setState({ phase: "scanning", id, seconds }), () => cancelled.current);
      if (!outcome) return;
      if (outcome.status === "done") setState({ phase: "done", id, result: outcome });
      else setState({ phase: "error", message: outcome.error });
    } catch {
      setState({ phase: "error", message: "Network error while previewing. Please try again." });
    }
  }

  if (!ranked.length) {
    return <p className="text-sm text-muted">This email has no links.</p>;
  }

  const busy = state.phase === "starting" || state.phase === "scanning";

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line-soft overflow-hidden rounded-[8px] border border-line bg-white">
        {ranked.slice(0, 8).map((l) => (
          <li key={l.href} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              {l.text && <p className="truncate text-sm font-medium text-ink">“{l.text}”</p>}
              <p className="break-all font-mono text-xs text-muted select-all">{defang(l.href)}</p>
            </div>
            <button
              type="button"
              disabled={busy || isSample}
              onClick={() => preview(l.href)}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 press rounded-[10px] border border-petrol/25 bg-white px-4 text-sm font-semibold text-petrol hover:border-petrol hover:bg-petrol hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="eye" className="h-4 w-4" />
              {selected === l.href && busy ? "Scanning…" : "Preview safely"}
            </button>
          </li>
        ))}
      </ul>
      {isSample && (
        <p className="text-xs leading-relaxed text-muted">Safe preview is turned off for the examples because their links are made up. Paste a real email to try it.</p>
      )}
      {!isSample && state.phase === "idle" && (
        <p className="text-xs leading-relaxed text-muted">
          &quot;Preview safely&quot; opens the link on urlscan.io&apos;s computers, not yours, and shows you a screenshot. Note: visiting a link can tell the sender it was opened, and can use up one-time links (like password resets) in legitimate emails.
        </p>
      )}

      {busy && (
        <div aria-live="polite" className="flex items-center gap-3 rounded-[8px] border border-line bg-paper p-4 text-sm text-ink">
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" aria-hidden />
          <span>
            Opening the link safely on urlscan.io&apos;s computers… {state.phase === "scanning" ? <span className="tabular-nums">{state.seconds}s</span> : ""}
            <span className="text-muted"> (usually 15–30 seconds)</span>
          </span>
        </div>
      )}

      {state.phase === "error" && (
        <p role="alert" className="flex items-start gap-2 rounded-[8px] border border-signal/30 bg-signal-soft p-4 text-sm text-signal">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          {state.message}
        </p>
      )}

      {state.phase === "done" && <ScanResult id={state.id} result={state.result} />}
    </div>
  );
}

function ScanResult({ id, result }: { id: string; result: Extract<ScanResponse, { status: "done" }> }) {
  const [imgFailed, setImgFailed] = useState(0);
  return (
    <div className="animate-rise-in overflow-hidden rounded-[8px] border border-line bg-white">
      <div className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold ${result.malicious ? "bg-[#b42318] text-white" : "bg-paper-deep text-ink"}`}>
        <Icon name={result.malicious ? "alert" : "info"} className="h-4 w-4 shrink-0" />
        {result.malicious
          ? `urlscan.io classifies this page as malicious${result.brands.length ? ` (imitating ${result.brands.join(", ")})` : ""}`
          : "urlscan.io did not classify this page as malicious (that doesn't prove it's safe)"}
      </div>
      <div className="grid gap-6 p-5 md:grid-cols-2">
        <div>
          <p className="mb-2 text-[13px] font-semibold text-muted">What the page looks like</p>
          {imgFailed < 3 ? (
            // eslint-disable-next-line @next/next/no-img-element -- proxied screenshot from our own API
            <img
              key={imgFailed}
              src={`/api/scan/${id}/screenshot${imgFailed ? `?r=${imgFailed}` : ""}`}
              alt="Screenshot of the page this link opens, taken safely by urlscan.io"
              className="w-full rounded-[6px] border border-line shadow-sm"
              onError={() => setTimeout(() => setImgFailed((n) => n + 1), 3000)}
            />
          ) : (
            <p className="text-sm text-muted">Screenshot not available.</p>
          )}
        </div>
        <div className="space-y-4 text-sm">
          <div>
            <p className="mb-1 text-[13px] font-semibold text-muted">Where it really ends up</p>
            <p className="break-all font-mono font-semibold text-ink">{defang(result.finalDomain || result.finalUrl)}</p>
            {result.title && <p className="mt-1 text-muted">Page title: “{result.title}”</p>}
            {(result.country || result.ip) && (
              <p className="mt-1 text-muted">
                Hosted {result.country ? `in ${result.country}` : ""} {result.ip ? `(${result.ip})` : ""}
              </p>
            )}
          </div>
          <div>
            <p className="mb-1 text-[13px] font-semibold text-muted">
              Redirect chain ({Math.max(0, result.redirects.length - 1)} hop{result.redirects.length === 2 ? "" : "s"})
            </p>
            <ol className="space-y-1">
              {result.redirects.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-faint">{i === 0 ? "▶" : "↳"}</span>
                  <span className="break-all font-mono text-xs text-ink-soft">{defang(r)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
