import "server-only";
import { fetchPrices, fetchTradeHistory, type PacificaTrade } from "@/shared/pacifica";
import { errMsg } from "@/shared/http";
import { reviewDuel, type AbuseFinding } from "./abuse";
import { demoTrades } from "./demo";
import { env } from "./env";
import { awardPoints, decideWinner, filterDuelTrades, scorePlayer } from "./score";
import { store } from "./store";
import type { Duel, DuelResult, Player, Score } from "./types";

export interface PlayerStanding {
  player: Player;
  score: Score;
  live: boolean;
  reason?: string;
}

export interface Standings {
  duel: Duel;
  creator: PlayerStanding | null;
  challenger: PlayerStanding | null;
  leader: "creator" | "challenger" | null;
  outcome: DuelResult["outcome"] | null;
  findings: AbuseFinding[];
  final: boolean;
  /** Why a finished duel has not been settled yet. */
  pending?: string;
  asOf: number;
}

async function playerTrades(d: Duel, p: Player, start: number, end: number): Promise<{ trades: PacificaTrade[]; live: boolean; reason?: string }> {
  const code = env().BUILDER_CODE;
  if (d.demo) return { trades: demoTrades(p.address, start, end, code), live: false, reason: "seeded demo duel" };
  try {
    const raw = await fetchTradeHistory(p.address, { startTime: start, endTime: end, builderCode: code });
    return { trades: filterDuelTrades(raw, { start, end, builderCode: code }), live: true };
  } catch (e) {
    return { trades: demoTrades(p.address, start, end, code), live: false, reason: errMsg(e) };
  }
}

/** Live standings for a duel, settling it (once) when the window has closed and the data is real. */
export async function standings(d: Duel): Promise<Standings> {
  const now = Date.now();
  const base = { duel: d, findings: [] as AbuseFinding[], asOf: now };
  if (d.status === "settled" && d.result) {
    const r = d.result;
    return {
      ...base,
      creator: { player: d.creator, score: r.creator, live: true },
      challenger: d.challenger ? { player: d.challenger, score: r.challenger, live: true } : null,
      leader: r.winner === d.creator.address ? "creator" : r.winner && r.winner === d.challenger?.address ? "challenger" : null,
      outcome: r.outcome,
      findings: r.flags.map((m) => ({ code: "recorded", severity: "info", message: m }) as AbuseFinding),
      final: true,
    };
  }
  if (!d.challenger || !d.startsAt || !d.endsAt) {
    return { ...base, creator: null, challenger: null, leader: null, outcome: null, final: false };
  }

  const challenger: Player = d.challenger;
  const end = Math.min(now, d.endsAt);
  const [ct, ht, prices] = await Promise.all([
    playerTrades(d, d.creator, d.startsAt, end),
    playerTrades(d, d.challenger, d.startsAt, end),
    fetchPrices(15),
  ]);
  const marks = Object.fromEntries(prices.data.map((p) => [p.symbol, p.mark]));
  const cs = scorePlayer(ct.trades, { marks, startEquity: d.creator.startEquity });
  const hs = scorePlayer(ht.trades, { marks, startEquity: d.challenger.startEquity });
  const minVol = env().MIN_DUEL_VOLUME_USD;
  const decision = decideWinner(cs, hs, minVol);
  const findings = reviewDuel({
    creator: { ipHash: d.creator.ipHash, trades: ct.trades, volumeUsd: cs.volumeUsd },
    challenger: { ipHash: d.challenger.ipHash, trades: ht.trades, volumeUsd: hs.volumeUsd },
    minVolumeUsd: minVol,
  });

  let final = false;
  let pending: string | undefined;
  let status = d.status;
  if (now >= d.endsAt && d.status === "active") {
    const realData = d.demo || (ct.live && ht.live && prices.live);
    if (!realData) {
      pending = "Window closed. Waiting for live Pacifica data to settle; demo numbers are never used to settle a real duel.";
    } else {
      const blocked = findings.some((f) => f.severity === "block");
      const outcome = blocked ? { winner: null, outcome: "void" as const } : decision;
      const winnerAddr = outcome.winner === "creator" ? d.creator.address : outcome.winner === "challenger" ? d.challenger.address : null;
      const result: DuelResult = {
        winner: winnerAddr,
        outcome: outcome.outcome,
        creator: cs,
        challenger: hs,
        flags: findings.map((f) => f.message),
        points: { [d.creator.address]: awardPoints(outcome, "creator"), [d.challenger.address]: awardPoints(outcome, "challenger") },
        settledAt: now,
      };
      status = blocked || outcome.outcome === "void" ? "void" : "settled";
      if (await store().settle(d.id, result, status)) d = { ...d, status, result };
      final = true;
    }
  }

  return {
    ...base,
    duel: d,
    creator: { player: d.creator, score: cs, live: ct.live, reason: ct.reason },
    challenger: { player: challenger, score: hs, live: ht.live, reason: ht.reason },
    leader: decision.winner,
    outcome: final ? (d.result?.outcome ?? decision.outcome) : null,
    findings,
    final,
    pending,
  };
}

export interface LeaderRow {
  address: string;
  handle: string;
  duels: number;
  wins: number;
  losses: number;
  draws: number;
  points: number;
  netPnl: number;
  avgRoi: number;
}

export async function leaderboard(): Promise<{ rows: LeaderRow[]; kind: "supabase" | "memory" }> {
  const s = store();
  // Settle any finished demo/active duels first so the memory board isn't empty.
  for (const d of await s.list(100)) if (d.status === "active" && d.endsAt && d.endsAt <= Date.now()) await standings(d);
  const rows = new Map<string, LeaderRow & { roiSum: number }>();
  for (const d of await s.settled()) {
    if (!d.result || !d.challenger) continue;
    for (const [p, sc] of [
      [d.creator, d.result.creator],
      [d.challenger, d.result.challenger],
    ] as const) {
      const r = rows.get(p.address) ?? { address: p.address, handle: p.handle, duels: 0, wins: 0, losses: 0, draws: 0, points: 0, netPnl: 0, avgRoi: 0, roiSum: 0 };
      r.duels++;
      if (d.result.winner === p.address) r.wins++;
      else if (d.result.winner) r.losses++;
      else r.draws++;
      r.points += d.result.points[p.address] ?? 0;
      r.netPnl += sc.netPnl;
      r.roiSum += sc.roi;
      r.avgRoi = r.roiSum / r.duels;
      rows.set(p.address, r);
    }
  }
  return { rows: [...rows.values()].sort((a, b) => b.points - a.points || b.avgRoi - a.avgRoi), kind: s.kind };
}
