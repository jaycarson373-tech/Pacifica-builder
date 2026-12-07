import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, hasSupabase } from "./env";
import { seedDuels } from "./demo";
import type { Duel, DuelResult, DuelStatus, Player } from "./types";

export interface DuelStore {
  kind: "supabase" | "memory";
  create(d: Duel): Promise<Duel>;
  get(id: string): Promise<Duel | null>;
  getByInvite(code: string): Promise<Duel | null>;
  /** Join only succeeds while the duel is still open (compare-and-set on status). */
  join(id: string, challenger: Player, startsAt: number, endsAt: number, creatorStartEquity: number | null): Promise<Duel | null>;
  /** Settle only once (compare-and-set on status = active). */
  settle(id: string, result: DuelResult, status: DuelStatus): Promise<boolean>;
  list(limit?: number): Promise<Duel[]>;
  settled(limit?: number): Promise<Duel[]>;
}

/* ---------------- memory (zero-env demo) ---------------- */

const g = globalThis as unknown as { __duels?: Map<string, Duel> };

function memory(): DuelStore {
  if (!g.__duels) g.__duels = new Map(seedDuels().map((d) => [d.id, d]));
  const m = g.__duels;
  return {
    kind: "memory",
    async create(d) {
      m.set(d.id, d);
      return d;
    },
    async get(id) {
      return m.get(id) ?? null;
    },
    async getByInvite(code) {
      return [...m.values()].find((d) => d.inviteCode === code) ?? null;
    },
    async join(id, challenger, startsAt, endsAt, creatorStartEquity) {
      const d = m.get(id);
      if (!d || d.status !== "open") return null;
      const next: Duel = { ...d, creator: { ...d.creator, startEquity: creatorStartEquity }, challenger, startsAt, endsAt, status: "active" };
      m.set(id, next);
      return next;
    },
    async settle(id, result, status) {
      const d = m.get(id);
      if (!d || d.status !== "active") return false;
      m.set(id, { ...d, result, status });
      return true;
    },
    async list(limit = 50) {
      return [...m.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
    },
    async settled(limit = 500) {
      return [...m.values()].filter((d) => d.status === "settled").slice(0, limit);
    },
  };
}

/* ---------------- supabase (see supabase/schema.sql) ---------------- */

interface Row {
  id: string;
  invite_code: string;
  tier: Duel["tier"];
  window_label: Duel["window"];
  status: DuelStatus;
  created_at: string;
  starts_at: string | null;
  ends_at: string | null;
  creator_address: string;
  creator_handle: string;
  creator_ip_hash: string | null;
  creator_start_equity: number | null;
  challenger_address: string | null;
  challenger_handle: string | null;
  challenger_ip_hash: string | null;
  challenger_start_equity: number | null;
  duel_results?: { result: DuelResult } | { result: DuelResult }[] | null;
}

const ms = (s: string | null) => (s ? Date.parse(s) : null);
const iso = (n: number | null) => (n === null ? null : new Date(n).toISOString());

function fromRow(r: Row): Duel {
  const res = Array.isArray(r.duel_results) ? r.duel_results[0] : r.duel_results;
  return {
    id: r.id,
    inviteCode: r.invite_code,
    tier: r.tier,
    window: r.window_label,
    status: r.status,
    createdAt: Date.parse(r.created_at),
    startsAt: ms(r.starts_at),
    endsAt: ms(r.ends_at),
    creator: { address: r.creator_address, handle: r.creator_handle, ipHash: r.creator_ip_hash, startEquity: r.creator_start_equity },
    challenger: r.challenger_address
      ? { address: r.challenger_address, handle: r.challenger_handle ?? "", ipHash: r.challenger_ip_hash, startEquity: r.challenger_start_equity }
      : null,
    result: res?.result ?? null,
  };
}

const SELECT = "*, duel_results(result)";

function supabase(): DuelStore {
  const e = env();
  const db: SupabaseClient = createClient(e.SUPABASE_URL!, e.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const one = async (q: PromiseLike<{ data: Row | null; error: { message: string } | null }>) => {
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data ? fromRow(data) : null;
  };
  return {
    kind: "supabase",
    async create(d) {
      const up = await db.from("duel_players").upsert({ address: d.creator.address, handle: d.creator.handle }, { onConflict: "address" });
      if (up.error) throw new Error(up.error.message);
      const { error } = await db.from("duels").insert({
        id: d.id,
        invite_code: d.inviteCode,
        tier: d.tier,
        window_label: d.window,
        status: d.status,
        created_at: iso(d.createdAt),
        creator_address: d.creator.address,
        creator_handle: d.creator.handle,
        creator_ip_hash: d.creator.ipHash ?? null,
      });
      if (error) throw new Error(error.message);
      return d;
    },
    get: (id) => one(db.from("duels").select(SELECT).eq("id", id).maybeSingle()),
    getByInvite: (code) => one(db.from("duels").select(SELECT).eq("invite_code", code).maybeSingle()),
    async join(id, c, startsAt, endsAt, creatorStartEquity) {
      const r = await one(
        db
          .from("duels")
          .update({
            status: "active",
            starts_at: iso(startsAt),
            ends_at: iso(endsAt),
            challenger_address: c.address,
            challenger_handle: c.handle,
            challenger_ip_hash: c.ipHash ?? null,
            challenger_start_equity: c.startEquity ?? null,
            creator_start_equity: creatorStartEquity,
          })
          .eq("id", id)
          .eq("status", "open")
          .select(SELECT)
          .maybeSingle(),
      );
      if (r) await db.from("duel_players").upsert({ address: c.address, handle: c.handle }, { onConflict: "address" });
      return r;
    },
    async settle(id, result, status) {
      const { data, error } = await db.from("duels").update({ status }).eq("id", id).eq("status", "active").select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) return false;
      const ins = await db.from("duel_results").insert({ duel_id: id, winner_address: result.winner, outcome: result.outcome, result, settled_at: iso(result.settledAt) });
      if (ins.error) throw new Error(ins.error.message);
      return true;
    },
    async list(limit = 50) {
      const { data, error } = await db.from("duels").select(SELECT).order("created_at", { ascending: false }).limit(limit);
      if (error) throw new Error(error.message);
      return (data as Row[]).map(fromRow);
    },
    async settled(limit = 500) {
      const { data, error } = await db.from("duels").select(SELECT).eq("status", "settled").order("ends_at", { ascending: false }).limit(limit);
      if (error) throw new Error(error.message);
      return (data as Row[]).map(fromRow);
    },
  };
}

export function store(): DuelStore {
  return hasSupabase() ? supabase() : memory();
}
