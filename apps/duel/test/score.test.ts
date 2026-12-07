import { describe, expect, it } from "vitest";
import type { PacificaTrade } from "@/shared/pacifica";
import { awardPoints, decideWinner, filterDuelTrades, holderMultiplier, parseBonusTiers, scorePlayer } from "@/lib/score";
import { churnShare, crossTradeMatches, reviewDuel, sameWallet } from "@/lib/abuse";
import { marketOrderData, requestBody, signingMessage, sortJson } from "@/lib/pacifica-sign";

let id = 0;
const t = (side: PacificaTrade["side"], amount: number, price: number, at: number, extra: Partial<PacificaTrade> = {}): PacificaTrade => ({
  historyId: ++id,
  orderId: id,
  symbol: "SOL",
  side,
  amount,
  price,
  entryPrice: price,
  fee: 0,
  pnl: 0,
  eventType: "fulfill_taker",
  cause: "normal",
  createdAt: at,
  ...extra,
});

describe("filterDuelTrades", () => {
  it("keeps in-window fills with our code or no code, drops other codes", () => {
    const trades = [
      t("open_long", 1, 100, 5),
      t("open_long", 1, 100, 50, { builderCode: "FATHOM" }),
      t("open_long", 1, 100, 60, { builderCode: "fathom" }),
      t("open_long", 1, 100, 70, { builderCode: "OTHER" }),
      t("open_long", 1, 100, 500),
    ];
    const kept = filterDuelTrades(trades, { start: 10, end: 100, builderCode: "FATHOM" });
    expect(kept.map((x) => x.createdAt)).toEqual([50, 60]);
  });
});

describe("scorePlayer", () => {
  it("computes realized PnL, fees, volume and ROI on equity", () => {
    const s = scorePlayer(
      [t("open_long", 2, 100, 1, { fee: 0.1 }), t("close_long", 2, 110, 2, { fee: 0.1 }), t("open_short", 1, 50, 3, { fee: 0.05, symbol: "X" }), t("close_short", 1, 45, 4, { fee: 0.05, symbol: "X" })],
      { startEquity: 1_000 },
    );
    expect(s.realizedPnl).toBeCloseTo(20 + 5, 9);
    expect(s.fees).toBeCloseTo(0.3, 9);
    expect(s.netPnl).toBeCloseTo(24.7, 9);
    expect(s.volumeUsd).toBeCloseTo(200 + 220 + 50 + 45, 9);
    expect(s.roi).toBeCloseTo(0.0247, 9);
    expect(s.basisKind).toBe("equity");
    expect(s.winRate).toBe(1);
  });

  it("averages entries and handles partial closes", () => {
    const s = scorePlayer([t("open_long", 1, 100, 1), t("open_long", 1, 120, 2), t("close_long", 1, 130, 3)]);
    // avg entry 110 -> realized 20 on 1 unit; 1 unit still open, no mark -> 0 unrealized
    expect(s.realizedPnl).toBeCloseTo(20, 9);
    expect(s.unrealizedPnl).toBe(0);
  });

  it("marks open positions to market", () => {
    const s = scorePlayer([t("open_short", 2, 100, 1)], { marks: { SOL: 90 } });
    expect(s.unrealizedPnl).toBeCloseTo(20, 9);
    expect(s.netPnl).toBeCloseTo(20, 9);
  });

  it("ignores closes of positions opened before the window", () => {
    const s = scorePlayer([t("close_long", 5, 200, 1, { pnl: 500 }), t("open_long", 1, 100, 2), t("close_long", 1, 99, 3)]);
    expect(s.realizedPnl).toBeCloseTo(-1, 9); // the 500 from before the duel is not counted
    expect(s.volumeUsd).toBeCloseTo(1000 + 100 + 99, 9);
    expect(s.winRate).toBe(0);
  });

  it("uses an estimated basis without equity", () => {
    const s = scorePlayer([t("open_long", 10, 100, 1), t("close_long", 10, 101, 2)]);
    expect(s.basisKind).toBe("estimated");
    expect(s.basis).toBeCloseTo((1000 + 1010) / 10, 9);
    expect(s.roi).toBeCloseTo(10 / 201, 9);
    expect(scorePlayer([]).basis).toBe(100);
  });
});

