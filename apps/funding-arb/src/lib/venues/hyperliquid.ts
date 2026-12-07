import { demoBook, demoFundingHistory, DEMO_MARKETS, type FundingPoint, type Level } from "@/shared/pacifica";
import { hashSeed, n, postJson, rng, withFallback, type Sourced } from "@/shared/http";
import { env } from "../env";
import { toHourly } from "../funding";
import type { MarketSnapshot, OrderBook } from "../types";

/** Hyperliquid pays funding hourly; `funding` in metaAndAssetCtxs is the hourly rate. */
export const HL_INTERVAL_HOURS = 1;

interface AssetCtx {
  funding: string;
  markPx: string;
  openInterest: string;
  dayNtlVlm: string;
}
type MetaAndCtxs = [{ universe: { name: string; isDelisted?: boolean }[] }, AssetCtx[]];

export function demoHlMarkets(): MarketSnapshot[] {
  const r = rng(hashSeed("hl") ^ Math.floor(Date.now() / 60_000));
  return Object.entries(DEMO_MARKETS)
    .filter(([s]) => s !== "PUMP" || r() > 0.2)
    .map(([symbol, px]) => ({
      venue: "hyperliquid" as const,
      symbol,
      markPx: px * (1 + (r() - 0.5) * 0.002),
      fundingHourly: (r() - 0.35) * 0.00006,
      fundingIntervalHours: HL_INTERVAL_HOURS,
      openInterestUsd: 2e7 + r() * 5e8,
      volume24hUsd: 5e7 + r() * 2e9,
      ts: Date.now(),
    }));
}

export async function hyperliquidMarkets(): Promise<Sourced<MarketSnapshot[]>> {
  return withFallback(async () => {
    const [meta, ctxs] = await postJson<MetaAndCtxs>(env().HYPERLIQUID_API_URL, { type: "metaAndAssetCtxs" }, { revalidate: 30 });
    const ts = Date.now();
    return meta.universe
      .map((u, i): MarketSnapshot | null => {
        const c = ctxs[i];
        if (!c || u.isDelisted) return null;
        const mark = n(c.markPx);
        return {
          venue: "hyperliquid",
          symbol: u.name.toUpperCase(),
          markPx: mark,
          fundingHourly: toHourly(n(c.funding), HL_INTERVAL_HOURS),
          fundingIntervalHours: HL_INTERVAL_HOURS,
          openInterestUsd: n(c.openInterest) * mark,
          volume24hUsd: n(c.dayNtlVlm),
          ts,
        };
      })
      .filter((x): x is MarketSnapshot => !!x);
  }, demoHlMarkets);
}

interface L2Book {
  time: number;
  levels: [{ px: string; sz: string }[], { px: string; sz: string }[]];
}

export async function hyperliquidBook(symbol: string, markPx?: number): Promise<Sourced<OrderBook>> {
  return withFallback(
    async () => {
      const b = await postJson<L2Book>(env().HYPERLIQUID_API_URL, { type: "l2Book", coin: symbol }, { revalidate: 15 });
      const map = (lv: { px: string; sz: string }[]) => lv.map((l) => [n(l.px), n(l.sz)] as Level);
      return { venue: "hyperliquid" as const, symbol, bids: map(b.levels[0]), asks: map(b.levels[1]), ts: b.time };
    },
    () => ({ venue: "hyperliquid" as const, ...demoBook(symbol, markPx) }),
  );
}

interface HlFunding {
  fundingRate: string;
  time: number;
}

export async function hyperliquidFunding(symbol: string, hours: number): Promise<Sourced<FundingPoint[]>> {
  return withFallback(
    async () => {
      const rows = await postJson<HlFunding[]>(
        env().HYPERLIQUID_API_URL,
        { type: "fundingHistory", coin: symbol, startTime: Date.now() - hours * 3_600_000 },
        { revalidate: 300 },
      );
      return rows.map((x) => ({ ts: x.time, rate: toHourly(n(x.fundingRate), HL_INTERVAL_HOURS) }));
    },
    () => demoFundingHistory(symbol, hours, 0.000013, "hl"),
  );
}
