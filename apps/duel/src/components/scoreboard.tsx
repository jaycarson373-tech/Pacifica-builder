import { SourceBadge } from "@/shared/brand";
import type { PlayerStanding } from "@/lib/standings";
import { short, signedPct, signedUsd, usd } from "@/lib/format";

export function SideCard({ side, s, leading, handle }: { side: "port" | "starboard"; s: PlayerStanding | null; leading: boolean; handle?: string }) {
  const color = side === "port" ? "text-port" : "text-starboard";
  const bar = side === "port" ? "bg-port" : "bg-starboard";
  return (
    <section className={"panel relative overflow-hidden p-5 " + (side === "starboard" ? "md:text-right" : "")} aria-label={`${side === "port" ? "Port" : "Starboard"} side`}>
      <span className={`absolute inset-y-0 ${side === "port" ? "left-0" : "right-0"} w-1.5 ${bar}`} aria-hidden="true" />
      <p className={`text-sm font-semibold ${color}`}>
        {side === "port" ? "Port" : "Starboard"}
        {leading && <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-xs text-paper">Leading</span>}
      </p>
      {s ? (
        <>
          <h3 className="display mt-1 text-2xl">{s.player.handle}</h3>
          <p className="text-sm text-ink-2" title={s.player.address}>
            {short(s.player.address)}
          </p>
          <p className="display mt-5 text-5xl sm:text-6xl num">{signedPct(s.score.roi, 2)}</p>
          <p className="text-sm text-ink-2">ROI {s.score.basisKind === "estimated" ? "on estimated basis" : "on starting equity"}</p>
          <dl className={"mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-sm " + (side === "starboard" ? "md:ml-auto md:max-w-xs" : "max-w-xs")}>
            <dt className="text-ink-2">Net PnL</dt>
            <dd className="num font-semibold">{signedUsd(s.score.netPnl)}</dd>
            <dt className="text-ink-2">Unrealized</dt>
            <dd className="num">{signedUsd(s.score.unrealizedPnl)}</dd>
            <dt className="text-ink-2">Fees</dt>
            <dd className="num">{usd(s.score.fees)}</dd>
            <dt className="text-ink-2">Volume</dt>
            <dd className="num">{usd(s.score.volumeUsd, 0)}</dd>
            <dt className="text-ink-2">Fills</dt>
            <dd className="num">{s.score.trades}</dd>
            <dt className="text-ink-2">Win rate</dt>
            <dd className="num">{s.score.winRate === null ? "n/a" : `${Math.round(s.score.winRate * 100)}%`}</dd>
          </dl>
          <div className="mt-4">
            <SourceBadge live={s.live} reason={s.reason} label="Live from Pacifica" />
          </div>
        </>
      ) : (
        <>
          <h3 className="display mt-1 text-2xl text-ink-3">{handle ?? "Waiting for a challenger"}</h3>
          <p className="mt-4 text-sm text-ink-2">Share the invite link. The clock starts when they accept.</p>
        </>
      )}
    </section>
  );
}
