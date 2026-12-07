import { NextResponse } from "next/server";
import { loadScan } from "@/lib/data";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const e = env();
  const u = new URL(req.url);
  const notional = clamp(Number(u.searchParams.get("notional")) || e.DEFAULT_NOTIONAL_USD, 100, 5_000_000);
  const hold = clamp(Number(u.searchParams.get("hold")) || e.HOLD_HOURS, 1, 24 * 90);
  const r = await loadScan(notional, hold);
  return NextResponse.json(r, { headers: { "Cache-Control": "s-maxage=30, stale-while-revalidate=30" } });
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
