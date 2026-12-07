import type { Level } from "@/shared/pacifica";
import type { OrderBook } from "./types";

export interface ExecCost {
  halfSpreadFrac: number; // (ask-bid)/2 / mid
  buySlipFrac: number; // avg fill vs best ask for the target notional
  sellSlipFrac: number; // best bid vs avg fill
  depthUsd: number; // notional on the thinner side of the visible book
  fillable: boolean; // the visible book absorbs the target notional on both sides
}

/** Walks levels until `notionalUsd` is filled. Returns the average fill price and whether it completed. */
export function walk(levels: Level[], notionalUsd: number): { avgPx: number; complete: boolean } {
  let remaining = notionalUsd;
  let base = 0;
  let quote = 0;
  for (const [px, sz] of levels) {
    const take = Math.min(remaining, px * sz);
    quote += take;
    base += take / px;
    remaining -= take;
    if (remaining <= 1e-9) break;
  }
  return { avgPx: base ? quote / base : NaN, complete: remaining <= 1e-9 };
}

export function execCost(book: Pick<OrderBook, "bids" | "asks">, notionalUsd: number): ExecCost | null {
  const bid = book.bids[0]?.[0];
  const ask = book.asks[0]?.[0];
  if (!bid || !ask || ask <= bid) return null;
  const mid = (bid + ask) / 2;
  const b = walk(book.asks, notionalUsd);
  const s = walk(book.bids, notionalUsd);
  const depth = (lv: Level[]) => lv.reduce((t, [p, z]) => t + p * z, 0);
  return {
    halfSpreadFrac: (ask - bid) / 2 / mid,
    buySlipFrac: Number.isFinite(b.avgPx) ? (b.avgPx - ask) / ask : 0,
    sellSlipFrac: Number.isFinite(s.avgPx) ? (bid - s.avgPx) / bid : 0,
    depthUsd: Math.min(depth(book.asks), depth(book.bids)),
    fillable: b.complete && s.complete,
  };
}

/** Round-trip cost fraction for one leg: cross half the spread twice plus slippage both ways. */
export const roundTripFrac = (c: ExecCost | undefined | null) =>
  c ? 2 * c.halfSpreadFrac + c.buySlipFrac + c.sellSlipFrac : 0;
