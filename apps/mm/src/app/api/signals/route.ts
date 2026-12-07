import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { confluence, isStale, TIMEFRAMES } from "@/lib/fsvzo";
import { allSignals } from "@/lib/signals";

export const dynamic = "force-dynamic";

export async function GET() {
  const now = Date.now();
  const stale = env().FSVZO_STALE_BARS;
  const { data, demo, store } = await allSignals();
  const rows = [...data.entries()].map(([symbol, sig]) => ({
    symbol,
    cells: Object.fromEntries(TIMEFRAMES.map((tf) => [tf, sig[tf] && !isStale(tf, sig[tf]!, now, stale) ? sig[tf]!.signal : null])),
    ...confluence(sig, now, stale),
  }));
  return NextResponse.json({ rows, demo, store, timeframes: TIMEFRAMES });
}
