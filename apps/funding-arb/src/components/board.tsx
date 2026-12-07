"use client";

import { useMemo, useState } from "react";
import type { Opportunity } from "@/lib/scan";
import { VENUE_LABEL, type VenueId } from "@/lib/types";
import { bps, hours, pct, signedPct } from "@/lib/format";
import { PairPanel } from "./pair-panel";

export const VENUE_COLOR: Record<VenueId, string> = {
  pacifica: "var(--color-v-pacifica)",
  hyperliquid: "var(--color-v-hyperliquid)",
  lighter: "var(--color-v-lighter)",
};

type Filter = "all" | "profit" | "points" | "pacifica";

export function Venue({ v, rate }: { v: VenueId; rate?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: VENUE_COLOR[v] }} aria-hidden="true" />
      <span className="font-medium">{VENUE_LABEL[v]}</span>
      {rate !== undefined && <span className="text-ink-2">{signedPct(rate, 4)}/h</span>}
    </span>
  );
}

export function ModeTag({ mode }: { mode: Opportunity["mode"] }) {
  if (mode === "profit")
    return <span className="rounded-full bg-starboard px-2 py-0.5 text-xs font-semibold text-white">Profit</span>;
  if (mode === "points")
    return <span className="rounded-full bg-sea px-2 py-0.5 text-xs font-semibold text-white">Points</span>;
  return <span className="sr-only">Not actionable</span>;
}

export function Board(props: {
  opportunities: Opportunity[];
  notional: number;
  hold: number;
  builderCode: string;
  executionEnabled: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(props.opportunities[0]?.id ?? null);

  const rows = useMemo(() => {
    const s = q.trim().toUpperCase();
    return props.opportunities.filter((o) => {
      if (s && !o.symbol.includes(s)) return false;
      if (filter === "profit") return o.mode === "profit";
      if (filter === "points") return o.mode === "points";
      if (filter === "pacifica") return o.pointsEligible;
      return true;
    });
  }, [props.opportunities, filter, q]);

  const selected = props.opportunities.find((o) => o.id === selectedId) ?? rows[0] ?? null;
  const filters: [Filter, string][] = [
    ["all", "All pairs"],
    ["profit", "Profit"],
    ["points", "Points"],
    ["pacifica", "Has Pacifica leg"],
  ];

  return (
    <section aria-labelledby="pairs" className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="pairs" className="display mr-2 text-2xl">
          Pairs
        </h2>
        <div role="group" aria-label="Filter pairs" className="flex flex-wrap gap-1">
          {filters.map(([f, label]) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={
                "rounded px-3 py-1.5 text-sm font-medium " +
                (filter === f ? "bg-ink text-paper" : "border border-shoal bg-surface text-ink-2 hover:text-ink")
              }
            >
              {label}
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm">
          <span className="text-ink-2">Symbol</span>
          <input className="field w-32" value={q} onChange={(e) => setQ(e.target.value)} placeholder="BTC" />
        </label>
      </div>

      <div className="panel mt-4 overflow-x-auto">
        <table className="data min-w-[860px]">
          <caption className="sr-only">Funding spread pairs ranked by net APR. Select a row to see its calculator and history.</caption>
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Short (receive)</th>
              <th>Long (pay)</th>
              <th className="r">Spread / h</th>
              <th className="r">Gross APR</th>
              <th className="r">Round-trip cost</th>
              <th className="r">Net APR</th>
              <th className="r">Breakeven</th>
              <th>Mode</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const active = selected?.id === o.id;
              return (
                <tr
                  key={o.id}
                  onClick={() => setSelectedId(o.id)}
                  className={"cursor-pointer " + (active ? "bg-shoal-2" : o.pointsEligible ? "bg-sea/[0.03] hover:bg-shoal-2/60" : "hover:bg-shoal-2/60")}
                >
                  <td>
                    <button
                      type="button"
                      className="font-semibold underline-offset-4 hover:underline"
                      aria-pressed={active}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(o.id);
                      }}
                    >
                      {o.symbol}
                    </button>
                  </td>
                  <td>
                    <Venue v={o.shortVenue} rate={o.shortFundingHourly} />
                  </td>
                  <td>
                    <Venue v={o.longVenue} rate={o.longFundingHourly} />
                  </td>
                  <td className="r">{pct(o.spreadHourly, 4)}</td>
                  <td className="r">{pct(o.grossApr, 1)}</td>
                  <td className="r" title={o.costKnown ? "Fees + spread + slippage" : "Fees only: book not priced"}>
                    {bps(o.feeCostFrac + o.execCostFrac)}
                    {!o.costKnown && <span className="text-ink-3">*</span>}
                  </td>
                  <td className={"r font-semibold " + (o.netApr >= 0 ? "text-starboard" : "text-port")}>{signedPct(o.netApr, 1)}</td>
                  <td className="r">{hours(o.breakevenHours)}</td>
                  <td>
                    <ModeTag mode={o.mode} />
                    {o.flags.length > 0 && (
                      <span className="ml-2 text-xs text-ink-2" title={o.flags.join(", ")}>
                        {o.flags.length} flag{o.flags.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={9} className="py-10 text-center text-ink-2">
                  No pairs match. Clear the symbol search or choose All pairs.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-2">* Fees only: the book for this pair was not walked. Rows tinted blue have a Pacifica leg.</p>

      {selected && (
        <PairPanel
          key={selected.id}
          o={selected}
          notional={props.notional}
          hold={props.hold}
          builderCode={props.builderCode}
          executionEnabled={props.executionEnabled}
        />
      )}
    </section>
  );
}
