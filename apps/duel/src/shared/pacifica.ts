/*
 * Pacifica public REST client (read-only, no signing) + demo fallbacks.
 * Copied into each app by scripts/sync-shared.mjs.
 * Endpoint shapes: docs/pacifica-research.md. Base: https://api.pacifica.fi/api/v1
 * Never call these at build time: pages using them must be dynamic.
 */
import { z } from "zod";
import { getJson, hashSeed, n, rng, withFallback, type Sourced } from "./http";

export const PACIFICA_API = z.string().url().catch("https://api.pacifica.fi/api/v1").parse(process.env.PACIFICA_API_URL || undefined);

interface Envelope<T> {
  success: boolean;
  data: T;
  error?: string | null;
  next_cursor?: string | null;
  has_more?: boolean;
}

export interface PacificaPrice {
  symbol: string;
  funding: number; // last settled hourly rate (Pacifica settles every 1h)
  nextFunding: number; // predicted next hourly rate
  mark: number;
  mid: number;
  oracle: number;
  openInterestBase: number;
  volume24hUsd: number;
  ts: number;
}

export type Level = [price: number, size: number];
export interface Book {
  symbol: string;
  bids: Level[];
  asks: Level[];
  ts: number;
}

export interface FundingPoint {
  ts: number;
  rate: number; // hourly
}

export type TradeSide = "open_long" | "open_short" | "close_long" | "close_short";
export interface PacificaTrade {
  historyId: number;
  orderId: number;
  symbol: string;
  side: TradeSide;
  amount: number; // base units
  price: number;
  entryPrice: number;
  fee: number; // USD
  pnl: number; // realized USD
  eventType: "fulfill_taker" | "fulfill_maker" | string;
  cause: string;
  createdAt: number;
  builderCode?: string | null;
}

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

const unwrap = <T>(r: Envelope<T>, what: string): T => {
  if (!r || r.success === false) throw new Error(`pacifica ${what}: ${r?.error ?? "unsuccessful"}`);
  return r.data;
};

/* ---------------- demo generators ---------------- */

export const DEMO_MARKETS: Record<string, number> = {
  BTC: 97250,
  ETH: 3640,
  SOL: 212.4,
  HYPE: 41.8,
  XRP: 2.31,
  DOGE: 0.382,
  SUI: 4.12,
  BNB: 702,
  ENA: 0.91,
  PUMP: 0.0061,
  FARTCOIN: 1.24,
  AVAX: 44.6,
};

const minuteBucket = () => Math.floor(Date.now() / 60_000);

export function demoPrices(): PacificaPrice[] {
  const r = rng(minuteBucket());
  return Object.entries(DEMO_MARKETS).map(([symbol, px]) => {
    const drift = 1 + (r() - 0.5) * 0.004;
    const mark = px * drift;
    const funding = (r() - 0.42) * 0.00008;
    return {
      symbol,
      funding,
      nextFunding: funding * (0.8 + r() * 0.4),
      mark,
      mid: mark * (1 + (r() - 0.5) * 0.0002),
      oracle: mark * (1 + (r() - 0.5) * 0.0004),
      openInterestBase: (2e6 + r() * 4e7) / mark,
      volume24hUsd: 5e6 + r() * 3e8,
      ts: Date.now(),
    };
  });
}

export function demoBook(symbol: string, mid = DEMO_MARKETS[symbol] ?? 100, levels = 20): Book {
  const r = rng(hashSeed(symbol) ^ minuteBucket());
  const tick = mid * 0.00008;
  const bids: Level[] = [];
  const asks: Level[] = [];
  for (let i = 0; i < levels; i++) {
    const depthUsd = 8_000 + r() * 40_000 * (1 + i * 0.35);
    bids.push([mid - tick * (i + 0.5 + r() * 0.3), depthUsd / mid]);
    asks.push([mid + tick * (i + 0.5 + r() * 0.3), depthUsd / mid]);
  }
  return { symbol, bids, asks, ts: Date.now() };
}

