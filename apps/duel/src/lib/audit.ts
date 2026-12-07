import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, hasSupabase } from "./env";

/** Same shape and table (public.order_audit) as Wave Finance, so one audit trail covers both apps. */
export interface AuditRow {
  idempotency_key: string;
  account: string;
  symbol: string;
  side: "bid" | "ask";
  amount: string;
  price: string | null;
  builder_code: string;
  mode: "dry_run" | "live";
  status: "pending" | "sent" | "rejected" | "error";
  response?: unknown;
}

const g = globalThis as unknown as { __duelAudit?: Map<string, AuditRow & { created_at: number }>; __duelAuditDb?: SupabaseClient };
const mem = () => (g.__duelAudit ??= new Map());

function db(): SupabaseClient | null {
  const e = env();
  if (!hasSupabase(e)) return null;
  return (g.__duelAuditDb ??= createClient(e.SUPABASE_URL!, e.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }));
}

/**
 * Writes the audit row BEFORE an order leaves the server. Returns false if the idempotency key
 * was already used, so a retried request can never send a second order. Throws if the row
 * cannot be written; callers must then send nothing.
 */
export async function beginAudit(row: AuditRow): Promise<boolean> {
  const d = db();
  if (d) {
    const { error } = await d.from("order_audit").insert(row);
    if (error) {
      if (error.code === "23505") return false; // unique violation
      throw new Error(`audit insert failed: ${error.message}`);
    }
    return true;
  }
  const m = mem();
  if (m.has(row.idempotency_key)) return false;
  m.set(row.idempotency_key, { ...row, created_at: Date.now() });
  return true;
}

export async function finishAudit(key: string, status: AuditRow["status"], response: unknown) {
  const d = db();
  if (d) {
    await d.from("order_audit").update({ status, response, updated_at: new Date().toISOString() }).eq("idempotency_key", key);
    return;
  }
  const r = mem().get(key);
  if (r) mem().set(key, { ...r, status, response });
}
