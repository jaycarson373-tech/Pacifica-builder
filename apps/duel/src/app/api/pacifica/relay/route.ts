import { NextResponse } from "next/server";
import { z } from "zod";
import { PACIFICA_API, isSolanaAddress } from "@/shared/pacifica";
import { env } from "@/lib/env";
import { OPS } from "@/lib/pacifica-sign";

export const dynamic = "force-dynamic";

/**
 * Forwards a request the user already signed in their wallet. The server holds no keys and
 * cannot change a signed payload. It only accepts two operations, and refuses any market
 * order that does not carry our builder code. Off unless DUEL_TRADE_TICKET_ENABLED=true.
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

  try {
    const r = await fetch(`${PACIFICA_API}${OPS[op]}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const text = await r.text();
    return new NextResponse(text, { status: r.status, headers: { "Content-Type": r.headers.get("content-type") ?? "application/json" } });
  } catch {
    return NextResponse.json({ error: "Pacifica could not be reached from this server. Nothing was submitted." }, { status: 502 });
  }
}
