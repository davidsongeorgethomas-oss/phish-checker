import { Icon, type IconName } from "./Icon";

export const SCAN_STEPS: { icon: IconName; short: string; label: string }[] = [
  { icon: "mail", short: "Sender", label: "Reading the sender details" },
  { icon: "link", short: "Links", label: "Checking every link" },
  { icon: "search", short: "Threat databases", label: "Looking links up in threat databases" },
  { icon: "sparkles", short: "Explanation", label: "Writing a plain-English explanation" },
];

// Tile positions around the circle: top, right, bottom, left.
const POSITIONS = ["left-1/2 top-0 -translate-x-1/2", "right-0 top-1/2 -translate-y-1/2", "bottom-0 left-1/2 -translate-x-1/2", "left-0 top-1/2 -translate-y-1/2"];

/** Animated "scanning" state: four check tiles orbit a shield and lock in with a tick as each step finishes. */
export function ScanAnimation({ step }: { step: number }) {
  return (
    <div className="flex flex-col items-center py-2">
      <div className="relative h-56 w-56 sm:h-60 sm:w-60" aria-hidden>
        {/* Orbit track */}
        <div className="absolute inset-7 rounded-full border border-dashed border-faint/60" />

        {/* Centre shield with a soft pulse */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <span className="animate-soft-pulse absolute inset-0 rounded-[8px] bg-coral/30" />
          <span className="relative grid h-16 w-16 place-items-center rounded-[8px] bg-petrol text-coral shadow-lg shadow-petrol/30">
            <Icon name="shield" className="h-8 w-8" />
          </span>
        </div>

        {/* Orbiting tiles (the inner wrapper counter-rotates so icons stay upright) */}
        <div className="animate-orbit absolute inset-0">
          {SCAN_STEPS.map((s, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <div key={s.short} className={`absolute ${POSITIONS[i]}`}>
                <div className="animate-orbit-reverse">
                  <div
                    className={`relative grid h-14 w-14 place-items-center rounded-[8px] border bg-white transition-[transform,border-color,box-shadow,color] duration-300 ${
                      done
                        ? "border-emerald-300 text-emerald-700 shadow-md shadow-emerald-600/10"
                        : active
                          ? "scale-110 border-petrol-3 text-petrol shadow-lg shadow-petrol/15 ring-4 ring-highlight/60"
                          : "border-line text-faint"
                    }`}
                  >
                    <Icon name={s.icon} className="h-6 w-6" />
                    {done && (
                      <span className="animate-pop-in absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
                        <Icon name="check" className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-5 text-2xl font-bold tracking-[-0.025em] text-ink">Checking your email…</p>
      <p key={step} className="animate-rise-in mt-2 text-sm font-medium text-petrol-3">
        {SCAN_STEPS[step]?.label}
      </p>
      <ol className="mt-4 flex flex-wrap justify-center gap-2 text-xs" aria-label="Progress">
        {SCAN_STEPS.map((s, i) => (
          <li
            key={s.short}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium ring-1 transition-colors duration-300 ${
              i < step ? "bg-emerald-50 text-emerald-800 ring-emerald-100" : i === step ? "bg-petrol text-white ring-petrol" : "bg-white text-faint ring-line"
            }`}
          >
            {i < step && <Icon name="check" className="h-3 w-3" />}
            {s.short}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">This usually takes 5 to 10 seconds.</p>
    </div>
  );
}
