import { fetchBook, fetchFundingHistory, fetchPrices, type FundingPoint } from "@/shared/pacifica";
import type { Sourced } from "@/shared/http";
import { normalizeSymbol, toHourly } from "../funding";
import type { MarketSnapshot, OrderBook } from "../types";

/** Pacifica settles funding every hour; `funding` on /info/prices is the hourly rate. */
export const PACIFICA_INTERVAL_HOURS = 1;

export async function pacificaMarkets(): Promise<Sourced<MarketSnapshot[]>> {
  const r = await fetchPrices(30);
  return {
    ...r,
    data: r.data.map((p) => ({
      venue: "pacifica",
      symbol: normalizeSymbol(p.symbol),
      markPx: p.mark,
      fundingHourly: toHourly(p.funding, PACIFICA_INTERVAL_HOURS),
      fundingIntervalHours: PACIFICA_INTERVAL_HOURS,
      openInterestUsd: p.openInterestBase * p.mark,
      volume24hUsd: p.volume24hUsd,
      ts: p.ts,
    })),
  };
}

export async function pacificaBook(symbol: string): Promise<Sourced<OrderBook>> {
  const r = await fetchBook(symbol, 15);
  return { ...r, data: { venue: "pacifica", ...r.data } };
}

export async function pacificaFunding(symbol: string, hours: number): Promise<Sourced<FundingPoint[]>> {
  const r = await fetchFundingHistory(symbol, hours);
  return { ...r, data: r.data.map((x) => ({ ts: x.ts, rate: toHourly(x.rate, PACIFICA_INTERVAL_HOURS) })) };
}
