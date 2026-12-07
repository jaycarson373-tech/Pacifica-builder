import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { TvAlert } from "@/lib/fsvzo";
import { ingest } from "@/lib/signals";

export const dynamic = "force-dynamic";

/**
 * TradingView webhook for FSVZO alerts. The shared secret goes in the JSON body ("secret")
 * or the X-Webhook-Secret header. TradingView cannot send custom headers, so body is the norm.
 */
export async function POST(req: Request) {
  const e = env();
  if (!e.TV_WEBHOOK_SECRET) return NextResponse.json({ error: "Webhook disabled: set TV_WEBHOOK_SECRET (16+ chars)." }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 4_000) return NextResponse.json({ error: "Body too large" }, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = TvAlert.safeParse(json);
  const secret = req.headers.get("x-webhook-secret") ?? (parsed.success ? parsed.data.secret : undefined) ?? "";
  if (!safeEqual(secret, e.TV_WEBHOOK_SECRET)) return NextResponse.json({ error: "Bad secret" }, { status: 401 });
  if (!parsed.success) return NextResponse.json({ error: "Invalid alert", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 });
  const symbol = await ingest(parsed.data);
  return NextResponse.json({ ok: true, symbol, timeframe: parsed.data.timeframe, signal: parsed.data.signal });
}
