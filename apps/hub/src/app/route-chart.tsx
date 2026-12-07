/** Hero diagram drawn like a chart plot: three routes converge on Pacifica through one builder code. */
export function RouteChart({ code }: { code: string }) {
  const soundings: [number, number, string][] = [
    [70, 30, "14"],
    [150, 128, "22"],
    [300, 40, "9"],
    [112, 236, "31"],
    [268, 330, "27"],
    [520, 70, "6"],
    [430, 300, "18"],
    [210, 200, "40"],
  ];
  return (
    <figure className="panel relative overflow-hidden p-2">
      <svg viewBox="0 0 560 360" role="img" aria-labelledby="rc-title rc-desc" className="h-auto w-full">
        <title id="rc-title">Order routing diagram</title>
        <desc id="rc-desc">
          Duel, Maker and Carry each send orders along their own route. The routes join into one line labelled with
          builder code {code} before reaching Pacifica.
        </desc>
        <style>{`
          .rc-route { stroke-dasharray: 640; stroke-dashoffset: 640; animation: rc-draw 1.3s cubic-bezier(.3,.7,.2,1) forwards; }
          .rc-route.d2 { animation-delay: .18s } .rc-route.d3 { animation-delay: .36s } .rc-route.d4 { animation-delay: .9s }
          .rc-fade { opacity: 0; animation: rc-fade .5s ease 1.25s forwards; }
          @keyframes rc-draw { to { stroke-dashoffset: 0 } }
          @keyframes rc-fade { to { opacity: 1 } }
          @media (prefers-reduced-motion: reduce) { .rc-route { stroke-dashoffset: 0; animation: none } .rc-fade { opacity: 1; animation: none } }
        `}</style>

        {/* depth contours */}
        <g fill="none" stroke="#d3e2dc" strokeWidth="1">
          <path d="M-10 110 C 80 90 140 140 240 118 S 420 70 570 96" />
          <path d="M-10 150 C 90 132 160 176 260 156 S 430 112 570 136" strokeDasharray="5 4" />
          <path d="M-10 250 C 70 272 170 226 280 250 S 450 300 570 268" />
          <path d="M-10 214 C 100 236 180 196 290 214 S 460 252 570 230" strokeDasharray="5 4" />
          <path d="M360 0 C 380 60 430 90 560 110" />
        </g>
        <g fill="#7b8c9b" fontSize="11" fontFamily="inherit">
          {soundings.map(([x, y, t]) => (
            <text key={`${x}-${y}`} x={x} y={y}>
              {t}
            </text>
          ))}
        </g>

        {/* routes */}
        <g fill="none" strokeWidth="3" strokeLinecap="round">
          <path className="rc-route" d="M28 70 C 200 70 250 180 384 180" stroke="#c8372d" />
          <path className="rc-route d2" d="M28 180 L 384 180" stroke="#e9a92b" />
          <path className="rc-route d3" d="M28 290 C 200 290 250 180 384 180" stroke="#1f7a5a" />
          <path className="rc-route d4" d="M384 180 L 470 180" stroke="#102a43" strokeWidth="5" />
        </g>
        <g fontSize="15" fontWeight="700" fill="#102a43" fontFamily="inherit">
          <text x="28" y="58">Duel</text>
          <text x="28" y="168">Maker</text>
          <text x="28" y="278">Carry</text>
        </g>

        <g className="rc-fade">
          <rect x="378" y="140" width="98" height="24" rx="12" fill="#102a43" />
          <text x="427" y="156.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#eef3ef" fontFamily="inherit">
            {code}
          </text>
          <circle cx="496" cy="180" r="24" fill="#ffffff" stroke="#102a43" strokeWidth="3" />
          <circle cx="496" cy="180" r="9" fill="#102a43" />
          <text x="496" y="228" textAnchor="middle" fontSize="14" fontWeight="700" fill="#102a43" fontFamily="inherit">
            Pacifica
          </text>
        </g>
      </svg>
    </figure>
  );
}