describe("decideWinner and points", () => {
  const base = scorePlayer([]);
  const s = (roi: number, netPnl: number, volumeUsd = 5_000) => ({ ...base, roi, netPnl, volumeUsd });
  it("higher ROI wins even with lower PnL", () => {
    expect(decideWinner(s(0.1, 100), s(0.05, 900), 1_000)).toEqual({ winner: "creator", outcome: "win" });
  });
  it("forfeits under minimum volume and voids when both are under", () => {
    expect(decideWinner(s(0.5, 10, 100), s(-0.2, -50), 1_000)).toEqual({ winner: "challenger", outcome: "forfeit" });
    expect(decideWinner(s(0.5, 10, 100), s(0.1, 5, 200), 1_000)).toEqual({ winner: null, outcome: "void" });
  });
  it("breaks ROI ties on PnL, then draws", () => {
    expect(decideWinner(s(0.1, 10), s(0.1, 20), 1_000).winner).toBe("challenger");
    expect(decideWinner(s(0.1, 10), s(0.1, 10), 1_000)).toEqual({ winner: null, outcome: "draw" });
  });
  it("awards points", () => {
    const w = decideWinner(s(0.1, 1), s(0, 0), 1_000);
    expect(awardPoints(w, "creator")).toBe(100);
    expect(awardPoints(w, "challenger")).toBe(25);
    const f = decideWinner(s(0.1, 1), s(0, 0, 10), 1_000);
    expect(awardPoints(f, "challenger")).toBe(0);
  });
  it("parses holder bonus tiers", () => {
    const tiers = parseBonusTiers("1000000:1.25, 100000:1.1,bad,10000000:1.5");
    expect(tiers.map((x) => x.min)).toEqual([100000, 1000000, 10000000]);
    expect(holderMultiplier(50, tiers)).toBe(1);
    expect(holderMultiplier(2_000_000, tiers)).toBe(1.25);
  });
});

describe("anti-abuse", () => {
  it("rejects the same wallet on both sides", () => {
    expect(sameWallet("abc", " abc ")).toBe(true);
  });
  it("detects players trading against each other", () => {
    const a = [t("open_long", 1, 100, 1_000), t("close_long", 1, 101, 9_000)];
    const b = [t("open_short", 1, 100.01, 1_500), t("close_short", 1, 101, 9_200)];
    expect(crossTradeMatches(a, b).count).toBe(2);
    const c = [t("open_short", 1, 100, 60_000)];
    expect(crossTradeMatches(a, c).count).toBe(0);
  });
  it("measures churn", () => {
    const churny = [t("open_long", 1, 100, 0, { fee: 0.05 }), t("close_long", 1, 100.01, 5_000, { fee: 0.05 })];
    expect(churnShare(churny)).toBeCloseTo(1, 6);
    const real = [t("open_long", 1, 100, 0), t("close_long", 1, 103, 3_600_000)];
    expect(churnShare(real)).toBe(0);
  });
  it("reviews a duel", () => {
    const f = reviewDuel({
      creator: { ipHash: "x", trades: [], volumeUsd: 10 },
      challenger: { ipHash: "x", trades: [], volumeUsd: 5_000 },
      minVolumeUsd: 1_000,
    });
    expect(f.map((x) => x.code).sort()).toEqual(["low_volume", "same_network"]);
  });
});

describe("pacifica signing message", () => {
  it("sorts keys recursively and compacts", () => {
    expect(JSON.stringify(sortJson({ b: 1, a: { d: [{ z: 1, y: 2 }], c: null } }))).toBe('{"a":{"c":null,"d":[{"y":2,"z":1}]},"b":1}');
  });
  it("puts the builder code inside signed data and flattens the request body", () => {
    const header = { type: "create_market_order", timestamp: 1748970123456, expiry_window: 5000 };
    const data = marketOrderData({ symbol: "BTC", side: "bid", amount: "0.1", slippagePercent: "0.5", reduceOnly: false, clientOrderId: "id-1", builderCode: "FATHOM" });
    expect(signingMessage(header, data)).toBe(
      '{"data":{"amount":"0.1","builder_code":"FATHOM","client_order_id":"id-1","reduce_only":false,"side":"bid","slippage_percent":"0.5","symbol":"BTC"},"expiry_window":5000,"timestamp":1748970123456,"type":"create_market_order"}',
    );
    const body = requestBody("ACC", "SIG", header, data);
    expect(body).toMatchObject({ account: "ACC", agent_wallet: null, signature: "SIG", builder_code: "FATHOM", expiry_window: 5000 });
    expect("type" in body).toBe(false);
    expect("data" in body).toBe(false);
  });
});
