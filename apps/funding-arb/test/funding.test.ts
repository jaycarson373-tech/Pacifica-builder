import { describe, expect, it } from "vitest";
import { aprToHourly, fromHourly, fundingPnl, hourlyToApr, normalizeSymbol, toHourly, twapHourly } from "@/lib/funding";
import { execCost, roundTripFrac, walk } from "@/lib/execCost";
import { classify, projectPosition, scanFunding, type ScanParams } from "@/lib/scan";
import type { MarketSnapshot } from "@/lib/types";

const params: ScanParams = {
  holdHours: 72,
  takerFee: { pacifica: 0.0006, hyperliquid: 0.00045, lighter: 0 },
  minNetApr: 0.1,
  pointsMaxCostApr: 0.15,
  pointsVenues: ["pacifica"],
};

const mk = (venue: MarketSnapshot["venue"], symbol: string, hourly: number, interval = 1, px = 100): MarketSnapshot => ({
  venue,
  symbol,
  markPx: px,
  fundingHourly: hourly,
  fundingIntervalHours: interval,
  openInterestUsd: 1e7,
  ts: 0,
});

describe("per-hour normalization", () => {
  it("divides raw rates by the settlement interval", () => {
    expect(toHourly(0.0008, 8)).toBeCloseTo(0.0001, 12);
    expect(toHourly(-0.002, 4)).toBeCloseTo(-0.0005, 12);
    expect(toHourly(0.0001, 1)).toBe(0.0001);
  });
  it("treats a 4h -0.20% and a 1h -0.05% as the same rate", () => {
    expect(toHourly(-0.002, 4)).toBeCloseTo(toHourly(-0.0005, 1), 12);
  });
  it("guards against zero or negative intervals", () => {
    expect(toHourly(0.0003, 0)).toBe(0.0003);
    expect(toHourly(0.0003, -4)).toBe(0.0003);
  });
  it("round-trips hourly <-> interval and hourly <-> APR", () => {
    expect(fromHourly(toHourly(0.0024, 8), 8)).toBeCloseTo(0.0024, 12);
    expect(hourlyToApr(0.0001)).toBeCloseTo(0.876, 10);
    expect(aprToHourly(hourlyToApr(0.000037))).toBeCloseTo(0.000037, 12);
  });
  it("pays shorts when funding is positive", () => {
    expect(fundingPnl(10_000, 0.0001, 24, "short")).toBeCloseTo(24, 9);
    expect(fundingPnl(10_000, 0.0001, 24, "long")).toBeCloseTo(-24, 9);
  });
  it("normalizes tickers", () => {
    expect(normalizeSymbol("BINANCE:BTCUSDT.P")).toBe("BTC");
    expect(normalizeSymbol("eth-perp")).toBe("ETH");
    expect(normalizeSymbol("SOL/USDC")).toBe("SOL");
    expect(normalizeSymbol("HYPE")).toBe("HYPE");
  });
  it("time-weights a step series", () => {
    const pts = [
      { ts: 0, rate: 0.0001 },
      { ts: 3, rate: 0.0003 },
    ];
    // 3 units at 1bp then 1 unit at 3bp over [0,4] -> 1.5bp
    expect(twapHourly(pts, 0, 4)).toBeCloseTo(0.00015, 12);
    expect(twapHourly([], 0, 4)).toBeNull();
  });
});

