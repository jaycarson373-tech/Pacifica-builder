import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchAccountEquity, isSolanaAddress } from "@/shared/pacifica";
import { sameWallet } from "@/lib/abuse";
import { ipHash, publicDuel } from "@/lib/request";
import { store } from "@/lib/store";
import { WINDOWS } from "@/lib/types";

export const dynamic = "force-dynamic";

const Body = z.object({
  invite: z.string().min(6).max(64),
  address: z.string().trim().refine(isSolanaAddress, "Enter a Solana address (your Pacifica account)"),
  handle: z.string().trim().min(2).max(24).regex(/^[\w.-]+$/, "Letters, digits, dot, dash or underscore"),
});

const equity = async (a: string) => {
  try {
    const v = await fetchAccountEquity(a);
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null; // ROI falls back to an estimated basis
  }
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const b = parsed.data;
  const s = store();
  const d = await s.get(id);
  if (!d) return NextResponse.json({ error: "No duel with that id" }, { status: 404 });
  if (d.inviteCode !== b.invite) return NextResponse.json({ error: "This invite link is not valid for this duel" }, { status: 403 });
  if (d.status !== "open") return NextResponse.json({ error: "Someone already accepted this duel" }, { status: 409 });
  if (sameWallet(d.creator.address, b.address))
    return NextResponse.json({ error: "You cannot duel your own account. Use a different Pacifica account." }, { status: 400 });

  const [ce, he] = await Promise.all([equity(d.creator.address), equity(b.address)]);
  const startsAt = Date.now();
  const joined = await s.join(
    id,
    { address: b.address, handle: b.handle, ipHash: ipHash(req.headers), startEquity: he },
    startsAt,
    startsAt + WINDOWS[d.window] * 3_600_000,
    ce,
  );
  if (!joined) return NextResponse.json({ error: "Someone already accepted this duel" }, { status: 409 });
  return NextResponse.json({ duel: publicDuel(joined) });
}
