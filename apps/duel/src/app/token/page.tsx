import { SourceBadge } from "@/shared/brand";
import { Chrome } from "@/components/chrome";
import { HolderCheck } from "@/components/holder-check";
import { env } from "@/lib/env";
import { compact, short } from "@/lib/format";
import { holderBoard } from "@/lib/holders";
import { holderMultiplier, parseBonusTiers } from "@/lib/score";

export const dynamic = "force-dynamic";

export default async function Token() {
  const e = env();
  const board = await holderBoard(50);
  const tiers = parseBonusTiers(e.HOLDER_BONUS_TIERS);
  return (
    <Chrome active="/token">
      <section className="pt-10 pb-6">
        <h1 className="display text-4xl sm:text-5xl">${e.DUEL_TOKEN_SYMBOL} holders</h1>
        <p className="mt-3 max-w-[42rem] text-ink-2">
          Holding the token multiplies the duel points you earn. It never changes who wins a duel and it is not a stake: points are scored on trading
          alone, then the bonus is applied on the leaderboard.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <SourceBadge live={board.live} reason={board.reason} label="Live from Helius" />
          {board.mint ? <span className="break-all text-ink-2">Mint {board.mint}</span> : <span className="text-ink-2">Set DUEL_TOKEN_MINT to a pump.fun mint.</span>}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="panel overflow-x-auto">
          <table className="data">
            <caption className="sr-only">Top holders</caption>
            <thead>
              <tr>
                <th className="r">#</th>
                <th>Wallet</th>
                <th className="r">Balance</th>
                <th className="r">Points bonus</th>
              </tr>
            </thead>
            <tbody>
              {board.holders.map((h, i) => (
                <tr key={h.owner}>
                  <td className="r text-ink-2">{i + 1}</td>
                  <td title={h.owner}>{short(h.owner)}</td>
                  <td className="r">{compact(h.balance)}</td>
                  <td className="r">×{holderMultiplier(h.balance, tiers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid content-start gap-6">
          <section className="panel p-5" aria-labelledby="tiers">
            <h2 id="tiers" className="display text-xl">
              Bonus tiers
            </h2>
            <ul className="mt-3 divide-y divide-shoal-2 text-sm">
              {tiers.map((t) => (
                <li key={t.min} className="flex justify-between py-2">
                  <span>{compact(t.min)}+ tokens</span>
                  <strong>×{t.mult}</strong>
                </li>
              ))}
            </ul>
          </section>
          <HolderCheck symbol={e.DUEL_TOKEN_SYMBOL} />
        </div>
      </div>
    </Chrome>
  );
}
