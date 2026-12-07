import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

const Body = z.object({
  idempotencyKey: z.string().uuid(),
  symbol: z.string().regex(/^[A-Z0-9]{1,20}$/),
  shortVenue: z.enum(["pacifica", "hyperliquid", "lighter"]),
  longVenue: z.enum(["pacifica", "hyperliquid", "lighter"]),
  notionalUsd: z.number().positive().max(5_000_000),
});

/**
 * Execution is not implemented on purpose. With ARB_EXECUTION_ENABLED unset (default) this returns 403.
 * With it set, it returns the dry-run leg plan: the Pacifica leg is always built with our builder code.
 * A real executor must write an audit row keyed by idempotencyKey BEFORE sending either leg.
 */
export async function POST(req: Request) {
  const e = env();
  if (!e.ARB_EXECUTION_ENABLED) {
    return NextResponse.json({ error: "Execution is disabled. Set ARB_EXECUTION_ENABLED=true to get a dry-run plan." }, { status: 403 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body", issues: parsed.error.issues }, { status: 400 });
  const b = parsed.data;
  if (b.shortVenue === b.longVenue) return NextResponse.json({ error: "Legs must be on different venues" }, { status: 400 });
  const leg = (venue: string, side: "bid" | "ask") => ({
    venue,
    side,
    symbol: b.symbol,
    notionalUsd: b.notionalUsd,
    type: "market",
    ...(venue === "pacifica" ? { builder_code: e.BUILDER_CODE } : {}),
  });
  return NextResponse.json({
    dryRun: true,
    idempotencyKey: b.idempotencyKey,
    legs: [leg(b.shortVenue, "ask"), leg(b.longVenue, "bid")],
    note: "Dry run only. Nothing was sent to any venue.",
  });
}