describe("scanFunding", () => {
  it("does not invent a spread from mixed intervals", () => {
    // Same hourly rate expressed via different intervals -> no opportunity.
    const opps = scanFunding([mk("pacifica", "BTC", toHourly(-0.0005, 1)), mk("hyperliquid", "BTC", toHourly(-0.002, 4), 4)], params);
    expect(opps).toHaveLength(0);
  });

  it("shorts the higher-funding venue and computes APR, cost and breakeven", () => {
    const [o] = scanFunding([mk("pacifica", "SOL", 0.0002), mk("lighter", "SOL", 0.00005)], params);
    expect(o.shortVenue).toBe("pacifica");
    expect(o.longVenue).toBe("lighter");
    expect(o.spreadHourly).toBeCloseTo(0.00015, 12);
    expect(o.grossApr).toBeCloseTo(0.00015 * 8760, 9);
    expect(o.feeCostFrac).toBeCloseTo(2 * (0.0006 + 0), 12);
    expect(o.breakevenHours).toBeCloseTo(0.0012 / 0.00015, 9); // 8h
    const expectedNet = (0.00015 * 72 - 0.0012) * (8760 / 72);
    expect(o.netApr).toBeCloseTo(expectedNet, 9);
    expect(o.pointsEligible).toBe(true);
    expect(o.mode).toBe("profit");
  });

  it("marks cheap Pacifica pairs as points mode but not non-Pacifica pairs", () => {
    const tiny = 0.000024; // net about -4.5% APR after 21 bps of fees
    const opps = scanFunding(
      [mk("pacifica", "ETH", tiny), mk("hyperliquid", "ETH", 0), mk("lighter", "ETH", -0.0000001)],
      params,
    );
    const pac = opps.find((o) => o.shortVenue === "pacifica" && o.longVenue === "hyperliquid")!;
    const nonPac = opps.find((o) => o.shortVenue === "hyperliquid")!;
    expect(pac.netApr).toBeLessThan(0);
    expect(pac.mode).toBe("points");
    expect(nonPac.pointsEligible).toBe(false);
    expect(nonPac.mode).toBeNull();
  });

  it("adds walked book costs and flags thin books", () => {
    const book = { bids: [[99.9, 10] as [number, number]], asks: [[100.1, 10] as [number, number]] };
    const c = execCost(book, 5_000)!; // more than the 1000 USD visible
    expect(c.fillable).toBe(false);
    const costs = new Map([
      ["pacifica:BTC", c],
      ["lighter:BTC", c],
    ]);
    const [o] = scanFunding([mk("pacifica", "BTC", 0.001), mk("lighter", "BTC", 0)], { ...params, costs });
    expect(o.execCostFrac).toBeCloseTo(2 * roundTripFrac(c), 12);
    expect(o.flags).toContain("thin book at size");
    expect(o.mode).toBeNull();
  });

  it("refuses entries with a large negative basis", () => {
    const o = scanFunding([mk("pacifica", "X", 0.001, 1, 99), mk("lighter", "X", 0, 1, 100)], params)[0];
    expect(o.basisBps).toBeLessThan(-15);
    expect(classify(o, params)).toBeNull();
  });
});

describe("execCost", () => {
  it("walks levels to an average price", () => {
    const r = walk(
      [
        [100, 1],
        [101, 1],
      ],
      150,
    );
    expect(r.complete).toBe(true);
    // 100 USD at 100 (1 base) + 50 USD at 101 (0.495 base)
    expect(r.avgPx).toBeCloseTo(150 / (1 + 50 / 101), 9);
  });
  it("computes half-spread and slippage", () => {
    const c = execCost(
      {
        bids: [
          [99, 1],
          [98, 10],
        ],
        asks: [
          [101, 1],
          [102, 10],
        ],
      },
      202,
    )!;
    expect(c.halfSpreadFrac).toBeCloseTo(1 / 100, 12);
    expect(c.buySlipFrac).toBeGreaterThan(0);
    expect(c.sellSlipFrac).toBeGreaterThan(0);
    expect(c.fillable).toBe(true);
  });
  it("returns null for crossed or empty books", () => {
    expect(execCost({ bids: [], asks: [] }, 100)).toBeNull();
    expect(execCost({ bids: [[101, 1]], asks: [[100, 1]] }, 100)).toBeNull();
  });
});

describe("projectPosition", () => {
  it("projects funding, costs and margin", () => {
    const p = projectPosition({ spreadHourly: 0.0001, feeCostFrac: 0.001, execCostFrac: 0.0005 }, 10_000, 48);
    expect(p.fundingUsd).toBeCloseTo(48, 9);
    expect(p.feesUsd).toBeCloseTo(10, 9);
    expect(p.execUsd).toBeCloseTo(5, 9);
    expect(p.netUsd).toBeCloseTo(33, 9);
    expect(p.breakevenHours).toBeCloseTo(15, 9);
    expect(p.marginAt(4)).toBe(5_000);
  });
});
