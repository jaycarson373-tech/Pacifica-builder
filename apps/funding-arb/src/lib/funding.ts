/**
 * Funding normalization. Venues settle on different intervals (1h, 4h, 8h).
 * Every comparison in this app happens on a per-HOUR rate:
 * a 4h venue at -0.20% and a 1h venue at -0.05% pay the same (-0.05%/h); the spread is 0, not 0.15%.
 */
export const HOURS_PER_YEAR = 24 * 365;

export const toHourly = (rawRate: number, intervalHours: number) => rawRate / (intervalHours > 0 ? intervalHours : 1);
export const fromHourly = (hourly: number, intervalHours: number) => hourly * (intervalHours > 0 ? intervalHours : 1);
export const hourlyToApr = (hourly: number) => hourly * HOURS_PER_YEAR;
export const aprToHourly = (apr: number) => apr / HOURS_PER_YEAR;

/** Funding received (+) or paid (-) by a position over `hours`. Shorts receive positive funding. */
export function fundingPnl(notionalUsd: number, hourlyRate: number, hours: number, side: "long" | "short") {
  const sign = side === "short" ? 1 : -1;
  return sign * notionalUsd * hourlyRate * hours;
}

/** Normalize venue tickers ("BTC-PERP", "BTCUSDT", "BTC/USDC") to a base symbol. */
export function normalizeSymbol(raw: string): string {
  const s = raw.toUpperCase().split(":").pop()!.replace(/\.P$/, "");
  return s.replace(/[-_/]?(PERP|USDT|USDC|USD)$/, "").replace(/[-_/]$/, "");
}

/** Time-weighted mean hourly rate over [from, to] for a step series of hourly rates. */
export function twapHourly(points: { ts: number; rate: number }[], from: number, to: number): number | null {
  const pts = [...points].sort((a, b) => a.ts - b.ts);
  let acc = 0;
  let w = 0;
  for (let i = 0; i < pts.length; i++) {
    const start = Math.max(pts[i].ts, from);
    const end = Math.min(i + 1 < pts.length ? pts[i + 1].ts : to, to);
    if (end <= start) continue;
    acc += pts[i].rate * (end - start);
    w += end - start;
  }
  return w ? acc / w : null;
}
