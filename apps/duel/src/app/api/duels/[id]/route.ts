import { NextResponse } from "next/server";
import { publicDuel } from "@/lib/request";
import { standings } from "@/lib/standings";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await store().get(id);
  if (!d) return NextResponse.json({ error: "No duel with that id" }, { status: 404 });
  const s = await standings(d);
  const pub = publicDuel(s.duel);
  return NextResponse.json({
    ...s,
    duel: pub,
    creator: s.creator && { ...s.creator, player: pub.creator },
    challenger: s.challenger && pub.challenger && { ...s.challenger, player: pub.challenger },
  });
}
