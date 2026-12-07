import "server-only";
import type { FundingPoint } from "@/shared/pacifica";
import { env } from "./env";
import { execCost, type ExecCost } from "./execCost";
import { scanFunding, type Opportunity, type ScanParams } from "./scan";
import type { MarketSnapshot, OrderBook, VenueId, VenueStatus } from "./types";
import { pacificaBook, pacificaFunding, pacificaMarkets } from "./venues/pacifica";
import { hyperliquidBook, hyperliquidFunding, hyperliquidMarkets } from "./venues/hyperliquid";
import { lighterBook, lighterFunding, lighterMarkets } from "./venues/lighter";

export interface ScanResult {
  opportunities: Opportunity[];
  venues: VenueStatus[];
  params: { notionalUsd: number; holdHours: number; takerFee: Record<VenueId, number>; builderCode: string; builderFeeRate: number };
  booksPriced: number;
  generatedAt: number;
}

export function scanParams(holdHours: number): ScanParams {
  const e = env();
  return {
    holdHours,
    takerFee: {
      pacifica: e.PACIFICA_TAKER_FEE + e.BUILDER_FEE_RATE, // our builder fee rides on the Pacifica leg
      hyperliquid: e.HYPERLIQUID_TAKER_FEE,
      lighter: e.LIGHTER_TAKER_FEE,
    },
    minNetApr: e.MIN_NET_APR,
    pointsMaxCostApr: e.POINTS_MAX_COST_APR,
    pointsVenues: ["pacifica"],
  };
}

const bookFns: Record<VenueId, (s: string, px?: number) => Promise<{ data: OrderBook; live: boolean }>> = {
  pacifica: (s) => pacificaBook(s),
  hyperliquid: hyperliquidBook,
  lighter: lighterBook,
};

/** Markets from all three venues (each falls back to demo on its own), then cost the top pairs from live books. */
export async function loadScan(notionalUsd: number, holdHours: number, topN = 12): Promise<ScanResult> {
  const e = env();
  const [pac, hl, lt] = await Promise.all([pacificaMarkets(), hyperliquidMarkets(), lighterMarkets()]);
  const venues: VenueStatus[] = [
    { venue: "pacifica", live: pac.live, reason: pac.reason, markets: pac.data.length },
    { venue: "hyperliquid", live: hl.live, reason: hl.reason, markets: hl.data.length },
    { venue: "lighter", live: lt.live, reason: lt.reason, markets: lt.data.length },
  ];
  const markets: MarketSnapshot[] = [...pac.data, ...hl.data, ...lt.data];
  const params = scanParams(holdHours);

  // First pass without books to pick which pairs deserve a book walk.
  const first = scanFunding(markets, params);
  const legs = new Map<string, { venue: VenueId; symbol: string; px: number }>();
  for (const o of first.slice(0, topN)) {
    for (const v of [o.shortVenue, o.longVenue]) {
      const m = markets.find((x) => x.venue === v && x.symbol === o.symbol);
      legs.set(`${v}:${o.symbol}`, { venue: v, symbol: o.symbol, px: m?.markPx ?? 0 });
    }
  }
  const costs = new Map<string, ExecCost>();
  await Promise.all(
    [...legs.entries()].map(async ([k, l]) => {
      const b = await bookFns[l.venue](l.symbol, l.px);
      const c = execCost(b.data, notionalUsd);
      if (c) costs.set(k, c);
    }),
  );
  const opportunities = scanFunding(markets, { ...params, costs });
  return {
    opportunities,
    venues,
    params: { notionalUsd, holdHours, takerFee: params.takerFee, builderCode: e.BUILDER_CODE, builderFeeRate: e.BUILDER_FEE_RATE },
    booksPriced: costs.size,
    generatedAt: Date.now(),
  };
}

export interface HistorySeries {
  venue: VenueId;
  live: boolean;
  points: FundingPoint[];
}

export async function loadHistory(symbol: string, hours = 168): Promise<HistorySeries[]> {
  // Lighter needs its market-id map, which the markets call fills.
  await lighterMarkets();
  const [p, h, l] = await Promise.all([pacificaFunding(symbol, hours), hyperliquidFunding(symbol, hours), lighterFunding(symbol, hours)]);
  return [
    { venue: "pacifica", live: p.live, points: p.data },
    { venue: "hyperliquid", live: h.live, points: h.data },
    { venue: "lighter", live: l.live, points: l.data },
  ];
}
