import { demoBook, demoFundingHistory, DEMO_MARKETS, type FundingPoint, type Level } from "@/shared/pacifica";
import { getJson, hashSeed, n, rng, withFallback, type Sourced } from "@/shared/http";
import { env } from "../env";
import { toHourly } from "../funding";
import type { MarketSnapshot, OrderBook } from "../types";

// Field names follow Lighter's public REST API as used by community SDKs (unverified here: the
// sandbox blocks exchange APIs). LIGHTER_FUNDING_INTERVAL_HOURS lets you correct the interval
// without a code change if /funding-rates turns out to return an 8h-normalized rate.

interface FundingRate {
  market_id: number;
  exchange: string;
  symbol: string;
  rate: string | number;
}
interface Detail {
  market_id: number;
  symbol: string;
  last_trade_price: string | number;
  open_interest: string | number;
  daily_quote_token_volume: string | number;
}

const marketIds = new Map<string, number>();

export function demoLighterMarkets(): MarketSnapshot[] {
  const r = rng(hashSeed("lighter") ^ Math.floor(Date.now() / 60_000));
  const interval = env().LIGHTER_FUNDING_INTERVAL_HOURS;
  return Object.entries(DEMO_MARKETS)
    .filter(([s]) => !["FARTCOIN", "AVAX"].includes(s))
    .map(([symbol, px]) => ({
      venue: "lighter" as const,
      symbol,
      markPx: px * (1 + (r() - 0.5) * 0.003),
      fundingHourly: (r() - 0.5) * 0.00009,
      fundingIntervalHours: interval,
      openInterestUsd: 5e6 + r() * 2e8,
      volume24hUsd: 2e7 + r() * 8e8,
      ts: Date.now(),
    }));
}

export async function lighterMarkets(): Promise<Sourced<MarketSnapshot[]>> {
  const e = env();
  return withFallback(async () => {
    const [fr, det] = await Promise.all([
      getJson<{ funding_rates: FundingRate[] }>(`${e.LIGHTER_API_URL}/funding-rates`, { revalidate: 30 }),
      getJson<{ order_book_details: Detail[] }>(`${e.LIGHTER_API_URL}/orderBookDetails`, { revalidate: 30 }),
    ]);
    // The endpoint also echoes other exchanges' rates; keep Lighter's own.
    const rates = new Map(fr.funding_rates.filter((r) => r.exchange === "lighter").map((r) => [r.market_id, n(r.rate)]));
    const ts = Date.now();
    return det.order_book_details
      .filter((d) => rates.has(d.market_id))
      .map((d): MarketSnapshot => {
        marketIds.set(d.symbol.toUpperCase(), d.market_id);
        const px = n(d.last_trade_price);
        return {
          venue: "lighter",
          symbol: d.symbol.toUpperCase(),
          markPx: px,
          fundingHourly: toHourly(rates.get(d.market_id)!, e.LIGHTER_FUNDING_INTERVAL_HOURS),
          fundingIntervalHours: e.LIGHTER_FUNDING_INTERVAL_HOURS,
          openInterestUsd: n(d.open_interest) * px,
          volume24hUsd: n(d.daily_quote_token_volume),
          ts,
        };
      });
  }, demoLighterMarkets);
}

interface BookOrder {
  price: string;
  remaining_base_amount: string;
}

export async function lighterBook(symbol: string, markPx?: number): Promise<Sourced<OrderBook>> {
  return withFallback(
    async () => {
      const id = marketIds.get(symbol);
      if (id === undefined) throw new Error(`lighter: no market id for ${symbol}`);
      const r = await getJson<{ bids: BookOrder[]; asks: BookOrder[] }>(
        `${env().LIGHTER_API_URL}/orderBookOrders?market_id=${id}&limit=50`,
        { revalidate: 15 },
      );
      const map = (lv: BookOrder[]) => lv.map((l) => [n(l.price), n(l.remaining_base_amount)] as Level);
      return { venue: "lighter" as const, symbol, bids: map(r.bids), asks: map(r.asks), ts: Date.now() };
    },
    () => ({ venue: "lighter" as const, ...demoBook(symbol, markPx) }),
  );
}

interface LighterFunding {
  timestamp: number;
  rate: string | number;
}

export async function lighterFunding(symbol: string, hours: number): Promise<Sourced<FundingPoint[]>> {
  const e = env();
  return withFallback(
    async () => {
      const id = marketIds.get(symbol);
      if (id === undefined) throw new Error(`lighter: no market id for ${symbol}`);
      const end = Math.floor(Date.now() / 1000);
      const r = await getJson<{ fundings: LighterFunding[] }>(
        `${e.LIGHTER_API_URL}/fundings?market_id=${id}&resolution=1h&start_timestamp=${end - hours * 3600}&end_timestamp=${end}&count_back=${hours}`,
        { revalidate: 300 },
      );
      return r.fundings.map((f) => ({
        ts: f.timestamp < 1e12 ? f.timestamp * 1000 : f.timestamp,
        rate: toHourly(n(f.rate), e.LIGHTER_FUNDING_INTERVAL_HOURS),
      }));
    },
    () => demoFundingHistory(symbol, hours, 0.000004, "lighter"),
  );
}

export { DEMO_MARKETS };