export function demoFundingHistory(symbol: string, hours = 168, base = 0.00001, seedSalt = "pacifica"): FundingPoint[] {
  const r = rng(hashSeed(symbol + seedSalt));
  const now = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const out: FundingPoint[] = [];
  let x = base;
  for (let i = hours; i >= 1; i--) {
    x = x * 0.92 + base * 0.08 + (r() - 0.5) * 0.000012;
    out.push({ ts: now - i * 3_600_000, rate: x });
  }
  return out;
}

export function demoCandles(symbol: string, minutes = 240, mid = DEMO_MARKETS[symbol] ?? 100): Candle[] {
  const r = rng(hashSeed(symbol) ^ Math.floor(Date.now() / 600_000));
  const now = Math.floor(Date.now() / 60_000) * 60_000;
  const out: Candle[] = [];
  let px = mid;
  for (let i = minutes; i >= 1; i--) {
    const o = px;
    const c = o * (1 + (r() - 0.5) * 0.0024);
    const h = Math.max(o, c) * (1 + r() * 0.0008);
    const l = Math.min(o, c) * (1 - r() * 0.0008);
    out.push({ t: now - i * 60_000, o, h, l, c, v: 20_000 + r() * 200_000 });
    px = c;
  }
  return out;
}

/* ---------------- live calls ---------------- */

interface RawPrice {
  symbol: string;
  funding: string;
  next_funding: string;
  mark: string;
  mid: string;
  oracle: string;
  open_interest: string;
  volume_24h: string;
  timestamp: number;
}

export async function fetchPrices(revalidate = 30): Promise<Sourced<PacificaPrice[]>> {
  return withFallback(async () => {
    const r = await getJson<Envelope<RawPrice[]>>(`${PACIFICA_API}/info/prices`, { revalidate });
    return unwrap(r, "prices").map((p) => ({
      symbol: p.symbol,
      funding: n(p.funding),
      nextFunding: n(p.next_funding),
      mark: n(p.mark),
      mid: n(p.mid),
      oracle: n(p.oracle),
      openInterestBase: n(p.open_interest),
      volume24hUsd: n(p.volume_24h),
      ts: p.timestamp,
    }));
  }, demoPrices);
}

interface RawBook {
  s: string;
  l: [{ p: string; a: string; n: number }[], { p: string; a: string; n: number }[]];
  t: number;
}

export async function fetchBook(symbol: string, revalidate = 0): Promise<Sourced<Book>> {
  return withFallback(async () => {
    const r = await getJson<Envelope<RawBook>>(`${PACIFICA_API}/book?symbol=${encodeURIComponent(symbol)}`, { revalidate });
    const d = unwrap(r, "book");
    const map = (lv: { p: string; a: string }[]) => lv.map((x) => [n(x.p), n(x.a)] as Level);
    return { symbol, bids: map(d.l[0]), asks: map(d.l[1]), ts: d.t };
  }, () => demoBook(symbol));
}

interface RawFunding {
  funding_rate: string;
  next_funding_rate: string;
  created_at: number;
}

export async function fetchFundingHistory(symbol: string, limit = 168, revalidate = 300): Promise<Sourced<FundingPoint[]>> {
  return withFallback(async () => {
    const r = await getJson<Envelope<RawFunding[]>>(
      `${PACIFICA_API}/funding_rate/history?symbol=${encodeURIComponent(symbol)}&limit=${limit}`,
      { revalidate },
    );
    return unwrap(r, "funding history")
      .map((x) => ({ ts: x.created_at, rate: n(x.funding_rate) }))
      .sort((a, b) => a.ts - b.ts);
  }, () => demoFundingHistory(symbol, limit));
}

interface RawCandle {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
  v: string;
}

