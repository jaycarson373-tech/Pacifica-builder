import type { PacificaTrade } from "@/shared/pacifica";
import { isBuy } from "./score";

/** Registration-time check: the same account cannot take both sides. */
export function sameWallet(a: string, b: string) {
  return a.trim() === b.trim();
}

export interface AbuseFinding {
  code: "same_network" | "cross_trading" | "churn" | "low_volume" | "recorded";
  severity: "info" | "warn" | "block";
  message: string;
}

/**
 * Fills by A and B that look like they hit each other: same symbol, opposite direction,
 * within `windowMs`, size within 1% and price within 5 bps.
 */
export function crossTradeMatches(a: PacificaTrade[], b: PacificaTrade[], windowMs = 2_000) {
  const used = new Set<number>();
  let count = 0;
  let matchedUsd = 0;
  for (const ta of a) {
    for (let j = 0; j < b.length; j++) {
      if (used.has(j)) continue;
      const tb = b[j];
      if (tb.symbol !== ta.symbol || isBuy(tb.side) === isBuy(ta.side)) continue;
      if (Math.abs(tb.createdAt - ta.createdAt) > windowMs) continue;
      if (Math.abs(tb.amount - ta.amount) > 0.01 * Math.max(ta.amount, tb.amount)) continue;
      if (Math.abs(tb.price - ta.price) > 0.0005 * ta.price) continue;
      used.add(j);
      count++;
      matchedUsd += ta.amount * ta.price;
      break;
    }
  }
  return { count, matchedUsd };
}

/**
 * Round trips that open and close the same symbol within `maxHoldMs` and make less than
 * their fees back look like volume churn rather than trading.
 */
export function churnShare(trades: PacificaTrade[], maxHoldMs = 30_000) {
  const sorted = [...trades].sort((x, y) => x.createdAt - y.createdAt);
  const lastOpen = new Map<string, PacificaTrade>();
  let churnUsd = 0;
  let total = 0;
  for (const t of sorted) {
    const usd = Math.abs(t.amount * t.price);
    total += usd;
    if (t.side.startsWith("open")) {
      lastOpen.set(`${t.symbol}:${t.side === "open_long" ? "L" : "S"}`, t);
      continue;
    }
    const o = lastOpen.get(`${t.symbol}:${t.side === "close_long" ? "L" : "S"}`);
    if (!o || t.createdAt - o.createdAt > maxHoldMs) continue;
    const gross = t.side === "close_long" ? (t.price - o.price) * t.amount : (o.price - t.price) * t.amount;
    if (Math.abs(gross) <= (o.fee + t.fee) * 1.5) churnUsd += usd + Math.abs(o.amount * o.price);
  }
  return total ? Math.min(1, churnUsd / total) : 0;
}

export function reviewDuel(input: {
  creator: { ipHash?: string | null; trades: PacificaTrade[]; volumeUsd: number };
  challenger: { ipHash?: string | null; trades: PacificaTrade[]; volumeUsd: number };
  minVolumeUsd: number;
}): AbuseFinding[] {
  const out: AbuseFinding[] = [];
  const { creator: c, challenger: h } = input;
  if (c.ipHash && h.ipHash && c.ipHash === h.ipHash)
    out.push({ code: "same_network", severity: "warn", message: "Both players registered from the same network." });

  const x = crossTradeMatches(c.trades, h.trades);
  const smaller = Math.min(c.volumeUsd, h.volumeUsd) || 1;
  if (x.count >= 2 || x.matchedUsd / smaller > 0.2)
    out.push({
      code: "cross_trading",
      severity: x.matchedUsd / smaller > 0.5 ? "block" : "warn",
      message: `${x.count} fills look like the players traded against each other (${Math.round((x.matchedUsd / smaller) * 100)}% of the smaller volume).`,
    });

  for (const [who, p] of [
    ["Creator", c],
    ["Challenger", h],
  ] as const) {
    const share = churnShare(p.trades);
    if (share > 0.5) out.push({ code: "churn", severity: "warn", message: `${who}: ${Math.round(share * 100)}% of volume is sub-30s round trips that do not cover fees.` });
    if (p.volumeUsd < input.minVolumeUsd)
      out.push({ code: "low_volume", severity: "info", message: `${who} is under the $${input.minVolumeUsd.toLocaleString("en-US")} minimum volume.` });
  }
  return out;
}
