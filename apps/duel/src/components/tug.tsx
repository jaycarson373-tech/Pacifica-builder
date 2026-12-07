/**
 * The duel's signature element: a rope between Port (creator, red) and Starboard (challenger, green).
 * The knot slides toward whoever has the higher ROI.
 */
export function Tug({ a, b, size = "lg", labels }: { a: number | null; b: number | null; size?: "sm" | "lg"; labels?: [string, string] }) {
  let pos = 50;
  if (a !== null && b !== null && Number.isFinite(a) && Number.isFinite(b)) {
    const d = a - b;
    const scale = Math.max(Math.abs(a) + Math.abs(b), 0.02);
    pos = 50 - Math.max(-1, Math.min(1, d / scale)) * 42; // creator ahead -> knot moves left (port side)
  }
  const h = size === "lg" ? "h-2.5" : "h-1.5";
  const knot = size === "lg" ? "h-6 w-6 border-[3px]" : "h-3.5 w-3.5 border-2";
  const desc =
    a === null || b === null ? "Waiting for both players" : Math.abs(a - b) < 1e-9 ? "Level" : a > b ? "Port side leads" : "Starboard side leads";
  return (
    <div className="w-full" role="img" aria-label={desc}>
      <div className="relative flex items-center">
        <div className={`${h} flex-1 rounded-l-full bg-port`} style={{ flexGrow: pos }} />
        <div className={`${h} flex-1 rounded-r-full bg-starboard`} style={{ flexGrow: 100 - pos }} />
        <span
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-ink bg-surface transition-[left] duration-700 ${knot}`}
          style={{ left: `${pos}%` }}
          aria-hidden="true"
        />
      </div>
      {labels && (
        <div className="mt-2 flex justify-between text-xs font-semibold text-ink-2">
          <span>{labels[0]}</span>
          <span>{labels[1]}</span>
        </div>
      )}
    </div>
  );
}
