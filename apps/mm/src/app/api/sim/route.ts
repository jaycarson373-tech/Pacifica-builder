import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchBook, fetchCandles } from "@/shared/pacifica";
import { env } from "@/lib/env";
import { costPer1m, simulate } from "@/lib/mm";

export const dynamic = "force-dynamic";

const Body = z.object({
  symbol: z.string().regex(/^[A-Z0-9]{1,20}$/),
  minutes: z.number().int().min(30).max(1440).default(240),
  fsvzoScore: z.number().min(-1).max(1).default(0),
  params: z.object({
    halfSpreadBps: z.number().min(0.1).max(200),
    inventorySkewBps: z.number().min(0).max(200),
    fsvzoBiasBps: z.number().min(0).max(100),
    quoteSizeUsd: z.number().min(10).max(1_000_000),
    maxInventoryUsd: z.number().min(10).max(10_000_000),
  }),
});

/** Paper simulation on the server: live Pacifica book for spread, live 1m candles for the path. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid settings" }, { status: 400 });
  const { symbol, minutes, params, fsvzoScore } = parsed.data;
  const e = env();
  const [book, candles] = await Promise.all([fetchBook(symbol), fetchCandles(symbol, minutes)]);
  const res = simulate(candles.data, book.data, params, { makerFee: e.PACIFICA_MAKER_FEE, builderFee: e.BUILDER_FEE_RATE }, fsvzoScore);
  return NextResponse.json({
    symbol,
    minutes,
    result: res,
    costs: costPer1m({ maker: e.PACIFICA_MAKER_FEE, taker: e.PACIFICA_TAKER_FEE, builder: e.BUILDER_FEE_RATE }),
    source: { book: book.live, candles: candles.live, reason: book.reason ?? candles.reason },
    marketHalfSpreadBps:
      book.data.bids[0] && book.data.asks[0] ? ((book.data.asks[0][0] - book.data.bids[0][0]) / (book.data.asks[0][0] + book.data.bids[0][0])) * 1e4 : null,
  });
}
