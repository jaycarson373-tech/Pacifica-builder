import { z } from "zod";

export const TIMEFRAMES = ["1m", "3m", "5m", "15m", "30m", "45m", "1h", "2h", "3h", "4h"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];
export const TF_MINUTES: Record<Timeframe, number> = { "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30, "45m": 45, "1h": 60, "2h": 120, "3h": 180, "4h": 240 };

/** Longer timeframes weigh more: sqrt(minutes). 4h counts ~15x a 1m signal. */
export const DEFAULT_WEIGHTS: Record<Timeframe, number> = Object.fromEntries(TIMEFRAMES.map((tf) => [tf, Math.sqrt(TF_MINUTES[tf])])) as Record<Timeframe, number>;

/** Accepts TradingView's interval strings too ("1", "60", "240", "1H"). */
const tfAlias = (v: unknown) => {
  const s = String(v).trim();
  const byMin: Record<string, Timeframe> = { "1": "1m", "3": "3m", "5": "5m", "15": "15m", "30": "30m", "45": "45m", "60": "1h", "120": "2h", "180": "3h", "240": "4h" };
  return byMin[s] ?? s.toLowerCase();
};

/**
 * TradingView alert body. One alert per symbol x timeframe:
 * {"secret":"<TV_WEBHOOK_SECRET>","symbol":"{{ticker}}","timeframe":"{{interval}}","signal":"long","price":{{close}}}
 */
export const TvAlert = z.object({
  secret: z.string().optional(),
  symbol: z.string().min(1).max(40),
  timeframe: z.preprocess(tfAlias, z.enum(TIMEFRAMES)),
  signal: z.preprocess((v) => String(v).toLowerCase(), z.enum(["long", "short", "flat"])),
  price: z.coerce.number().positive().optional(),
  indicator: z.string().max(24).default("FSVZO"),
});
export type TvAlert = z.infer<typeof TvAlert>;

export interface SignalState {
  signal: "long" | "short" | "flat";
  price?: number;
  ts: number;
}
export type SymbolSignals = Partial<Record<Timeframe, SignalState>>;

/** "BINANCE:BTCUSDT.P" / "BTCUSDT" / "BTC-PERP" -> "BTC". */
export function normalizeSymbol(raw: string): string {
  const s = raw.toUpperCase().split(":").pop()!.replace(/\.P$/, "");
  return s.replace(/[-_/]?(PERP|USDT|USDC|USD)$/, "").replace(/[-_/]$/, "");
}

export const isStale = (tf: Timeframe, s: SignalState, now: number, staleBars: number) => now - s.ts > TF_MINUTES[tf] * 60_000 * staleBars;

/** Weighted vote across fresh timeframes: -1 (all short) .. +1 (all long). coverage = fresh weight / total weight. */
export function confluence(sig: SymbolSignals, now = Date.now(), staleBars = 3, weights = DEFAULT_WEIGHTS) {
  let num = 0;
  let den = 0;
  let total = 0;
  for (const tf of TIMEFRAMES) {
    total += weights[tf];
    const s = sig[tf];
    if (!s || isStale(tf, s, now, staleBars)) continue;
    num += (s.signal === "long" ? 1 : s.signal === "short" ? -1 : 0) * weights[tf];
    den += weights[tf];
  }
  return { score: den ? num / den : 0, coverage: total ? den / total : 0 };
}
