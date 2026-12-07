import { describe, expect, it } from "vitest";
import type { Candle } from "@/shared/pacifica";
import { computeQuotes, costPer1m, DEFAULT_PARAMS, simulate } from "@/lib/mm";
import { confluence, normalizeSymbol, TvAlert, type SymbolSignals } from "@/lib/fsvzo";
import { agentKeypair, limitOrderData, message, signRequest } from "@/lib/sign";
import bs58 from "bs58";
import nacl from "tweetnacl";

describe("computeQuotes", () => {
  const p = { ...DEFAULT_PARAMS, halfSpreadBps: 10, inventorySkewBps: 20, fsvzoBiasBps: 10, quoteSizeUsd: 1000, maxInventoryUsd: 5000 };
  it("quotes symmetric around mid when flat", () => {
    const q = computeQuotes(99.99, 100.01, 0, p)!;
    expect(q.fairPx).toBeCloseTo(100, 9);
    expect(q.bidPx).toBeCloseTo(99.9, 9);
    expect(q.askPx).toBeCloseTo(100.1, 9);
    expect(q.bidSize).toBeCloseTo(10, 9);
  });
  it("skews down when long and up when bullish", () => {
    const long = computeQuotes(99.99, 100.01, 25, p)!; // 2500 USD = 50% of max
    expect(long.shiftBps).toBeCloseTo(-10, 9);
    const bull = computeQuotes(99.99, 100.01, 0, p, 1)!;
    expect(bull.shiftBps).toBeCloseTo(10, 9);
  });
  it("stops adding at max inventory and never crosses the touch", () => {
    const q = computeQuotes(99.99, 100.01, 50, p)!;
    expect(q.bidSize).toBe(0);
    expect(q.askSize).toBeGreaterThan(0);
    const tight = computeQuotes(99.99, 100.01, 0, { ...p, halfSpreadBps: 0.1 }, 1)!;
    expect(tight.bidPx).toBeLessThan(100.01);
    expect(tight.askPx).toBeGreaterThan(99.99);
  });
  it("rejects bad books", () => {
    expect(computeQuotes(0, 1, 0, p)).toBeNull();
    expect(computeQuotes(2, 1, 0, p)).toBeNull();
  });
});

describe("simulate", () => {
  const candle = (t: number, o: number, h: number, l: number, c: number): Candle => ({ t, o, h, l, c, v: 1 });
  const book = { bids: [[99.995, 1]] as [number, number][], asks: [[100.005, 1]] as [number, number][] };
  it("captures the spread on a range-bound tape and charges fees", () => {
    const candles = Array.from({ length: 10 }, (_, i) => candle(i, 100, 100.2, 99.8, 100));
    const r = simulate(candles, book, { ...DEFAULT_PARAMS, halfSpreadBps: 5, inventorySkewBps: 0, quoteSizeUsd: 1000 }, { makerFee: 0.00015, builderFee: 0.0002 });
    expect(r.buys).toBe(10);
    expect(r.sells).toBe(10);
    expect(r.endInventoryUsd).toBeCloseTo(0, 6);
    expect(r.spreadCaptureUsd).toBeGreaterThan(0);
    expect(r.feesUsd).toBeCloseTo(r.volumeUsd * 0.00035, 6);
    expect(r.netPnlUsd).toBeCloseTo(r.grossPnlUsd - r.feesUsd, 9);
    expect(r.netPer1mUsd).toBeCloseTo((r.netPnlUsd / r.volumeUsd) * 1e6, 6);
  });
  it("accumulates inventory and loses on a one-way tape", () => {
    const candles = Array.from({ length: 10 }, (_, i) => candle(i, 100 - i, 100 - i, 99 - i, 99 - i));
    const r = simulate(candles, book, { ...DEFAULT_PARAMS, halfSpreadBps: 5, inventorySkewBps: 0, maxInventoryUsd: 3000, quoteSizeUsd: 1000 }, { makerFee: 0, builderFee: 0 });
    expect(r.sells).toBe(0);
    // capped near max inventory (cap is in USD at the current price, so one extra fill can fit as price falls)
    expect(r.buys).toBeGreaterThanOrEqual(3);
    expect(r.buys).toBeLessThanOrEqual(4);
    expect(r.maxAbsInventoryUsd).toBeLessThan(4000);
    expect(r.netPnlUsd).toBeLessThan(0);
  });
  it("computes cost per $1M", () => {
    expect(costPer1m({ maker: 0.00015, taker: 0.0004, builder: 0.0002 })).toEqual({ maker: 350, taker: 600, builderShare: 200 });
  });
});

describe("FSVZO", () => {
  const now = 1_000_000_000;
  it("weights longer timeframes more and ignores stale ones", () => {
    const sig: SymbolSignals = { "1m": { signal: "short", ts: now }, "4h": { signal: "long", ts: now } };
    const c = confluence(sig, now, 3);
    const w1 = 1;
    const w4 = Math.sqrt(240);
    expect(c.score).toBeCloseTo((w4 - w1) / (w4 + w1), 9);
    const stale = confluence({ "1m": { signal: "long", ts: now - 10 * 60_000 } }, now, 3);
    expect(stale.coverage).toBe(0);
    expect(stale.score).toBe(0);
  });
  it("parses TradingView alerts with interval aliases", () => {
    const a = TvAlert.parse({ symbol: "BINANCE:SOLUSDT.P", timeframe: "240", signal: "LONG", price: "212.5" });
    expect(a.timeframe).toBe("4h");
    expect(a.signal).toBe("long");
    expect(a.price).toBe(212.5);
    expect(normalizeSymbol(a.symbol)).toBe("SOL");
    expect(TvAlert.safeParse({ symbol: "SOL", timeframe: "7m", signal: "long" }).success).toBe(false);
  });
});

describe("signing", () => {
  it("signs with an agent key and the signature verifies", () => {
    const kp = nacl.sign.keyPair();
    const secret = bs58.encode(kp.secretKey);
    const data = limitOrderData({ symbol: "BTC", side: "bid", price: "100000", amount: "0.1", clientOrderId: "c1", builderCode: "FATHOM" });
    const h = { type: "create_order", timestamp: 1, expiry_window: 5000 };
    const body = signRequest("ACCOUNT", secret, h, data) as ReturnType<typeof signRequest> & Record<string, unknown>;
    expect(body.agent_wallet).toBe(agentKeypair(secret).publicKey);
    expect(body.builder_code).toBe("FATHOM");
    expect(body.tif).toBe("ALO");
    const ok = nacl.sign.detached.verify(new TextEncoder().encode(message(h, data)), bs58.decode(body.signature), kp.publicKey);
    expect(ok).toBe(true);
  });
  it("refuses to build an order without a builder code", () => {
    expect(() => limitOrderData({ symbol: "BTC", side: "bid", price: "1", amount: "1", clientOrderId: "c", builderCode: "" })).toThrow(/builder code/);
  });
});
