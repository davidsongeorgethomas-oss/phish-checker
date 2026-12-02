import type { RiskLevel } from "@/lib/analyzer/types";

const COLORS: Record<RiskLevel, { stroke: string; label: string }> = {
  low: { stroke: "#059669", label: "Low risk" },
  suspicious: { stroke: "#d97706", label: "Suspicious" },
  high: { stroke: "#dc2626", label: "High risk" },
};

/** Semicircle gauge, 0–100. */
export function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const c = COLORS[level];
  const r = 80;
  const arc = Math.PI * r; // half circle length
  const filled = (Math.min(100, Math.max(0, score)) / 100) * arc;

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
          className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-1000 motion-safe:ease-out"
        />
        <text x="100" y="90" textAnchor="middle" fill="#0f172a" style={{ font: "600 44px var(--font-geist-sans), sans-serif", letterSpacing: "-0.02em" }}>
          {score}
        </text>
      </svg>
      <p className="-mt-1 text-xs font-medium text-slate-500">risk score out of 100</p>
    </div>
  );
}
