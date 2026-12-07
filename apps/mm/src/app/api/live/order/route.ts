import { NextResponse } from "next/server";
import { z } from "zod";
import { PACIFICA_API, isSolanaAddress } from "@/shared/pacifica";
import { beginAudit, finishAudit } from "@/lib/audit";
import { decrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { limitOrderData, message, signRequest, type Header } from "@/lib/sign";

export const dynamic = "force-dynamic";

const dec = z.string().regex(/^\d*\.?\d+$/);
const Body = z.object({
  account: z.string().refine(isSolanaAddress, "account must be a Solana address"),
  symbol: z.string().regex(/^[A-Z0-9]{1,20}$/),
  side: z.enum(["bid", "ask"]),
  price: dec,
  amount: dec,
  idempotencyKey: z.string().uuid(),
  /** "server": sign with the stored encrypted agent key. "presigned": the browser signed with a key it keeps locally. */
  signing: z.enum(["server", "presigned"]),
  signed: z.record(z.string(), z.unknown()).optional(),
});

/**
 * One post-only limit order with our builder code. Order of operations:
 * validate -> build data (refuses without builder code) -> audit row keyed by idempotencyKey ->
 * dry-run preview unless LIVE_TRADING=true -> sign -> send -> finish audit.
 */
export async function POST(req: Request) {
  const e = env();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid order" }, { status: 400 });
  const b = parsed.data;
  const data = limitOrderData({ symbol: b.symbol, side: b.side, price: b.price, amount: b.amount, clientOrderId: b.idempotencyKey, builderCode: e.BUILDER_CODE });

  const mode = e.LIVE_TRADING ? "live" : "dry_run";
  if (b.signing === "presigned" && mode === "live") {
    const s = b.signed ?? {};
    const mismatch = (Object.keys(data) as (keyof typeof data)[]).find((k) => s[k] !== data[k]);
    if (mismatch || s.account !== b.account) return NextResponse.json({ error: `Signed payload does not match the order (${mismatch ?? "account"})` }, { status: 400 });
  }

  const fresh = await beginAudit({
    idempotency_key: b.idempotencyKey,
    account: b.account,
    symbol: b.symbol,
    side: b.side,
    amount: b.amount,
    price: b.price,
    builder_code: e.BUILDER_CODE,
    mode,
    status: "pending",
  });
  if (!fresh) return NextResponse.json({ error: "This idempotency key was already used. Nothing was sent." }, { status: 409 });

  const header: Header = { type: "create_order", timestamp: Date.now(), expiry_window: 5000 };
  if (mode === "dry_run") {
    const preview = { endpoint: `${PACIFICA_API}/orders/create`, signingMessage: message(header, data), data };
    await finishAudit(b.idempotencyKey, "sent", { dryRun: true });
    return NextResponse.json({ dryRun: true, note: "LIVE_TRADING is off. Audit row written; nothing was sent to Pacifica.", preview });
  }

  try {
    let body: Record<string, unknown>;
    if (b.signing === "presigned") body = b.signed!;
    else {
      const d = db();
      if (!d || !e.AGENT_KEY_ENCRYPTION_SECRET) throw new Error("No stored agent key: server-side signing is not configured");
      const { data: row } = await d.from("agent_keys").select("ciphertext").eq("account", b.account).maybeSingle();
      if (!row) throw new Error("No stored agent key for this account");
      body = signRequest(b.account, decrypt(row.ciphertext as string, e.AGENT_KEY_ENCRYPTION_SECRET), header, data);
    }
    const r = await fetch(`${PACIFICA_API}/orders/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const resp = await r.json().catch(() => ({ status: r.status }));
    await finishAudit(b.idempotencyKey, r.ok ? "sent" : "rejected", resp);
    return NextResponse.json({ dryRun: false, ok: r.ok, response: resp }, { status: r.ok ? 200 : 502 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "send failed";
    await finishAudit(b.idempotencyKey, "error", { error: msg });
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