export async function fetchCandles(symbol: string, minutes = 240): Promise<Sourced<Candle[]>> {
  return withFallback(async () => {
    const end = Date.now();
    const start = end - minutes * 60_000;
    const r = await getJson<Envelope<RawCandle[]>>(
      `${PACIFICA_API}/kline?symbol=${encodeURIComponent(symbol)}&interval=1m&start_time=${start}&end_time=${end}`,
    );
    const d = unwrap(r, "kline").map((k) => ({ t: k.t, o: n(k.o), h: n(k.h), l: n(k.l), c: n(k.c), v: n(k.v) }));
    if (d.length < 10) throw new Error("pacifica kline: too few candles");
    return d;
  }, () => demoCandles(symbol, minutes));
}

interface RawTrade {
  history_id: number;
  order_id: number;
  symbol: string;
  amount: string;
  price: string;
  entry_price: string;
  fee: string;
  pnl: string;
  event_type: string;
  side: TradeSide;
  created_at: number;
  cause: string;
  builder_code?: string | null;
}

/**
 * Account trade history, optionally filtered to one builder code.
 * Pages with `cursor` until `has_more` is false or `maxPages` is hit.
 * The `builder_code` filter is VERIFIED live (2026-12-07): it returns exactly the fills routed through that code.
 */
export async function fetchTradeHistory(
  account: string,
  opts: { startTime?: number; endTime?: number; builderCode?: string; maxPages?: number } = {},
): Promise<PacificaTrade[]> {
  const out: PacificaTrade[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < (opts.maxPages ?? 10); page++) {
    const q = new URLSearchParams({ account, limit: "100" });
    if (opts.startTime) q.set("start_time", String(opts.startTime));
    if (opts.endTime) q.set("end_time", String(opts.endTime));
    if (opts.builderCode) q.set("builder_code", opts.builderCode);
    if (cursor) q.set("cursor", cursor);
    const r = await getJson<Envelope<RawTrade[]>>(`${PACIFICA_API}/trades/history?${q}`);
    for (const t of unwrap(r, "trade history")) {
      out.push({
        historyId: t.history_id,
        orderId: t.order_id,
        symbol: t.symbol,
        side: t.side,
        amount: n(t.amount),
        price: n(t.price),
        entryPrice: n(t.entry_price),
        fee: n(t.fee),
        pnl: n(t.pnl),
        eventType: t.event_type,
        cause: t.cause,
        createdAt: t.created_at,
        builderCode: t.builder_code ?? undefined,
      });
    }
    if (!r.has_more || !r.next_cursor) break;
    cursor = r.next_cursor;
  }
  return out;
}

/** Account equity (balance + unrealized PnL) for ROI baselines. */
export async function fetchAccountEquity(account: string): Promise<number> {
  const r = await getJson<Envelope<{ account_equity: string }>>(`${PACIFICA_API}/account?account=${encodeURIComponent(account)}`);
  return n(unwrap(r, "account").account_equity);
}

/* ---------------- builder code ---------------- */

/** Builder codes are alphanumeric, max 16 chars (Pacifica builder program docs). */
export const isValidBuilderCode = (code: string) => /^[A-Za-z0-9]{1,16}$/.test(code);

export interface BuilderApproval {
  builder_code: string;
  description?: string;
  max_fee_rate: string;
  updated_at?: number;
}

export async function fetchBuilderApprovals(account: string): Promise<BuilderApproval[]> {
  const r = await getJson<Envelope<BuilderApproval[]> | BuilderApproval[]>(
    `${PACIFICA_API}/account/builder_codes/approvals?account=${encodeURIComponent(account)}`,
  );
  return Array.isArray(r) ? r : unwrap(r, "approvals");
}

/** Builder-code leaderboard, raw passthrough (response fields not documented publicly: see research doc). */
export async function fetchBuilderLeaderboard(builderCode: string): Promise<unknown> {
  const r = await getJson<Envelope<unknown>>(`${PACIFICA_API}/leaderboard/builder_code?builder_code=${encodeURIComponent(builderCode)}`, {
    revalidate: 60,
  });
  return unwrap(r, "builder leaderboard");
}

export const isSolanaAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
