import { NextResponse } from "next/server";
import { isSolanaAddress } from "@/shared/pacifica";
import { env } from "@/lib/env";
import { holderBoard } from "@/lib/holders";
import { holderMultiplier, parseBonusTiers } from "@/lib/score";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address")?.trim() ?? "";
  if (!isSolanaAddress(address)) return NextResponse.json({ error: "Enter a Solana address" }, { status: 400 });
  const board = await holderBoard(200);
  const balance = board.holders.find((h) => h.owner === address)?.balance ?? 0;
  const mult = holderMultiplier(balance, parseBonusTiers(env().HOLDER_BONUS_TIERS));
  return NextResponse.json({ address, balance, multiplier: mult, live: board.live, inTop: balance > 0 });
}
