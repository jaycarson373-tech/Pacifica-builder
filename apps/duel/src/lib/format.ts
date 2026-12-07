export const usd = (x: number, d = 2) =>
  Number.isFinite(x) ? `${x < 0 ? "-" : ""}$${Math.abs(x).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d })}` : "n/a";
export const signedUsd = (x: number, d = 2) => (Number.isFinite(x) && x > 0 ? "+" : "") + usd(x, d);
export const signedPct = (x: number, d = 2) => (Number.isFinite(x) ? `${x >= 0 ? "+" : ""}${(x * 100).toFixed(d)}%` : "n/a");
export const compact = (x: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(x);
export const short = (a: string) => (a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);
export function remaining(ms: number) {
  if (ms <= 0) return "ended";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h ${m}m left`;
}
