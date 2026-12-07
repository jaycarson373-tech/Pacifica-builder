import { DEMO_MARKETS, type PacificaTrade } from "@/shared/pacifica";
import { hashSeed, rng } from "@/shared/http";
import type { Duel } from "./types";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function demoAddress(seed: string) {
  const r = rng(hashSeed(seed));
  return Array.from({ length: 44 }, () => B58[Math.floor(r() * B58.length)]).join("");
}

/** Plausible builder-code fills for a demo player: round trips on a few majors. */
export function demoTrades(address: string, start: number, end: number, builderCode: string): PacificaTrade[] {
  const r = rng(hashSeed(address + start));
  const until = Math.min(end, Date.now());
  if (until <= start) return [];
  const symbols = ["BTC", "ETH", "SOL", "HYPE"];
  const skill = r() * 0.6 - 0.2; // some players are better than others
  const out: PacificaTrade[] = [];
  let t = start + r() * 1_800_000;
  let id = Math.floor(r() * 1e6);
  while (t < until && out.length < 80) {
    const symbol = symbols[Math.floor(r() * symbols.length)];
    const px = DEMO_MARKETS[symbol] * (1 + (r() - 0.5) * 0.02);
    const notional = 500 + r() * 4_500;
    const amount = +(notional / px).toFixed(5);
    const long = r() > 0.5;
    const hold = 300_000 + r() * 7_200_000;
    const move = (r() - 0.5 + skill * 0.25) * 0.012;
    const exit = long ? px * (1 + move) : px * (1 - move);
    const fee = (p: number) => +(amount * p * 0.0004).toFixed(4);
    out.push(mk(++id, symbol, long ? "open_long" : "open_short", amount, px, t, fee(px), builderCode));
    if (t + hold < until) out.push(mk(++id, symbol, long ? "close_long" : "close_short", amount, exit, t + hold, fee(exit), builderCode));
    t += hold + r() * 3_600_000;
  }
  return out;
}

const mk = (id: number, symbol: string, side: PacificaTrade["side"], amount: number, price: number, at: number, fee: number, code: string): PacificaTrade => ({
  historyId: id,
  orderId: id,
  symbol,
  side,
  amount,
  price,
  entryPrice: price,
  fee,
  pnl: 0,
  eventType: "fulfill_taker",
  cause: "normal",
  createdAt: Math.floor(at),
  builderCode: code,
});

export function seedDuels(): Duel[] {
  const now = Date.now();
  const H = 3_600_000;
  const p = (h: string) => ({ address: demoAddress(h), handle: h, ipHash: null, startEquity: null });
  return [
    { id: "demo-active", inviteCode: "demoactive", tier: "Dolphin", window: "24h", status: "active", createdAt: now - 11 * H, startsAt: now - 10 * H, endsAt: now + 14 * H, creator: p("tidewatcher"), challenger: p("saltlick"), result: null, demo: true },
    { id: "demo-week", inviteCode: "demoweek", tier: "Whale", window: "7d", status: "active", createdAt: now - 50 * H, startsAt: now - 48 * H, endsAt: now + 120 * H, creator: p("deepkeel"), challenger: p("lowtide"), result: null, demo: true },
    { id: "demo-settled", inviteCode: "demosettled", tier: "Minnow", window: "3d", status: "active", createdAt: now - 100 * H, startsAt: now - 96 * H, endsAt: now - 24 * H, creator: p("ballast"), challenger: p("tidewatcher"), result: null, demo: true },
    { id: "demo-open", inviteCode: "demoopen", tier: "Dolphin", window: "3d", status: "open", createdAt: now - 2 * H, startsAt: null, endsAt: null, creator: p("leadline"), challenger: null, result: null, demo: true },
  ];
}
