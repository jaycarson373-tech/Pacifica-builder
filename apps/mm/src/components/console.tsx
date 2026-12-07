"use client";

import { useCallback, useEffect, useState } from "react";
import { DemoBadge, LiveBadge } from "@/shared/brand";
import { DEFAULT_PARAMS, type MMParams, type SimResult } from "@/lib/mm";
import { LineChart } from "./line-chart";
import { signedUsd, usd } from "./fmt";
import { SignalMatrix, type MatrixRow } from "./signal-matrix";
import { LivePanel } from "./live-panel";

interface SimResponse {
  result: SimResult;
  costs: { maker: number; taker: number; builderShare: number };
  source: { book: boolean; candles: boolean; reason?: string };
  marketHalfSpreadBps: number | null;
  error?: string;
}

interface Bias {
  bias: number;
  confidence: number;
  rationale: string;
  source: "claude" | "rules";
  model?: string;
  error?: string;
}

const FIELDS: { k: keyof MMParams; label: string; hint: string; step: number; min: number }[] = [
  { k: "halfSpreadBps", label: "Half-spread (bps)", hint: "Distance from fair price to each quote", step: 0.5, min: 0.5 },
  { k: "inventorySkewBps", label: "Inventory skew (bps)", hint: "Quote shift at full inventory; leans you back to flat", step: 0.5, min: 0 },
  { k: "fsvzoBiasBps", label: "FSVZO bias (bps)", hint: "Quote shift per unit of signal confluence", step: 0.5, min: 0 },
  { k: "quoteSizeUsd", label: "Quote size (USD)", hint: "Notional per side per quote", step: 100, min: 10 },
  { k: "maxInventoryUsd", label: "Max inventory (USD)", hint: "Stop adding to a side past this", step: 500, min: 100 },
];

