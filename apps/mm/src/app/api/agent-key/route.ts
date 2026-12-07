import { NextResponse } from "next/server";
import { z } from "zod";
import { isSolanaAddress } from "@/shared/pacifica";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { agentKeypair } from "@/lib/sign";

export const dynamic = "force-dynamic";

const Body = z.object({ account: z.string().refine(isSolanaAddress), agentSecret: z.string().min(80).max(100) });

/**
 * Stores a user's Pacifica API agent key encrypted at rest (AES-256-GCM). Requires
 * AGENT_KEY_ENCRYPTION_SECRET and Supabase. The plaintext key is never logged or returned.
 * Users who prefer can keep the key in their browser instead (see the Live panel).
 */
export async function POST(req: Request) {
  const e = env();
  const d = db();
  if (!e.AGENT_KEY_ENCRYPTION_SECRET || !d)
    return NextResponse.json({ error: "Server-side key storage is off. Set AGENT_KEY_ENCRYPTION_SECRET and Supabase, or keep the key in your browser." }, { status: 503 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Send account and a base58 agent secret key" }, { status: 400 });
  let agentPublic: string;
  try {
    agentPublic = agentKeypair(parsed.data.agentSecret).publicKey;
  } catch {
    return NextResponse.json({ error: "That is not a valid 64-byte base58 secret key" }, { status: 400 });
  }
  const { error } = await d
    .from("agent_keys")
    .upsert({ account: parsed.data.account, agent_public: agentPublic, ciphertext: encrypt(parsed.data.agentSecret, e.AGENT_KEY_ENCRYPTION_SECRET) }, { onConflict: "account" });
  if (error) return NextResponse.json({ error: "Could not store the key" }, { status: 500 });
  return NextResponse.json({ account: parsed.data.account, agentPublic });
}

export async function DELETE(req: Request) {
  const d = db();
  const account = new URL(req.url).searchParams.get("account") ?? "";
  if (!d || !isSolanaAddress(account)) return NextResponse.json({ error: "Nothing to delete" }, { status: 400 });
  await d.from("agent_keys").delete().eq("account", account);
  return NextResponse.json({ deleted: true });
}
