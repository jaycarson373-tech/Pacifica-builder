import "server-only";
import { errMsg, hashSeed, postJson, rng } from "@/shared/http";
import { demoAddress } from "./demo";
import { env } from "./env";

export interface Holder {
  owner: string;
  balance: number; // UI units
}

export interface HolderBoard {
  mint: string | null;
  holders: Holder[];
  live: boolean;
  reason?: string;
  decimals: number;
}

interface DasResult {
  result?: { token_accounts?: { owner: string; amount: number | string }[] };
  error?: { message: string };
}

/**
 * Top holders of DUEL_TOKEN_MINT via Helius DAS getTokenAccounts (paged, 1000 per page).
 * pump.fun tokens use 6 decimals; we ask the RPC for the real value and fall back to 6.
 */
export async function holderBoard(top = 50, maxPages = 5): Promise<HolderBoard> {
  const e = env();
  const mint = e.DUEL_TOKEN_MINT ?? null;
  if (!mint || !e.HELIUS_API_KEY) {
    return { mint, holders: demoHolders(mint ?? "demo", top), live: false, reason: !mint ? "DUEL_TOKEN_MINT not set" : "HELIUS_API_KEY not set", decimals: 6 };
  }
  const url = `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(e.HELIUS_API_KEY)}`;
  try {
    let decimals = 6;
    try {
      const s = await postJson<{ result?: { value?: { decimals?: number } } }>(url, { jsonrpc: "2.0", id: "s", method: "getTokenSupply", params: [mint] }, { revalidate: 3600 });
      decimals = s.result?.value?.decimals ?? 6;
    } catch {
      /* keep 6 */
    }
    const byOwner = new Map<string, number>();
    for (let page = 1; page <= maxPages; page++) {
      const r = await postJson<DasResult>(
        url,
        { jsonrpc: "2.0", id: `p${page}`, method: "getTokenAccounts", params: { mint, page, limit: 1000, options: { showZeroBalance: false } } },
        { revalidate: 300, timeoutMs: 8000 },
      );
      if (r.error) throw new Error(r.error.message);
      const accts = r.result?.token_accounts ?? [];
      for (const a of accts) byOwner.set(a.owner, (byOwner.get(a.owner) ?? 0) + Number(a.amount) / 10 ** decimals);
      if (accts.length < 1000) break;
    }
    const holders = [...byOwner.entries()].map(([owner, balance]) => ({ owner, balance })).sort((a, b) => b.balance - a.balance).slice(0, top);
    return { mint, holders, live: true, decimals };
  } catch (err) {
    // Never echo the URL: it contains the API key.
    return { mint, holders: demoHolders(mint, top), live: false, reason: errMsg(err).replace(/api-key=[^&\s]+/g, "api-key=***"), decimals: 6 };
  }
}

function demoHolders(seed: string, top: number): Holder[] {
  const r = rng(hashSeed(seed));
  return Array.from({ length: top }, (_, i) => ({ owner: demoAddress(`${seed}-${i}`), balance: Math.round(40_000_000 / Math.pow(i + 1, 1.15) * (0.8 + r() * 0.4)) }));
}
