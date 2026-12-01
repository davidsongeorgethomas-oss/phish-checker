import type { RiskLevel } from "@/lib/analyzer/types";

const COLORS: Record<RiskLevel, { stroke: string; text: string; label: string; bg: string }> = {
  low: { stroke: "#16a34a", text: "text-green-700 dark:text-green-400", label: "Low risk", bg: "bg-green-50 dark:bg-green-950/40" },
  suspicious: { stroke: "#d97706", text: "text-amber-700 dark:text-amber-400", label: "Suspicious", bg: "bg-amber-50 dark:bg-amber-950/40" },
  high: { stroke: "#dc2626", text: "text-red-700 dark:text-red-400", label: "High risk", bg: "bg-red-50 dark:bg-red-950/40" },
};

/** Semicircle gauge, 0–100. */
export function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const c = COLORS[level];
  const r = 80;
  const arc = Math.PI * r; // half circle length
  const filled = (Math.min(100, Math.max(0, score)) / 100) * arc;

  return (
    <div className="flex flex-col items-center" role="img" aria-label={`Risk score ${score} out of 100: ${c.label}`}>
      <svg viewBox="0 0 200 115" className="w-56 max-w-full">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="16" strokeLinecap="round" />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={c.stroke}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${arc}`}
          style={{ transition: "stroke-dasharray 900ms ease-out" }}
        />
        <text x="100" y="88" textAnchor="middle" className="fill-slate-900 dark:fill-white" style={{ font: "700 40px var(--font-geist-sans), sans-serif" }}>
          {score}
        </text>
        <text x="100" y="108" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" style={{ font: "500 11px var(--font-geist-sans), sans-serif" }}>
          out of 100
        </text>
      </svg>
      <span className={`mt-1 rounded-full px-4 py-1 text-sm font-semibold ${c.bg} ${c.text}`}>{c.label}</span>
    </div>
  );
}
