import "server-only";
import { z } from "zod";
import { errMsg } from "@/shared/http";
import { env } from "./env";

export interface BiasContext {
  symbol: string;
  confluence: { score: number; coverage: number };
  signals: Record<string, string | null>;
  mid: number;
  return60m: number;
  return240m: number;
  realizedVol60m: number;
  fundingHourly: number;
  dataIsDemo: boolean;
}

export interface BiasSuggestion {
  bias: number; // -1..1, feeds the FSVZO bias slot
  confidence: number; // 0..1
  rationale: string;
  source: "claude" | "rules";
  model?: string;
  error?: string;
}

const Out = z.object({
  bias: z.number().min(-1).max(1),
  confidence: z.number().min(0).max(1),
  rationale: z.string().max(600),
});

/** Without an API key: the confluence score itself, shrunk by coverage. */
export function ruleBias(c: BiasContext): BiasSuggestion {
  const bias = Math.max(-1, Math.min(1, c.confluence.score * c.confluence.coverage));
  return {
    bias: +bias.toFixed(2),
    confidence: +c.confluence.coverage.toFixed(2),
    rationale: `FSVZO confluence ${c.confluence.score.toFixed(2)} across ${(c.confluence.coverage * 100).toFixed(0)}% of timeframe weight, scaled by coverage.`,
    source: "rules",
  };
}

/**
 * Optional Claude "bias assistant". Server-side only; the key never reaches the browser.
 * Output is a suggestion the user can apply by hand. It never places or changes orders.
 */
export async function suggestBias(c: BiasContext): Promise<BiasSuggestion> {
  const e = env();
  if (!e.ANTHROPIC_API_KEY) return ruleBias(c);
  const prompt = [
    "You help a market maker set a small directional quote skew on a Pacifica perpetual.",
    "Return ONLY a JSON object: {\"bias\": number from -1 (lean short) to 1 (lean long), \"confidence\": 0..1, \"rationale\": one or two sentences}.",
    "Be conservative: weak or conflicting evidence means bias near 0. You are not giving financial advice.",
    `Context: ${JSON.stringify(c)}`,
  ].join("\n");
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": e.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: e.ANTHROPIC_MODEL, max_tokens: 300, messages: [{ role: "user", content: prompt }] }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) throw new Error(`Anthropic API HTTP ${r.status}`);
    const j = (await r.json()) as { content?: { type: string; text?: string }[] };
    const text = j.content?.find((b) => b.type === "text")?.text ?? "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const out = Out.parse(JSON.parse(json));
    return { ...out, source: "claude", model: e.ANTHROPIC_MODEL };
  } catch (err) {
    return { ...ruleBias(c), error: `Claude unavailable (${errMsg(err)}); showing the rule-based bias.` };
  }
}

export function marketStats(candles: { t: number; c: number }[]) {
  const last = candles[candles.length - 1]?.c ?? NaN;
  const back = (m: number) => candles[Math.max(0, candles.length - 1 - m)]?.c ?? last;
  const rets: number[] = [];
  for (let i = Math.max(1, candles.length - 60); i < candles.length; i++) rets.push(Math.log(candles[i].c / candles[i - 1].c));
  const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
  const vol = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length || 1));
  return { mid: last, return60m: last / back(60) - 1, return240m: last / back(240) - 1, realizedVol60m: vol };
}
