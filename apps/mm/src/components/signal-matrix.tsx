"use client";

import { useEffect, useState } from "react";
import { DemoBadge } from "@/shared/brand";
import { TIMEFRAMES } from "@/lib/fsvzo";

export interface MatrixRow {
  symbol: string;
  cells: Record<string, "long" | "short" | "flat" | null>;
  score: number;
  coverage: number;
}

const CELL = {
  long: { cls: "bg-starboard text-white", txt: "L", name: "long" },
  short: { cls: "bg-port text-white", txt: "S", name: "short" },
  flat: { cls: "bg-shoal text-ink", txt: "F", name: "flat" },
} as const;

export function SignalMatrix({ initialRows, initialDemo, onUse }: { initialRows: MatrixRow[]; initialDemo: boolean; onUse: (r: MatrixRow) => void }) {
  const [rows, setRows] = useState(initialRows);
  const [demo, setDemo] = useState(initialDemo);
  useEffect(() => {
    const t = setInterval(async () => {
      const r = await fetch("/api/signals").then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (r) {
        setRows(r.rows);
        setDemo(r.demo);
      }
    }, 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="panel min-w-0 p-5" aria-labelledby="mx-title">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="mx-title" className="display text-xl">
          FSVZO timeframe matrix
        </h2>
        {demo && <DemoBadge reason="sample signals until the first TradingView alert arrives" />}
      </div>
      <p className="mt-2 text-sm text-ink-2">
        L long, S short, F flat; blank means no fresh alert. Confluence weights each timeframe by the square root of its minutes, so 4h counts about 15 times 1m.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="data min-w-[640px]">
          <thead>
            <tr>
              <th>Symbol</th>
              {TIMEFRAMES.map((tf) => (
                <th key={tf} className="text-center">
                  {tf}
                </th>
              ))}
              <th className="r">Confluence</th>
              <th className="r">Coverage</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.symbol}>
                <td className="font-semibold">{r.symbol}</td>
                {TIMEFRAMES.map((tf) => {
                  const c = r.cells[tf];
                  return (
                    <td key={tf} className="px-1 text-center">
                      {c ? (
                        <span className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold ${CELL[c].cls}`} title={`${tf} ${CELL[c].name}`}>
                          {CELL[c].txt}
                        </span>
                      ) : (
                        <span className="sr-only">{tf} no signal</span>
                      )}
                    </td>
                  );
                })}
                <td className="r num font-semibold">
                  {r.score >= 0 ? "+" : ""}
                  {r.score.toFixed(2)}
                </td>
                <td className="r num">{Math.round(r.coverage * 100)}%</td>
                <td className="r">
                  <button type="button" className="text-sm underline underline-offset-4 hover:text-sea" onClick={() => onUse(r)}>
                    Use
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={TIMEFRAMES.length + 4} className="py-8 text-center text-ink-2">
                  No alerts yet. Point a TradingView alert at the webhook below.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
