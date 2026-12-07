"use client";

import { useEffect, useState } from "react";
import type { FundingPoint } from "@/shared/pacifica";
import { projectPosition, type Opportunity } from "@/lib/scan";
import { VENUE_LABEL, type VenueId } from "@/lib/types";
import { hours, signedPct, usd } from "@/lib/format";
import { FundingChart } from "./funding-chart";
import { ModeTag, Venue } from "./board";

interface Series {
  venue: VenueId;
  live: boolean;
  points: FundingPoint[];
}

export function PairPanel({
  o,
  notional: n0,
  hold: h0,
  builderCode,
  executionEnabled,
}: {
  o: Opportunity;
  notional: number;
  hold: number;
  builderCode: string;
  executionEnabled: boolean;
}) {
  const [notional, setNotional] = useState(n0);
  const [hold, setHold] = useState(h0);
  const [lev, setLev] = useState(3);
  const [series, setSeries] = useState<Series[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setSeries(null);
    setErr(null);
    fetch(`/api/history?symbol=${encodeURIComponent(o.symbol)}&hours=168`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: { series: Series[] }) => alive && setSeries(d.series))
      .catch((e: Error) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [o.symbol]);

  // Scale exec cost by size only roughly: book costs were walked at the scan size.
  const p = projectPosition(o, notional, hold);
  const pacLeg = o.shortVenue === "pacifica" ? "short" : o.longVenue === "pacifica" ? "long" : null;
  const shown = series?.filter((s) => s.venue === o.shortVenue || s.venue === o.longVenue);

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <section className="panel p-5" aria-labelledby="calc">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="calc" className="display text-2xl">
              {o.symbol}
            </h3>
            <p className="mt-1 text-sm text-ink-2">
              Short <Venue v={o.shortVenue} />, long <Venue v={o.longVenue} />
            </p>
          </div>
          <ModeTag mode={o.mode} />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <label className="grid gap-1 text-sm">
            <span className="text-ink-2">Size / leg</span>
            <input className="field" type="number" min={100} step={100} value={notional} onChange={(e) => setNotional(Math.max(0, Number(e.target.value)))} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-ink-2">Hold (h)</span>
            <input className="field" type="number" min={1} value={hold} onChange={(e) => setHold(Math.max(1, Number(e.target.value)))} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-ink-2">Leverage</span>
            <input className="field" type="number" min={1} max={20} value={lev} onChange={(e) => setLev(Math.min(20, Math.max(1, Number(e.target.value))))} />
          </label>
        </div>

        <dl className="mt-5 divide-y divide-shoal-2 text-sm">
          {(
            [
              ["Funding collected", usd(p.fundingUsd, 2)],
              ["Taker fees", usd(-p.feesUsd, 2)],
              ["Spread and slippage", usd(-p.execUsd, 2)],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between py-2">
              <dt className="text-ink-2">{k}</dt>
              <dd className="num">{v}</dd>
            </div>
          ))}
          <div className="flex justify-between py-2 text-base font-semibold">
            <dt>Net over {hours(hold)}</dt>
            <dd className={"num " + (p.netUsd >= 0 ? "text-starboard" : "text-port")}>{usd(p.netUsd, 2)}</dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-ink-2">Net APR</dt>
            <dd className="num">{signedPct(p.netApr, 1)}</dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-ink-2">Breakeven</dt>
            <dd className="num">{hours(p.breakevenHours)}</dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-ink-2">Margin, both legs at {lev}x</dt>
            <dd className="num">{usd(p.marginAt(lev))}</dd>
          </div>
        </dl>
        {o.flags.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-port">
            {o.flags.map((f) => (
              <li key={f}>Check: {f}</li>
            ))}
          </ul>
        )}

        <div className="mt-5 border-t border-shoal pt-4 text-sm text-ink-2">
          {pacLeg ? (
            <p>
              The Pacifica {pacLeg} leg would be sent with builder code <strong className="text-ink">{builderCode}</strong>.
            </p>
          ) : (
            <p>No Pacifica leg in this pair, so no builder code and no Pacifica points.</p>
          )}
          <button type="button" className="btn mt-3 w-full justify-center" disabled title="Execution is disabled">
            {executionEnabled ? "Dry-run only: use the API" : "Execution is off"}
          </button>
          <p className="mt-2 text-xs">
            Execution is disabled by default (ARB_EXECUTION_ENABLED). Funding rates change every hour; past spreads do not
            guarantee future ones.
          </p>
        </div>
      </section>

      <section className="panel min-w-0 p-5" aria-labelledby="hist">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="hist" className="display text-xl">
            {o.symbol} funding, last 7 days
          </h3>
          <p className="text-sm text-ink-2">Annualized from hourly rates</p>
        </div>
        {err && <p className="mt-6 text-port">Could not load history ({err}). Reload the page to try again.</p>}
        {!err && !shown && <div className="mt-6 h-64 animate-pulse rounded bg-shoal-2" aria-label="Loading history" />}
        {shown && <FundingChart series={shown} />}
        {shown && shown.some((s) => !s.live) && (
          <p className="mt-2 text-xs text-ink-2">
            Demo series: {shown.filter((s) => !s.live).map((s) => VENUE_LABEL[s.venue]).join(", ")} could not be reached.
          </p>
        )}
      </section>
    </div>
  );
}