export function MakerConsole(props: { symbols: string[]; initialRows: MatrixRow[]; matrixDemo: boolean; live: boolean; builderCode: string; claude: boolean }) {
  const [symbol, setSymbol] = useState(props.symbols.includes("SOL") ? "SOL" : (props.symbols[0] ?? "BTC"));
  const [minutes, setMinutes] = useState(240);
  const [p, setP] = useState<MMParams>(DEFAULT_PARAMS);
  const [score, setScore] = useState(0);
  const [sim, setSim] = useState<SimResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [bias, setBias] = useState<Bias | null>(null);
  const [biasBusy, setBiasBusy] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("wave-finance") ?? "null");
      if (saved?.p) setP({ ...DEFAULT_PARAMS, ...saved.p });
      if (saved?.symbol) setSymbol(saved.symbol);
    } catch {
      /* ignore */
    }
  }, []);

  const run = useCallback(async () => {
    setBusy(true);
    localStorage.setItem("wave-finance", JSON.stringify({ p, symbol }));
    const r = await fetch("/api/sim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ symbol, minutes, params: p, fsvzoScore: score }) });
    setSim(await r.json());
    setBusy(false);
  }, [p, symbol, minutes, score]);

  useEffect(() => {
    run();
    // run once on load with defaults
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function askBias() {
    setBiasBusy(true);
    const r = await fetch("/api/bias", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ symbol }) });
    const d = await r.json();
    setBias(d.suggestion ?? null);
    setBiasBusy(false);
  }

  const res = sim?.result;
  const demo = sim && (!sim.source.book || !sim.source.candles);

  return (
    <>
      <section className="grid gap-6 lg:grid-cols-[22rem_1fr]" aria-label="Strategy and simulation">
        <form
          className="panel grid content-start gap-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <h2 className="display text-xl">Strategy</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm">
              <span className="text-ink-2">Market</span>
              <select className="field" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
                {props.symbols.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-ink-2">Replay</span>
              <select className="field" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                <option value={60}>1 hour</option>
                <option value={240}>4 hours</option>
                <option value={720}>12 hours</option>
                <option value={1440}>24 hours</option>
              </select>
            </label>
          </div>
          {FIELDS.map((f) => (
            <label key={f.k} className="grid gap-1 text-sm">
              <span className="flex justify-between gap-2">
                <span className="font-medium">{f.label}</span>
              </span>
              <input className="field" type="number" step={f.step} min={f.min} value={p[f.k]} onChange={(e) => setP({ ...p, [f.k]: Number(e.target.value) })} />
              <span className="text-xs text-ink-2">{f.hint}</span>
            </label>
          ))}
          <label className="grid gap-1 text-sm">
            <span className="flex justify-between">
              <span className="font-medium">FSVZO confluence</span>
              <span className="num text-ink-2">{score >= 0 ? "+" : ""}{score.toFixed(2)}</span>
            </span>
            <input type="range" min={-1} max={1} step={0.05} value={score} onChange={(e) => setScore(Number(e.target.value))} aria-valuetext={`${score.toFixed(2)}`} />
            <span className="text-xs text-ink-2">-1 all timeframes short, +1 all long. Set from the matrix or the bias assistant.</span>
          </label>
          <button className="btn justify-center" disabled={busy}>
            {busy ? "Simulating…" : "Run paper simulation"}
          </button>
        </form>

        <div className="grid min-w-0 content-start gap-6">
          <section className="panel p-5" aria-labelledby="sim-title" aria-busy={busy}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="sim-title" className="display text-xl">
                Paper result, {symbol}
              </h2>
              {sim && (demo ? <DemoBadge reason={sim.source.reason} /> : <LiveBadge label="Live Pacifica book and candles" />)}
            </div>
            {sim?.error && <p className="mt-3 text-port">{sim.error}</p>}
            {res && (
              <>
                <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded border border-shoal bg-shoal sm:grid-cols-4">
                  {(
                    [
                      ["Net PnL", signedUsd(res.netPnlUsd)],
                      ["Volume", usd(res.volumeUsd, 0)],
                      ["Fills", `${res.fills} (${res.buys} buys, ${res.sells} sells)`],
                      ["Max inventory", usd(res.maxAbsInventoryUsd, 0)],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="bg-surface p-3">
                      <dt className="text-xs text-ink-2">{k}</dt>
                      <dd className="num mt-0.5 font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
                <h3 className="mt-6 text-sm font-semibold">Equity (USD, marked to mid)</h3>
                <LineChart label="Equity" color="var(--color-sea)" points={res.points.map((x) => ({ t: x.t, v: x.equity }))} format={(v) => usd(v, 0)} />
                <h3 className="mt-4 text-sm font-semibold">Inventory (USD, + long)</h3>
                <LineChart label="Inventory" color="#a86b12" points={res.points.map((x) => ({ t: x.t, v: x.inventoryUsd }))} format={(v) => usd(v, 0)} />
                <p className="mt-3 text-xs text-ink-2">
                  Fills only when a candle trades through a quote, never at the touch, so results lean conservative on fill rate and ignore queue position. Market half-spread
                  from the book: {sim.marketHalfSpreadBps?.toFixed(2) ?? "n/a"} bps.
                </p>
              </>
            )}
          </section>

          {res && sim && (
            <section className="panel p-5" aria-labelledby="cost-title">
              <h2 id="cost-title" className="display text-xl">
                Cost per $1M of volume
              </h2>
              <table className="data mt-3">
                <tbody>
                  <tr>
                    <td>Taker orders (fee + builder fee)</td>
                    <td className="r">{usd(-sim.costs.taker, 0)}</td>
                  </tr>
                  <tr>
                    <td>Maker orders (fee + builder fee)</td>
                    <td className="r">{usd(-sim.costs.maker, 0)}</td>
                  </tr>
                  <tr>
                    <td>Of which our builder fee ({props.builderCode})</td>
                    <td className="r">{usd(-sim.costs.builderShare, 0)}</td>
                  </tr>
                  <tr>
                    <td className="font-semibold">This strategy, net of fees and inventory</td>
                    <td className={"r font-semibold " + (res.netPer1mUsd >= 0 ? "text-starboard" : "text-port")}>{signedUsd(res.netPer1mUsd, 0)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-xs text-ink-2">Use this to price points farming: the last row is what each $1M of Pacifica volume actually cost or earned in the replay.</p>
            </section>
          )}
        </div>
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-[1fr_22rem]" aria-label="Signals and bias">
        <SignalMatrix initialRows={props.initialRows} initialDemo={props.matrixDemo} onUse={(row) => (setSymbol(props.symbols.includes(row.symbol) ? row.symbol : symbol), setScore(+row.score.toFixed(2)))} />
        <section className="panel p-5" aria-labelledby="bias-title">
          <h2 id="bias-title" className="display text-xl">
            Bias assistant
          </h2>
          <p className="mt-2 text-sm text-ink-2">
            {props.claude ? "Asks Claude to weigh FSVZO confluence, recent returns, volatility and funding." : "No ANTHROPIC_API_KEY set, so this uses the rule-based bias."} Suggestions only: nothing
            changes until you apply it.
          </p>
          <button type="button" className="btn btn-quiet mt-4" onClick={askBias} disabled={biasBusy}>
            {biasBusy ? "Thinking…" : `Suggest a bias for ${symbol}`}
          </button>
          {bias && (
            <div className="mt-4 rounded border border-shoal p-4" aria-live="polite">
              <p className="display text-3xl num">
                {bias.bias >= 0 ? "+" : ""}
                {bias.bias.toFixed(2)}
              </p>
              <p className="text-xs text-ink-2">
                Confidence {(bias.confidence * 100).toFixed(0)}%, {bias.source === "claude" ? `from ${bias.model}` : "rule-based"}
              </p>
              <p className="mt-2 text-sm">{bias.rationale}</p>
              {bias.error && <p className="mt-2 text-xs text-port">{bias.error}</p>}
              <button type="button" className="btn mt-3" onClick={() => setScore(bias.bias)}>
                Apply to FSVZO confluence
              </button>
            </div>
          )}
        </section>
      </section>

      <LivePanel symbol={symbol} params={p} lastMid={res?.points.at(-1)?.mid ?? null} live={props.live} builderCode={props.builderCode} score={score} />
    </>
  );
}
