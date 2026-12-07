"use client";

import bs58 from "bs58";
import { useState } from "react";
import { marketOrderData, requestBody, signingMessage, type RelayOp, type SignatureHeader } from "@/lib/pacifica-sign";

interface SolanaProvider {
  isPhantom?: boolean;
  publicKey?: { toString(): string };
  connect(): Promise<{ publicKey: { toString(): string } }>;
  signMessage(msg: Uint8Array, display?: "utf8"): Promise<{ signature: Uint8Array }>;
}

function provider(): SolanaProvider | null {
  const w = window as unknown as { phantom?: { solana?: SolanaProvider }; solana?: SolanaProvider; solflare?: SolanaProvider; backpack?: SolanaProvider };
  return w.phantom?.solana ?? w.solflare ?? w.backpack ?? w.solana ?? null;
}

export function TradeTicket({ builderCode, maxFeeRate, enabled, symbols }: { builderCode: string; maxFeeRate: string; enabled: boolean; symbols: string[] }) {
  const [account, setAccount] = useState<string | null>(null);
  const [symbol, setSymbol] = useState(symbols.includes("SOL") ? "SOL" : symbols[0] ?? "BTC");
  const [side, setSide] = useState<"bid" | "ask">("bid");
  const [amount, setAmount] = useState("0.1");
  const [slip, setSlip] = useState("0.5");
  const [preview, setPreview] = useState<{ title: string; message: string } | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function connect() {
    const p = provider();
    if (!p) return setStatus({ ok: false, text: "No Solana wallet found. Install Phantom, Solflare or Backpack and reload." });
    try {
      const r = await p.connect();
      setAccount(r.publicKey.toString());
      setStatus(null);
    } catch {
      setStatus({ ok: false, text: "Wallet connection was cancelled." });
    }
  }

  async function run(op: RelayOp, type: string, data: Record<string, string | boolean>, title: string) {
    const header: SignatureHeader = { type, timestamp: Date.now(), expiry_window: 5000 };
    const message = signingMessage(header, data);
    setPreview({ title, message });
    setStatus(null);
    if (!enabled) {
      setStatus({ ok: true, text: "Preview mode: this is the exact message your wallet would sign. Nothing was signed or sent." });
      return;
    }
    const p = provider();
    if (!p || !account) return setStatus({ ok: false, text: "Connect your wallet first." });
    setBusy(true);
    try {
      const { signature } = await p.signMessage(new TextEncoder().encode(message), "utf8");
      const body = requestBody(account, bs58.encode(signature), header, data);
      const r = await fetch("/api/pacifica/relay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, body }) });
      const text = await r.text();
      setStatus({ ok: r.ok, text: r.ok ? `Pacifica accepted it: ${text.slice(0, 200)}` : `Pacifica refused it (${r.status}): ${text.slice(0, 240)}` });
    } catch {
      setStatus({ ok: false, text: "Signing was cancelled in the wallet. Nothing was sent." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="grid gap-6">
        <section className="panel p-5" aria-labelledby="w">
          <h2 id="w" className="display text-xl">
            Wallet
          </h2>
          {account ? (
            <p className="mt-2 break-all text-sm">
              Connected: <strong>{account}</strong>
            </p>
          ) : (
            <button type="button" className="btn mt-3" onClick={connect}>
              Connect wallet
            </button>
          )}
          <p className="mt-3 text-xs text-ink-2">Your wallet signs a message; no transaction, no gas. Fathom never sees your private key.</p>
        </section>

        <section className="panel p-5" aria-labelledby="a">
          <h2 id="a" className="display text-xl">
            Approve the builder code
          </h2>
          <p className="mt-2 text-sm text-ink-2">
            Once per account. Lets orders carry code <strong className="text-ink">{builderCode}</strong> with a fee of at most{" "}
            {(Number(maxFeeRate) * 100).toFixed(3)}% of notional. Revoke any time on Pacifica.
          </p>
          <button
            type="button"
            className="btn btn-quiet mt-3"
            disabled={busy}
            onClick={() => run("approve_builder_code", "approve_builder_code", { builder_code: builderCode, max_fee_rate: maxFeeRate }, "approve_builder_code")}
          >
            {enabled ? "Sign approval" : "Preview approval message"}
          </button>
        </section>

        <section className="panel p-5" aria-labelledby="o">
          <h2 id="o" className="display text-xl">
            Market order
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm">
              <span className="text-ink-2">Market</span>
              <select className="field" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
                {symbols.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <fieldset className="grid gap-1 text-sm">
              <legend className="mb-1 text-ink-2">Side</legend>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ["bid", "Long", "bg-starboard"],
                    ["ask", "Short", "bg-port"],
                  ] as const
                ).map(([v, l, bg]) => (
                  <label key={v} className={"cursor-pointer rounded px-2 py-2 text-center font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sea " + (side === v ? `${bg} text-white` : "border border-shoal bg-surface")}>
                    <input type="radio" className="sr-only" name="side" checked={side === v} onChange={() => setSide(v)} />
                    {l}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="grid gap-1 text-sm">
              <span className="text-ink-2">Size ({symbol})</span>
              <input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} pattern="^\d*\.?\d+$" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-ink-2">Max slippage %</span>
              <input className="field" inputMode="decimal" value={slip} onChange={(e) => setSlip(e.target.value)} />
            </label>
          </div>
          <button
            type="button"
            className="btn mt-4 w-full justify-center"
            disabled={busy || !/^\d*\.?\d+$/.test(amount)}
            onClick={() =>
              run(
                "create_market_order",
                "create_market_order",
                marketOrderData({ symbol, side, amount, slippagePercent: slip, reduceOnly: false, clientOrderId: crypto.randomUUID(), builderCode }),
                "create_market_order",
              )
            }
          >
            {enabled ? `Sign and send ${side === "bid" ? "long" : "short"}` : "Preview order message"}
          </button>
          <p className="mt-2 text-xs text-ink-2">Each order gets a fresh client_order_id, so a retried request cannot fill twice.</p>
        </section>
      </div>

      <section className="panel min-w-0 p-5" aria-labelledby="m" aria-live="polite">
        <h2 id="m" className="display text-xl">
          What gets signed
        </h2>
        {status && <p className={"mt-3 text-sm " + (status.ok ? "text-starboard" : "text-port")}>{status.text}</p>}
        {preview ? (
          <>
            <p className="mt-3 text-sm text-ink-2">Sorted, compact JSON for {preview.title}. builder_code sits inside data, as Pacifica requires.</p>
            <pre className="mt-2 overflow-x-auto rounded bg-ink p-4 text-xs leading-relaxed text-paper">{JSON.stringify(JSON.parse(preview.message), null, 2)}</pre>
          </>
        ) : (
          <p className="mt-3 text-sm text-ink-2">Choose an action to see the exact message before your wallet signs it.</p>
        )}
      </section>
    </div>
  );
}
