"use client";

import { useMemo, useRef, useState } from "react";
import type { FundingPoint } from "@/shared/pacifica";
import { HOURS_PER_YEAR } from "@/lib/funding";
import { VENUE_LABEL, type VenueId } from "@/lib/types";
import { VENUE_COLOR } from "./board";

interface Series {
  venue: VenueId;
  live: boolean;
  points: FundingPoint[];
}

const W = 720;
const H = 280;
const M = { t: 12, r: 92, b: 28, l: 52 };

/** Line chart of annualized funding per venue. One y-axis, crosshair tooltip, legend + direct labels, table view. */
export function FundingChart({ series }: { series: Series[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const g = useMemo(() => {
    const all = series.flatMap((s) => s.points);
    if (!all.length) return null;
    const t0 = Math.min(...all.map((p) => p.ts));
    const t1 = Math.max(...all.map((p) => p.ts));
    const vals = all.map((p) => p.rate * HOURS_PER_YEAR);
    let lo = Math.min(0, ...vals);
    let hi = Math.max(0, ...vals);
    const pad = (hi - lo) * 0.08 || 0.01;
    lo -= pad;
    hi += pad;
    const x = (t: number) => M.l + ((t - t0) / Math.max(1, t1 - t0)) * (W - M.l - M.r);
    const y = (v: number) => M.t + (1 - (v - lo) / (hi - lo)) * (H - M.t - M.b);
    const step = niceStep((hi - lo) / 5);
    const yTicks: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yTicks.push(v);
    const days: number[] = [];
    const d0 = new Date(t0);
    d0.setUTCHours(0, 0, 0, 0);
    for (let t = d0.getTime() + 86_400_000; t < t1; t += 86_400_000) days.push(t);
    const paths = series.map((s) => ({
      ...s,
      d: s.points.map((p, i) => `${i ? "L" : "M"}${x(p.ts).toFixed(1)},${y(p.rate * HOURS_PER_YEAR).toFixed(1)}`).join(""),
      last: s.points[s.points.length - 1],
    }));
    return { t0, t1, x, y, yTicks, days, paths, lo, hi };
  }, [series]);

  if (!g) return <p className="mt-6 text-ink-2">No funding history for this symbol yet.</p>;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const t = g.t0 + ((px - M.l) / (W - M.l - M.r)) * (g.t1 - g.t0);
    setHover(Math.min(g.t1, Math.max(g.t0, t)));
  };
  const at = (s: Series, t: number) => {
    let best = s.points[0];
    for (const p of s.points) if (Math.abs(p.ts - t) < Math.abs(best.ts - t)) best = p;
    return best;
  };

  // Keep direct labels from colliding: nudge apart by at least 14px.
  const labels = g.paths
    .filter((p) => p.last)
    .map((p) => ({ venue: p.venue, y: g.y(p.last.rate * HOURS_PER_YEAR) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;

  return (
    <div className="mt-4">
      <ul className="mb-2 flex flex-wrap gap-4 text-sm" aria-label="Legend">
        {series.map((s) => (
          <li key={s.venue} className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-5 rounded" style={{ background: VENUE_COLOR[s.venue] }} aria-hidden="true" />
            {VENUE_LABEL[s.venue]}
            {!s.live && <span className="text-ink-3">(demo)</span>}
          </li>
        ))}
      </ul>
      <div className="relative">
        <svg
          ref={ref}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-label={`Annualized funding history for ${series.map((s) => VENUE_LABEL[s.venue]).join(" and ")}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {g.yTicks.map((v) => (
            <g key={v}>
              <line x1={M.l} x2={W - M.r} y1={g.y(v)} y2={g.y(v)} stroke={Math.abs(v) < 1e-12 ? "#7b8c9b" : "#e3ece8"} strokeWidth={1} />
              <text x={M.l - 8} y={g.y(v) + 4} textAnchor="end" fontSize="11" fill="#4a5f73">
                {(v * 100).toFixed(Math.abs(step(g)) < 0.01 ? 1 : 0)}%
              </text>
            </g>
          ))}
          {g.days.map((t) => (
            <text key={t} x={g.x(t)} y={H - 8} textAnchor="middle" fontSize="11" fill="#4a5f73">
              {new Date(t).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" })}
            </text>
          ))}
          {g.paths.map((p) => (
            <path key={p.venue} d={p.d} fill="none" stroke={VENUE_COLOR[p.venue]} strokeWidth={2} strokeLinejoin="round" />
          ))}
          {labels.map((l) => (
            <text key={l.venue} x={W - M.r + 8} y={l.y + 4} fontSize="12" fontWeight="600" fill="#102a43">
              {VENUE_LABEL[l.venue]}
            </text>
          ))}
          {hover !== null && (
            <g>
              <line x1={g.x(hover)} x2={g.x(hover)} y1={M.t} y2={H - M.b} stroke="#102a43" strokeWidth={1} strokeDasharray="3 3" />
              {series.map((s) => {
                const p = at(s, hover);
                return p ? (
                  <circle key={s.venue} cx={g.x(p.ts)} cy={g.y(p.rate * HOURS_PER_YEAR)} r={4.5} fill={VENUE_COLOR[s.venue]} stroke="#fff" strokeWidth={2} />
                ) : null;
              })}
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 rounded border border-shoal bg-surface px-3 py-2 text-xs shadow-sm"
            style={{ left: `${(g.x(hover) / W) * 100}%`, transform: g.x(hover) > W / 2 ? "translateX(calc(-100% - 10px))" : "translateX(10px)" }}
          >
            <p className="font-semibold">
              {new Date(hover).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC
            </p>
            {series.map((s) => {
              const p = at(s, hover);
              return p ? (
                <p key={s.venue} className="mt-1 flex items-center gap-2 num">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: VENUE_COLOR[s.venue] }} />
                  {VENUE_LABEL[s.venue]}: {(p.rate * 100).toFixed(4)}%/h ({(p.rate * HOURS_PER_YEAR * 100).toFixed(1)}% APR)
                </p>
              ) : null;
            })}
          </div>
        )}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-ink-2 hover:text-ink">Show as table (daily averages)</summary>
        <DailyTable series={series} />
      </details>
    </div>
  );
}

function DailyTable({ series }: { series: Series[] }) {
  const days = new Map<string, Partial<Record<VenueId, number[]>>>();
  for (const s of series)
    for (const p of s.points) {
      const k = new Date(p.ts).toISOString().slice(0, 10);
      const row = days.get(k) ?? {};
      (row[s.venue] ??= []).push(p.rate);
      days.set(k, row);
    }
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="data">
        <thead>
          <tr>
            <th>Day (UTC)</th>
            {series.map((s) => (
              <th key={s.venue} className="r">
                {VENUE_LABEL[s.venue]} APR
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...days.entries()].map(([d, row]) => (
            <tr key={d}>
              <td>{d}</td>
              {series.map((s) => {
                const v = row[s.venue];
                return (
                  <td key={s.venue} className="r">
                    {v ? `${((v.reduce((a, b) => a + b, 0) / v.length) * HOURS_PER_YEAR * 100).toFixed(1)}%` : "n/a"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
const step = (g: { hi: number; lo: number }) => niceStep((g.hi - g.lo) / 5);
