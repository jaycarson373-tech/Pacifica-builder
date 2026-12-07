import { NextResponse } from "next/server";
import { loadHistory } from "@/lib/data";
import { normalizeSymbol } from "@/lib/funding";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const raw = u.searchParams.get("symbol") ?? "";
  if (!/^[A-Za-z0-9]{1,20}$/.test(raw)) return NextResponse.json({ error: "symbol must be 1-20 letters or digits" }, { status: 400 });
  const hours = Math.min(720, Math.max(24, Number(u.searchParams.get("hours")) || 168));
  const series = await loadHistory(normalizeSymbol(raw), hours);
  return NextResponse.json({ symbol: normalizeSymbol(raw), hours, series }, { headers: { "Cache-Control": "s-maxage=300" } });
}
