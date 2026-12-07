import type { Level } from "@/shared/pacifica";

export type VenueId = "pacifica" | "hyperliquid" | "lighter";
export const VENUES: VenueId[] = ["pacifica", "hyperliquid", "lighter"];
export const VENUE_LABEL: Record<VenueId, string> = { pacifica: "Pacifica", hyperliquid: "Hyperliquid", lighter: "Lighter" };

/** One perp market on one venue. Funding is ALWAYS stored per hour (0.0001 = 0.01%/h). */
export interface MarketSnapshot {
  venue: VenueId;
  symbol: string;
  markPx: number;
  fundingHourly: number;
  /** The venue's settlement interval in hours. Raw rate = fundingHourly * fundingIntervalHours. */
  fundingIntervalHours: number;
  openInterestUsd?: number;
  volume24hUsd?: number;
  ts: number;
}

export interface OrderBook {
  venue: VenueId;
  symbol: string;
  bids: Level[];
  asks: Level[];
  ts: number;
}

export interface VenueStatus {
  venue: VenueId;
  live: boolean;
  reason?: string;
  markets: number;
}
