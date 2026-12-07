import { NextResponse } from "next/server";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { isSolanaAddress } from "@/shared/pacifica";
import { ipHash, publicDuel } from "@/lib/request";
import { store } from "@/lib/store";
import { TIERS, WINDOWS, type Duel } from "@/lib/types";

export const dynamic = "force-dynamic";

const Body = z.object({
  window: z.enum(Object.keys(WINDOWS) as [keyof typeof WINDOWS, ...(keyof typeof WINDOWS)[]]),
  tier: z.enum(TIERS),
  address: z.string().trim().refine(isSolanaAddress, "Enter a Solana address (your Pacifica account)"),
  handle: z.string().trim().min(2).max(24).regex(/^[\w.-]+$/, "Letters, digits, dot, dash or underscore"),
});

export async function GET() {
  const duels = await store().list(50);
  return NextResponse.json({ duels: duels.map((d) => publicDuel(d)) });
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid duel" }, { status: 400 });
  const b = parsed.data;
  const duel: Duel = {
    id: randomUUID(),
    inviteCode: randomBytes(9).toString("base64url"),
    tier: b.tier,
    window: b.window,
    status: "open",
    createdAt: Date.now(),
    startsAt: null,
    endsAt: null,
    creator: { address: b.address, handle: b.handle, ipHash: ipHash(req.headers), startEquity: null },
    challenger: null,
    result: null,
  };
  try {
    await store().create(duel);
  } catch (e) {
    console.error("create duel failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Could not save the duel. Try again." }, { status: 500 });
  }
  return NextResponse.json({ duel: publicDuel(duel, { showInvite: true }) }, { status: 201 });
}
