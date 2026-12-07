import type { Book, Candle } from "@/shared/pacifica";

export interface MMParams {
  halfSpreadBps: number;
  /** Quote shift at 100% of max inventory (bps). Long inventory shifts quotes down. */
  inventorySkewBps: number;
  /** Quote shift per unit of FSVZO confluence (-1..1), bps. Bullish shifts quotes up. */
  fsvzoBiasBps: number;
  quoteSizeUsd: number;
  maxInventoryUsd: number;
}

export const DEFAULT_PARAMS: MMParams = {
  halfSpreadBps: 4,
  inventorySkewBps: 6,
  fsvzoBiasBps: 3,
  quoteSizeUsd: 1_000,
  maxInventoryUsd: 5_000,
};

export interface Quotes {
  bidPx: number;
  askPx: number;
  bidSize: number; // base units
  askSize: number;
  fairPx: number;
  shiftBps: number;
}

/**
 * Inventory-aware two-sided quotes around mid. Never quotes through the touch (post-only).
 * Stops adding to a side once |inventory| reaches the max. Adapted from the perpsdesk worker.
 */
export function computeQuotes(bestBid: number, bestAsk: number, inventoryBase: number, p: MMParams, fsvzoScore = 0): Quotes | null {
  if (!(bestBid > 0) || !(bestAsk > bestBid)) return null;
  const mid = (bestBid + bestAsk) / 2;
  const maxInvBase = p.maxInventoryUsd / mid;
  const invRatio = maxInvBase > 0 ? Math.max(-1, Math.min(1, inventoryBase / maxInvBase)) : 0;
  const score = Math.max(-1, Math.min(1, fsvzoScore));
  const shiftBps = -invRatio * p.inventorySkewBps + score * p.fsvzoBiasBps;
  const fair = mid * (1 + shiftBps / 1e4);
  const bidPx = Math.min(fair * (1 - p.halfSpreadBps / 1e4), bestAsk * (1 - 1e-6));
  const askPx = Math.max(fair * (1 + p.halfSpreadBps / 1e4), bestBid * (1 + 1e-6));
  const size = p.quoteSizeUsd / mid;
  return {
    bidPx,
    askPx,
    bidSize: inventoryBase >= maxInvBase - 1e-12 ? 0 : size,
    askSize: inventoryBase <= -maxInvBase + 1e-12 ? 0 : size,
    fairPx: fair,
    shiftBps,
  };
}

export interface SimFees {
  makerFee: number; // fraction of notional; may be negative for rebates
  builderFee: number; // our builder fee, charged on every fill
}

export interface SimPoint {
  t: number;
  mid: number;
  equity: number;
  inventoryUsd: number;
}

export interface SimResult {
  fills: number;
  buys: number;
  sells: number;
  volumeUsd: number;
  feesUsd: number;
  grossPnlUsd: number; // before fees, includes inventory mark
  netPnlUsd: number;
  spreadCaptureUsd: number;
  maxAbsInventoryUsd: number;
  endInventoryUsd: number;
  netPer1mUsd: number; // net PnL per $1M traded
  feesPer1mUsd: number;
  points: SimPoint[];
}

/**
 * Replays 1-minute candles against our quotes. The market's own half-spread comes from the live
 * book (relative), quotes are recomputed at each candle open, and a resting quote fills when the
 * candle trades through it: low <= bid buys, high >= ask sells. Fills are maker fills at our price.
 * Conservative on queue position (we assume we fill only when price trades through, never at touch).
 */
export function simulate(candles: Candle[], book: Pick<Book, "bids" | "asks">, p: MMParams, fees: SimFees, fsvzoScore = 0): SimResult {
  const bb = book.bids[0]?.[0];
  const ba = book.asks[0]?.[0];
  const marketHalf = bb && ba && ba > bb ? (ba - bb) / (ba + bb) : 0.00005;
  const feeRate = fees.makerFee + fees.builderFee;

  let cash = 0;
  let inv = 0;
  let volume = 0;
  let feesUsd = 0;
  let buys = 0;
  let sells = 0;
  let spreadCapture = 0;
  let maxAbsInv = 0;
  const points: SimPoint[] = [];

  for (const c of candles) {
    const mid = c.o;
    const q = computeQuotes(mid * (1 - marketHalf), mid * (1 + marketHalf), inv, p, fsvzoScore);
    if (q) {
      if (q.bidSize > 0 && c.l <= q.bidPx) {
        const notional = q.bidSize * q.bidPx;
        cash -= notional + notional * feeRate;
        inv += q.bidSize;
        volume += notional;
        feesUsd += notional * feeRate;
        spreadCapture += q.bidSize * (mid - q.bidPx);
        buys++;
      }
      if (q.askSize > 0 && c.h >= q.askPx) {
        const notional = q.askSize * q.askPx;
        cash += notional - notional * feeRate;
        inv -= q.askSize;
        volume += notional;
        feesUsd += notional * feeRate;
        spreadCapture += q.askSize * (q.askPx - mid);
        sells++;
      }
    }
    maxAbsInv = Math.max(maxAbsInv, Math.abs(inv * c.c));
    points.push({ t: c.t, mid: c.c, equity: cash + inv * c.c, inventoryUsd: inv * c.c });
  }

  const last = candles[candles.length - 1];
  const net = last ? cash + inv * last.c : 0;
  return {
    fills: buys + sells,
    buys,
    sells,
    volumeUsd: volume,
    feesUsd,
    grossPnlUsd: net + feesUsd,
    netPnlUsd: net,
    spreadCaptureUsd: spreadCapture,
    maxAbsInventoryUsd: maxAbsInv,
    endInventoryUsd: last ? inv * last.c : 0,
    netPer1mUsd: volume ? (net / volume) * 1e6 : 0,
    feesPer1mUsd: volume ? (feesUsd / volume) * 1e6 : 0,
    points,
  };
}

/** Fee cost of trading $1M on Pacifica through our builder code, by order type. */
export function costPer1m(fees: { maker: number; taker: number; builder: number }) {
  return {
    maker: (fees.maker + fees.builder) * 1e6,
    taker: (fees.taker + fees.builder) * 1e6,
    builderShare: fees.builder * 1e6,
  };
}
