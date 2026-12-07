export const pct = (x: number, d = 2) => (Number.isFinite(x) ? `${(x * 100).toFixed(d)}%` : "n/a");
export const signedPct = (x: number, d = 2) => (Number.isFinite(x) ? `${x >= 0 ? "+" : ""}${(x * 100).toFixed(d)}%` : "n/a");
export const bps = (x: number, d = 1) => (Number.isFinite(x) ? `${(x * 1e4).toFixed(d)} bps` : "n/a");
export const usd = (x: number, d = 0) =>
  Number.isFinite(x) ? `${x < 0 ? "-" : ""}$${Math.abs(x).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d })}` : "n/a";
export const compactUsd = (x: number) =>
  Number.isFinite(x) ? `$${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(x)}` : "n/a";
export const hours = (h: number) => (!Number.isFinite(h) ? "never" : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);
