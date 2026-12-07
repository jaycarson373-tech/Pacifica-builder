"use client";

import { useRef, useState } from "react";

const W = 640;
const H = 200;
const M = { t: 10, r: 12, b: 24, l: 64 };

/** Single-series line with a zero baseline, crosshair tooltip and recessive grid. The title names the series. */
export function LineChart({ points, color, format, label }: { points: { t: number; v: number }[]; color: string; format: (v: number) => string; label: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hi, setHi] = useState<number | null>(null);
  if (points.length < 2) return <p className="text-sm text-ink-2">Not enough data to draw {label}.</p>;
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  let lo = Math.min(0, ...points.map((p) => p.v));
  let hiV = Math.max(0, ...points.map((p) => p.v));
  if (hiV - lo < 1e-9) hiV = lo + 1;
  const pad = (hiV - lo) * 0.08;
  lo -= pad;
  hiV += pad;
  const x = (t: number) => M.l + ((t - t0) / (t1 - t0 || 1)) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - (v - lo) / (hiV - lo)) * (H - M.t - M.b);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  // Max, zero and min, dropping any tick that would collide with zero.
  const ticks = [hiV - pad, 0, lo + pad].filter((v, i, a) => i === 1 || Math.abs(y(v) - y(0)) > 14).filter((v, i, a) => a.indexOf(v) === i);
  const hp = hi === null ? null : points[hi];

  return (
    <div className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none"
        role="img"
        aria-label={`${label}: from ${format(points[0].v)} to ${format(points[points.length - 1].v)}`}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const t = t0 + ((px - M.l) / (W - M.l - M.r)) * (t1 - t0);
          let best = 0;
          for (let i = 0; i < points.length; i++) if (Math.abs(points[i].t - t) < Math.abs(points[best].t - t)) best = i;
          setHi(best);
        }}
        onPointerLeave={() => setHi(null)}
      >
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="#e3ece8" />
            <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#4a5f73">
              {format(v)}
            </text>
          </g>
        ))}
        <line x1={M.l} x2={W - M.r} y1={y(0)} y2={y(0)} stroke="#7b8c9b" />
        <text x={M.l} y={H - 6} fontSize="11" fill="#4a5f73">
          {new Date(t0).toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit" })}
        </text>
        <text x={W - M.r} y={H - 6} fontSize="11" fill="#4a5f73" textAnchor="end">
          {new Date(t1).toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit" })}
        </text>
        <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {hp && (
          <g>
            <line x1={x(hp.t)} x2={x(hp.t)} y1={M.t} y2={H - M.b} stroke="#102a43" strokeDasharray="3 3" />
            <circle cx={x(hp.t)} cy={y(hp.v)} r={4.5} fill={color} stroke="#fff" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hp && (
        <div
          className="pointer-events-none absolute top-1 rounded border border-shoal bg-surface px-2.5 py-1.5 text-xs shadow-sm"
          style={{ left: `${(x(hp.t) / W) * 100}%`, transform: x(hp.t) > W / 2 ? "translateX(calc(-100% - 8px))" : "translateX(8px)" }}
        >
          <p className="text-ink-2">{new Date(hp.t).toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit" })}</p>
          <p className="num font-semibold">
            {label}: {format(hp.v)}
          </p>
        </div>
      )}
    </div>
  );
}
