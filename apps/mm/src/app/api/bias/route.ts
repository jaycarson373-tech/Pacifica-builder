import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchCandles, fetchPrices } from "@/shared/pacifica";
import { marketStats, suggestBias } from "@/lib/bias";
import { env } from "@/lib/env";
import { confluence, isStale, normalizeSymbol, TIMEFRAMES } from "@/lib/fsvzo";
import { allSignals } from "@/lib/signals";

export const dynamic = "force-dynamic";

const Body = z.object({ symbol: z.string().regex(/^[A-Za-z0-9]{1,20}$/) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "symbol required" }, { status: 400 });
  const symbol = normalizeSymbol(parsed.data.symbol);
  const now = Date.now();
  const stale = env().FSVZO_STALE_BARS;
  const [{ data }, candles, prices] = await Promise.all([allSignals(), fetchCandles(symbol, 240), fetchPrices(30)]);
  const sig = data.get(symbol) ?? {};
  const s = marketStats(candles.data);
  const suggestion = await suggestBias({
    symbol,
    confluence: confluence(sig, now, stale),
    signals: Object.fromEntries(TIMEFRAMES.map((tf) => [tf, sig[tf] && !isStale(tf, sig[tf]!, now, stale) ? sig[tf]!.signal : null])),
    ...s,
    fundingHourly: prices.data.find((p) => p.symbol === symbol)?.funding ?? 0,
    dataIsDemo: !candles.live || !prices.live,
  });
  return NextResponse.json({ symbol, suggestion, demo: !candles.live || !prices.live });
}
