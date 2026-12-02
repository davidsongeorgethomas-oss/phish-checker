"use client";

import { useEffect, useState } from "react";
import type { RiskLevel } from "@/lib/analyzer/types";

const COLORS: Record<RiskLevel, { stroke: string; label: string }> = {
  low: { stroke: "#059669", label: "Low risk" },
  suspicious: { stroke: "#d97706", label: "Suspicious" },
  high: { stroke: "#dc2626", label: "High risk" },
};

const DURATION_MS = 1100;

/** Animate a number from 0 to `target` (instant for people who prefer reduced motion). */
function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(id);
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setValue(Math.round(eased * target));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

/** Semicircle gauge, 0–100, that fills and counts up when it appears. */
export function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const c = COLORS[level];
  const target = Math.min(100, Math.max(0, score));
  const shown = useCountUp(target);
  const r = 80;
  const arc = Math.PI * r; // half circle length
  const filled = (shown / 100) * arc;

  return (
    <div className="mx-auto flex flex-col items-center md:mx-0" role="img" aria-label={`Risk score ${score} out of 100: ${c.label}`}>
      <svg viewBox="0 0 200 112" className="w-52 max-w-full">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#e2e8f0" strokeWidth="14" strokeLinecap="round" />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={c.stroke}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${arc}`}
          opacity={shown === 0 ? 0 : 1}
        />
        <text x="100" y="90" textAnchor="middle" fill="#0f172a" className="tabular-nums" style={{ font: "600 44px var(--font-geist-sans), sans-serif", letterSpacing: "-0.02em" }}>
          {shown}
        </text>
      </svg>
      <p className="-mt-1 text-xs font-medium text-slate-500">risk score out of 100</p>
    </div>
  );
}
