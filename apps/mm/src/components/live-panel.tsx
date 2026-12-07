"use client";

import { useState } from "react";
import { computeQuotes, type MMParams } from "@/lib/mm";
import { limitOrderData, signRequest } from "@/lib/sign";

type KeyMode = "browser" | "server";

const roundTo = (x: number, sig = 6) => Number(x.toPrecision(sig)).toString();

export function LivePanel({ symbol, params, lastMid, live, builderCode, score }: { symbol: string; params: MMParams; lastMid: number | null; live: boolean; builderCode: string; score: number }) {
  const [account, setAccount] = useState("");
  const [mode, setMode] = useState<KeyMode>("browser");
  const [secret, setSecret] = useState("");
  const [out, setOut] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const q = lastMid ? computeQuotes(lastMid * (1 - 0.00005), lastMid * (1 + 0.00005), 0, params, score) : null;

  async function storeKey() {
    setBusy(true);
    const r = await fetch("/api/agent-key", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account, agentSecret: secret }) });
    const d = await r.json();
    setBusy(false);
    setSecret("");
    setOut({ ok: r.ok, text: r.ok ? `Stored encrypted. Agent wallet ${d.agentPublic}. Bind it to your account on Pacifica if you have not.` : d.error });
  }

  async function send(side: "bid" | "ask") {
    if (!q) return;
    setBusy(true);
    setOut(null);
    const idempotencyKey = crypto.randomUUID();
    const price = roundTo(side === "bid" ? q.bidPx : q.askPx);
    const amount = roundTo(side === "bid" ? q.bidSize : q.askSize, 4);
    let signed: Record<string, unknown> | undefined;
    try {
      if (mode === "browser" && live) {
        // Signed here with the key you pasted; the key itself never leaves this tab.
        const data = limitOrderData({ symbol, side, price, amount, clientOrderId: idempotencyKey, builderCode });
        signed = signRequest(account, secret, { type: "create_order", timestamp: Date.now(), expiry_window: 5000 }, data);
      }
      const r = await fetch("/api/live/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account, symbol, side, price, amount, idempotencyKey, signing: mode === "browser" ? "presigned" : "server", signed }),
      });
      const d = await r.json();
      setOut({ ok: r.ok, text: JSON.stringify(d, null, 2) });
    } catch (e) {
      setOut({ ok: false, text: e instanceof Error ? e.message : "Could not sign" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel mt-12 p-5" aria-labelledby="live-title">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="live-title" className="display text-xl">
          Live quoting
        </h2>
        <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + (live ? "bg-port text-white" : "border border-shoal bg-shoal-2")}>
          {live ? "LIVE_TRADING is on: orders are real" : "LIVE_TRADING is off: dry-run previews only"}
        </span>
      </div>
      <p className="mt-2 max-w-[48rem] text-sm text-ink-2">
        Bring your own Pacifica API agent key (create one in Pacifica&apos;s API settings). Every order is post-only, carries builder code <strong className="text-ink">{builderCode}</strong>, and
        gets an audit row keyed by a fresh idempotency key before it leaves the server.
      </p>

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <label className="grid gap-1 text-sm">
            <span className="text-ink-2">Pacifica account (main wallet address)</span>
            <input className="field" value={account} onChange={(e) => setAccount(e.target.value.trim())} spellCheck={false} autoComplete="off" />
          </label>
          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-1 text-ink-2">Where your agent key lives</legend>
            <label className="flex items-start gap-2">
              <input type="radio" name="km" checked={mode === "browser"} onChange={() => setMode("browser")} className="mt-1" />
              <span>
                <strong>This browser tab only.</strong> Signed locally, never sent to our server, gone when you close the tab.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="km" checked={mode === "server"} onChange={() => setMode("server")} className="mt-1" />
              <span>
                <strong>Our server, encrypted.</strong> AES-256-GCM at rest; needed for unattended quoting. Requires the operator to configure key storage.
              </span>
            </label>
          </fieldset>
          <label className="grid gap-1 text-sm">
            <span className="text-ink-2">Agent secret key (base58)</span>
            <input className="field" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
          {mode === "server" && (
            <button type="button" className="btn btn-quiet" disabled={busy || !secret || !account} onClick={storeKey}>
              Store key encrypted
            </button>
          )}
        </div>

        <div className="grid content-start gap-3">
          <h3 className="font-semibold">Next quotes from your settings</h3>
          {q ? (
            <table className="data">
              <tbody>
                <tr>
                  <td>Bid</td>
                  <td className="r">{roundTo(q.bidSize, 4)} {symbol}</td>
                  <td className="r">@ {roundTo(q.bidPx)}</td>
                </tr>
                <tr>
                  <td>Ask</td>
                  <td className="r">{roundTo(q.askSize, 4)} {symbol}</td>
                  <td className="r">@ {roundTo(q.askPx)}</td>
                </tr>
                <tr>
                  <td>Fair-price shift</td>
                  <td className="r" colSpan={2}>
                    {q.shiftBps.toFixed(2)} bps
                  </td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-ink-2">Run a simulation to get a reference price.</p>
          )}
          <div className="flex gap-2">
            <button type="button" className="btn flex-1 justify-center" disabled={busy || !q || !account} onClick={() => send("bid")}>
              {live ? "Send bid" : "Preview bid"}
            </button>
            <button type="button" className="btn btn-quiet flex-1 justify-center" disabled={busy || !q || !account} onClick={() => send("ask")}>
              {live ? "Send ask" : "Preview ask"}
            </button>
          </div>
          {out && <pre className={"max-h-72 overflow-auto rounded p-3 text-xs " + (out.ok ? "bg-ink text-paper" : "bg-port/10 text-port")}>{out.text}</pre>}
        </div>
      </div>
    </section>
  );
}
