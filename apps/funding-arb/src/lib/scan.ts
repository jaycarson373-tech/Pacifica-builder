import { roundTripFrac, type ExecCost } from "./execCost";
import { HOURS_PER_YEAR } from "./funding";
import type { MarketSnapshot, VenueId } from "./types";

export interface ScanParams {
  holdHours: number;
  /** Taker fee per venue (Pacifica's includes our builder fee). */
  takerFee: Record<VenueId, number>;
  minNetApr: number;
  pointsMaxCostApr: number;
  /** Venues whose legs earn points (Pacifica). */
  pointsVenues: VenueId[];
  costs?: Map<string, ExecCost>; // key `${venue}:${symbol}`
}

export interface Opportunity {
  id: string;
  symbol: string;
  shortVenue: VenueId; // higher funding: short here and receive
  longVenue: VenueId; // lower funding: long here
  shortFundingHourly: number;
  longFundingHourly: number;
  shortIntervalHours: number;
  longIntervalHours: number;
  spreadHourly: number;
  grossApr: number;
  feeCostFrac: number; // taker fees, open + close, both legs
  execCostFrac: number; // half-spread + slippage at size, open + close, both legs (0 when no book)
  costKnown: boolean;
  netApr: number; // over the hold period, annualized
  breakevenHours: number;
  basisBps: number; // short-leg mark premium over long leg
  minOiUsd: number;
  pointsEligible: boolean;
  mode: "profit" | "points" | null;
  flags: string[];
}

/**
 * Ranks every cross-venue funding spread for symbols listed on 2+ venues.
 * Inputs must already be per-hour (see funding.ts). Adapted from the perpsdesk worker scanner.
 */
export function scanFunding(markets: MarketSnapshot[], p: ScanParams): Opportunity[] {
  const bySymbol = new Map<string, MarketSnapshot[]>();
  for (const m of markets) {
    if (!Number.isFinite(m.fundingHourly) || !Number.isFinite(m.markPx) || m.markPx <= 0) continue;
    const arr = bySymbol.get(m.symbol) ?? [];
    arr.push(m);
    bySymbol.set(m.symbol, arr);
  }

  const out: Opportunity[] = [];
  for (const [symbol, ms] of bySymbol) {
    if (ms.length < 2) continue;
    for (const hi of ms) {
      for (const lo of ms) {
        if (hi.venue === lo.venue || hi.fundingHourly <= lo.fundingHourly) continue;
        const spreadHourly = hi.fundingHourly - lo.fundingHourly;
        const feeCostFrac = 2 * ((p.takerFee[hi.venue] ?? 0.0005) + (p.takerFee[lo.venue] ?? 0.0005));
        const ch = p.costs?.get(`${hi.venue}:${symbol}`);
        const cl = p.costs?.get(`${lo.venue}:${symbol}`);
        const execCostFrac = roundTripFrac(ch) + roundTripFrac(cl);
        const totalCost = feeCostFrac + execCostFrac;

        const flags: string[] = [];
        if ((ch && !ch.fillable) || (cl && !cl.fillable)) flags.push("thin book at size");
        if (hi.fundingIntervalHours !== lo.fundingIntervalHours)
          flags.push(`mixed intervals ${hi.fundingIntervalHours}h/${lo.fundingIntervalHours}h`);
        const basisBps = ((hi.markPx - lo.markPx) / lo.markPx) * 1e4;
        if (Math.abs(basisBps) > 50) flags.push("large basis");

        const pointsEligible = p.pointsVenues.includes(hi.venue) || p.pointsVenues.includes(lo.venue);
        const netApr = (spreadHourly * p.holdHours - totalCost) * (HOURS_PER_YEAR / p.holdHours);
        const o: Opportunity = {
          id: `${symbol}:${hi.venue}:${lo.venue}`,
          symbol,
          shortVenue: hi.venue,
          longVenue: lo.venue,
          shortFundingHourly: hi.fundingHourly,
          longFundingHourly: lo.fundingHourly,
          shortIntervalHours: hi.fundingIntervalHours,
          longIntervalHours: lo.fundingIntervalHours,
          spreadHourly,
          grossApr: spreadHourly * HOURS_PER_YEAR,
          feeCostFrac,
          execCostFrac,
          costKnown: !!(ch && cl),
          netApr,
          breakevenHours: spreadHourly > 0 ? totalCost / spreadHourly : Infinity,
          basisBps,
          minOiUsd: Math.min(hi.openInterestUsd ?? Infinity, lo.openInterestUsd ?? Infinity),
          pointsEligible,
          mode: null,
          flags,
        };
        o.mode = classify(o, p);
        out.push(o);
      }
    }
  }
  return out.sort((a, b) => b.netApr - a.netApr);
}

export function classify(o: Opportunity, p: Pick<ScanParams, "minNetApr" | "pointsMaxCostApr">): Opportunity["mode"] {
  if (o.flags.includes("thin book at size") || o.basisBps <= -15) return null;
  if (o.netApr >= p.minNetApr) return "profit";
  if (o.pointsEligible && o.netApr >= -p.pointsMaxCostApr) return "points";
  return null;
}

/** Position calculator: what one pair does for a given size and hold. */
export function projectPosition(
  o: Pick<Opportunity, "spreadHourly" | "feeCostFrac" | "execCostFrac">,
  notionalUsd: number,
  holdHours: number,
) {
  const fundingUsd = notionalUsd * o.spreadHourly * holdHours;
  const feesUsd = notionalUsd * o.feeCostFrac;
  const execUsd = notionalUsd * o.execCostFrac;
  const netUsd = fundingUsd - feesUsd - execUsd;
  return {
    fundingUsd,
    feesUsd,
    execUsd,
    netUsd,
    netApr: holdHours > 0 ? (netUsd / notionalUsd) * (HOURS_PER_YEAR / holdHours) : 0,
    breakevenHours: o.spreadHourly > 0 ? (o.feeCostFrac + o.execCostFrac) / o.spreadHourly : Infinity,
    /** Both legs are margined separately: notional per leg / leverage, times two. */
    marginAt: (leverage: number) => (2 * notionalUsd) / Math.max(1, leverage),
  };
}
