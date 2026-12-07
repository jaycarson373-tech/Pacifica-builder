import { Chrome } from "@/components/chrome";
import { env } from "@/lib/env";
import { short, signedPct, signedUsd } from "@/lib/format";
import { holderBoard } from "@/lib/holders";
import { holderMultiplier, parseBonusTiers } from "@/lib/score";
import { leaderboard } from "@/lib/standings";

export const dynamic = "force-dynamic";

export default async function Leaderboard() {
  const [{ rows, kind }, holders] = await Promise.all([leaderboard(), holderBoard(500)]);
  const tiers = parseBonusTiers(env().HOLDER_BONUS_TIERS);
  const bal = new Map(holders.holders.map((h) => [h.owner, h.balance]));
  return (
    <Chrome active="/leaderboard">
      <section className="pt-10 pb-6">
        <h1 className="display text-4xl sm:text-5xl">Leaderboard</h1>
        <p className="mt-3 max-w-[40rem] text-ink-2">
          Settled duels only. Points: win 100, draw 40, loss 25, forfeit 0. Holders of ${env().DUEL_TOKEN_SYMBOL} get a points multiplier shown in the last
          column{holders.live ? "" : " (holder data is demo until a token mint and Helius key are set)"}.
        </p>
        {kind === "memory" && <p className="mt-2 text-sm text-ink-2">Showing in-memory demo duels. Connect Supabase to keep a real season.</p>}
      </section>
      <div className="panel overflow-x-auto">
        <table className="data min-w-[720px]">
          <thead>
            <tr>
              <th className="r">#</th>
              <th>Trader</th>
              <th className="r">Duels</th>
              <th className="r">W / L / D</th>
              <th className="r">Avg ROI</th>
              <th className="r">Net PnL</th>
              <th className="r">Points</th>
              <th className="r">With holder bonus</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const m = holderMultiplier(bal.get(r.address) ?? 0, tiers);
              return (
                <tr key={r.address}>
                  <td className="r text-ink-2">{i + 1}</td>
                  <td>
                    <span className="font-semibold">{r.handle}</span> <span className="text-ink-2">{short(r.address)}</span>
                  </td>
                  <td className="r">{r.duels}</td>
                  <td className="r">
                    {r.wins} / {r.losses} / {r.draws}
                  </td>
                  <td className={"r " + (r.avgRoi >= 0 ? "text-starboard" : "text-port")}>{signedPct(r.avgRoi, 2)}</td>
                  <td className="r">{signedUsd(r.netPnl)}</td>
                  <td className="r font-semibold">{r.points}</td>
                  <td className="r">
                    {Math.round(r.points * m)}
                    {m > 1 && <span className="ml-1 text-xs text-ink-2">×{m}</span>}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-ink-2">
                  No settled duels yet. The board fills in as duels finish.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Chrome>
  );
}
