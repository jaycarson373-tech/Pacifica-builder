import { NextResponse } from "next/server";
import { z } from "zod";
import { PACIFICA_API, isSolanaAddress } from "@/shared/pacifica";
import { env } from "@/lib/env";
import { OPS } from "@/lib/pacifica-sign";
import { beginAudit, finishAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/**
 * Forwards a request the user already signed in their wallet. The server holds no keys and
 * cannot change a signed payload. It only accepts two operations, and refuses any market
 * order that does not carry our builder code. Off unless DUEL_TRADE_TICKET_ENABLED=true.
 * Market orders need a UUID client_order_id (inside the signed data) and get an audit row
 * keyed by it BEFORE anything is forwarded; a reused key is refused, so a retry cannot fill twice.
 */
const Body = z.object({
  op: z.enum(Object.keys(OPS) as [keyof typeof OPS, ...(keyof typeof OPS)[]]),
  body: z
    .object({
      account: z.string().refine(isSolanaAddress),
      agent_wallet: z.null(),
      signature: z.string().min(40).max(120),
      timestamp: z.number().int(),
      expiry_window: z.number().int().min(1000).max(60_000),
    })
    .passthrough(),
});

const MarketOrder = z.object({
  symbol: z.string().regex(/^[A-Z0-9]{1,20}$/),
  side: z.enum(["bid", "ask"]),
  amount: z.string().min(1).max(40),
  client_order_id: z.string().uuid(),
});

export async function POST(req: Request) {
  const e = env();
  if (!e.DUEL_TRADE_TICKET_ENABLED)
    return NextResponse.json({ error: "The trade ticket is in preview mode (DUEL_TRADE_TICKET_ENABLED is off). Nothing was sent." }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid signed request" }, { status: 400 });
  const { op, body } = parsed.data;
  const b = body as Record<string, unknown>;
  if (op === "create_market_order" && b.builder_code !== e.BUILDER_CODE)
    return NextResponse.json({ error: `Orders must carry builder code ${e.BUILDER_CODE}` }, { status: 400 });
  if (op === "approve_builder_code" && b.builder_code !== e.BUILDER_CODE)
    return NextResponse.json({ error: "Only our builder code can be approved here" }, { status: 400 });

  let auditKey: string | null = null;
  if (op === "create_market_order") {
    const o = MarketOrder.safeParse(b);
    if (!o.success) return NextResponse.json({ error: "Market orders need symbol, side, amount and a UUID client_order_id" }, { status: 400 });
    let fresh: boolean;
    try {
      fresh = await beginAudit({
        idempotency_key: o.data.client_order_id,
        account: body.account,
        symbol: o.data.symbol,
        side: o.data.side,
        amount: o.data.amount,
        price: null,
        builder_code: e.BUILDER_CODE,
        mode: "live",
        status: "pending",
      });
    } catch {
      return NextResponse.json({ error: "Could not write the audit row. Nothing was submitted." }, { status: 503 });
    }
    if (!fresh) return NextResponse.json({ error: "This client_order_id was already used. Nothing was sent." }, { status: 409 });
    auditKey = o.data.client_order_id;
  }

  try {
    const r = await fetch(`${PACIFICA_API}${OPS[op]}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const text = await r.text();
    if (auditKey) await finishAudit(auditKey, r.ok ? "sent" : "rejected", text.slice(0, 2000)).catch(() => {});
    return new NextResponse(text, { status: r.status, headers: { "Content-Type": r.headers.get("content-type") ?? "application/json" } });
  } catch {
    if (auditKey) await finishAudit(auditKey, "error", "unreachable").catch(() => {});
    return NextResponse.json({ error: "Pacifica could not be reached from this server. Nothing was submitted." }, { status: 502 });
  }
}
