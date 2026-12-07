import "server-only";
import { db } from "./db";
import { TIMEFRAMES, type SignalState, type SymbolSignals, type Timeframe, type TvAlert, normalizeSymbol } from "./fsvzo";

const g = globalThis as unknown as { __fsvzo?: Map<string, SymbolSignals>; __fsvzoSeeded?: boolean };

/** Demo matrix so the page shows the idea with zero setup. Cleared by the first real alert. */
function seed(): Map<string, SymbolSignals> {
  const now = Date.now();
  const mk = (pattern: string): SymbolSignals =>
    Object.fromEntries(
      TIMEFRAMES.map((tf, i) => {
        const c = pattern[i];
        return [tf, { signal: c === "L" ? "long" : c === "S" ? "short" : "flat", ts: now - 30_000 } satisfies SignalState];
      }),
    );
  return new Map([
    ["BTC", mk("LLSLLLLLLF")],
    ["ETH", mk("SSSFLLSSSS")],
    ["SOL", mk("LLLLLLLLSL")],
  ]);
}

function mem() {
  if (!g.__fsvzo) {
    g.__fsvzo = seed();
    g.__fsvzoSeeded = true;
  }
  return g.__fsvzo;
}

export async function ingest(a: TvAlert): Promise<string> {
  const symbol = normalizeSymbol(a.symbol);
  const d = db();
  if (d) {
    const { error } = await d
      .from("fsvzo_signals")
      .upsert({ symbol, timeframe: a.timeframe, signal: a.signal, price: a.price ?? null, indicator: a.indicator, received_at: new Date().toISOString() }, { onConflict: "symbol,timeframe" });
    if (error) throw new Error(error.message);
    return symbol;
  }
  const m = mem();
  if (g.__fsvzoSeeded) {
    m.clear();
    g.__fsvzoSeeded = false;
  }
  const s = m.get(symbol) ?? {};
  s[a.timeframe] = { signal: a.signal, price: a.price, ts: Date.now() };
  m.set(symbol, s);
  return symbol;
}

export async function allSignals(): Promise<{ data: Map<string, SymbolSignals>; demo: boolean; store: "supabase" | "memory" }> {
  const d = db();
  if (d) {
    const { data, error } = await d.from("fsvzo_signals").select("symbol,timeframe,signal,price,received_at");
    if (error) throw new Error(error.message);
    const m = new Map<string, SymbolSignals>();
    for (const r of data as { symbol: string; timeframe: Timeframe; signal: SignalState["signal"]; price: number | null; received_at: string }[]) {
      const s = m.get(r.symbol) ?? {};
      s[r.timeframe] = { signal: r.signal, price: r.price ?? undefined, ts: Date.parse(r.received_at) };
      m.set(r.symbol, s);
    }
    return { data: m, demo: false, store: "supabase" };
  }
  const m = mem();
  return { data: m, demo: !!g.__fsvzoSeeded, store: "memory" };
}
