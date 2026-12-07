export const WINDOWS = { "24h": 24, "3d": 72, "7d": 168 } as const;
export type DuelWindow = keyof typeof WINDOWS;

export const TIERS = ["Minnow", "Dolphin", "Whale"] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_HINT: Record<Tier, string> = {
  Minnow: "Accounts under $1k",
  Dolphin: "$1k to $10k",
  Whale: "$10k and up",
};

export type DuelStatus = "open" | "active" | "settled" | "void";

export interface Player {
  address: string;
  handle: string;
  ipHash?: string | null;
  startEquity?: number | null;
}

export interface Score {
  trades: number;
  volumeUsd: number;
  realizedPnl: number;
  unrealizedPnl: number;
  fees: number;
  netPnl: number;
  basis: number;
  basisKind: "equity" | "estimated";
  roi: number;
  winRate: number | null;
}

export interface DuelResult {
  winner: string | null; // address, null = draw / void
  outcome: "win" | "forfeit" | "draw" | "void";
  creator: Score;
  challenger: Score;
  flags: string[];
  points: Record<string, number>;
  settledAt: number;
}

export interface Duel {
  id: string;
  inviteCode: string;
  tier: Tier;
  window: DuelWindow;
  status: DuelStatus;
  createdAt: number;
  startsAt: number | null;
  endsAt: number | null;
  creator: Player;
  challenger: Player | null;
  result: DuelResult | null;
  demo?: boolean;
}
