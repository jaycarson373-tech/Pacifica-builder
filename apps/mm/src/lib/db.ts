import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, hasSupabase } from "./env";

let client: SupabaseClient | null = null;
export function db(): SupabaseClient | null {
  if (!hasSupabase()) return null;
  const e = env();
  client ??= createClient(e.SUPABASE_URL!, e.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  return client;
}
