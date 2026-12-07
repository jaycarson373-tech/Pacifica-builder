import type { PacificaTrade } from "@/shared/pacifica";
import type { Score } from "./types";

/** Buy-side fills: open_long and close_short. Sell-side: open_short and close_long. */
export const isBuy = (side: PacificaTrade["side"]) => side === "open_long" || side === "close_short";

/**
 * Keep only fills inside [start, end] that carry our builder code.
 * When we query Pacifica with builder_code=..., rows may omit the field; those are kept.
 * Rows that state a different code are always dropped.
 */
export function filterDuelTrades(trades: PacificaTrade[], o: { start: number; end: number; builderCode: string }) {
  const code = o.builderCode.toLowerCase();
  return trades.filter(
    (t) =>
      t.createdAt >= o.start &&
      t.createdAt <= o.end &&
      (t.builderCode === undefined || t.builderCode === null || t.builderCode.toLowerCase() === code),
  );
}

export interface ScoreOptions {
  /** Current mark prices for marking positions still open at the snapshot. */
  marks?: Record<string, number>;
  /** Account equity captured when the duel started. */
  startEquity?: number | null;
}

/**
 * Scores one player from their in-window builder-code fills.
 * PnL is recomputed from in-window opens only, so a position opened before the duel
 * cannot bank pre-duel gains inside it. Positions still open are marked to market.
 * ROI = net PnL / start equity; without equity, basis = max(volume / 10, $100) and is marked estimated.
 */
export function scorePlayer(trades: PacificaTrade[], o: ScoreOptions = {}): Score {
  const sorted = [...trades].sort((a, b) => a.createdAt - b.createdAt || a.historyId - b.historyId);
  const pos = new Map<string, { qty: number; avg: number }>(); // qty > 0 long, < 0 short
  let realized = 0;
  let fees = 0;
  let volume = 0;
  let closes = 0;
  let winningCloses = 0;

  for (const t of sorted) {
    const amt = Math.abs(t.amount);
    if (!Number.isFinite(amt) || !Number.isFinite(t.price) || amt === 0) continue;
    volume += amt * t.price;
    fees += Number.isFinite(t.fee) ? t.fee : 0;
    const p = pos.get(t.symbol) ?? { qty: 0, avg: 0 };

    if (t.side === "open_long") {
      const q = Math.max(p.qty, 0);
      p.avg = (p.avg * q + t.price * amt) / (q + amt);
      p.qty = q + amt;
    } else if (t.side === "open_short") {
      const q = Math.max(-p.qty, 0);
      p.avg = (p.avg * q + t.price * amt) / (q + amt);
      p.qty = -(q + amt);
    } else if (t.side === "close_long") {
      const matched = Math.min(amt, Math.max(p.qty, 0));
      if (matched > 0) {
        const pnl = matched * (t.price - p.avg);
        realized += pnl;
        closes++;
        if (pnl > 0) winningCloses++;
        p.qty -= matched;
      }
    } else if (t.side === "close_short") {
      const matched = Math.min(amt, Math.max(-p.qty, 0));
      if (matched > 0) {
        const pnl = matched * (p.avg - t.price);
        realized += pnl;
        closes++;
        if (pnl > 0) winningCloses++;
        p.qty += matched;
      }
    }
    if (Math.abs(p.qty) < 1e-12) p.qty = 0;
    pos.set(t.symbol, p);
  }

  let unrealized = 0;
  for (const [sym, p] of pos) {
    const mark = o.marks?.[sym];
    if (!p.qty || !mark || !Number.isFinite(mark)) continue;
    unrealized += p.qty > 0 ? p.qty * (mark - p.avg) : -p.qty * (p.avg - mark);
  }

  const netPnl = realized + unrealized - fees;
  const hasEquity = !!o.startEquity && o.startEquity > 0;
  const basis = hasEquity ? (o.startEquity as number) : Math.max(volume / 10, 100);
  return {
    trades: sorted.length,
    volumeUsd: volume,
    realizedPnl: realized,
    unrealizedPnl: unrealized,
    fees,
    netPnl,
    basis,
    basisKind: hasEquity ? "equity" : "estimated",
    roi: netPnl / basis,
    winRate: closes ? winningCloses / closes : null,
  };
}

export type Side = "creator" | "challenger";

/**
 * Highest ROI wins. A player under the minimum volume forfeits; both under it voids the duel.
 * Equal ROI (within 0.01 bps) falls back to net PnL, then a draw.
 */
export function decideWinner(a: Score, b: Score, minVolumeUsd: number): { winner: Side | null; outcome: "win" | "forfeit" | "draw" | "void" } {
  const aOk = a.volumeUsd >= minVolumeUsd;
  const bOk = b.volumeUsd >= minVolumeUsd;
  if (!aOk && !bOk) return { winner: null, outcome: "void" };
  if (!aOk) return { winner: "challenger", outcome: "forfeit" };
  if (!bOk) return { winner: "creator", outcome: "forfeit" };
  if (Math.abs(a.roi - b.roi) > 1e-6) return { winner: a.roi > b.roi ? "creator" : "challenger", outcome: "win" };
  if (Math.abs(a.netPnl - b.netPnl) > 1e-6) return { winner: a.netPnl > b.netPnl ? "creator" : "challenger", outcome: "win" };
  return { winner: null, outcome: "draw" };
}

export const POINTS = { win: 100, draw: 40, loss: 25, forfeitLoss: 0, void: 0 } as const;

export function awardPoints(outcome: ReturnType<typeof decideWinner>, side: Side): number {
  if (outcome.outcome === "void") return POINTS.void;
  if (outcome.outcome === "draw") return POINTS.draw;
  if (outcome.winner === side) return POINTS.win;
  return outcome.outcome === "forfeit" ? POINTS.forfeitLoss : POINTS.loss;
}

/** Parses "100000:1.1,1000000:1.25" into ascending tiers and picks the multiplier for a balance. */
export function parseBonusTiers(s: string): { min: number; mult: number }[] {
  return s
    .split(",")
    .map((p) => p.trim().split(":").map(Number))
    .filter(([min, mult]) => Number.isFinite(min) && Number.isFinite(mult) && mult >= 1)
    .map(([min, mult]) => ({ min, mult }))
    .sort((a, b) => a.min - b.min);
}

export function holderMultiplier(balance: number, tiers: { min: number; mult: number }[]): number {
  let m = 1;
  for (const t of tiers) if (balance >= t.min) m = t.mult;
  return m;
}
