import { SourceBadge } from "@/shared/brand";
import { Chrome } from "@/components/chrome";
import { CreateForm } from "@/components/create-form";
import { Tug } from "@/components/tug";
import { env } from "@/lib/env";
import { remaining, signedPct } from "@/lib/format";
import { standings, type Standings } from "@/lib/standings";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const e = env();
  const s = store();
  const duels = await s.list(30);
  const active = duels.filter((d) => d.status === "active").slice(0, 6);
  const open = duels.filter((d) => d.status === "open").slice(0, 6);
  const live: Standings[] = await Promise.all(active.map((d) => standings(d)));

  return (
    <Chrome active="/">
      <section className="grid gap-10 pt-10 pb-12 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div>
          <h1 className="display text-5xl sm:text-6xl">Two traders. One window. Best ROI wins.</h1>
          <p className="mt-6 max-w-[34rem] text-lg text-ink-2">
            Challenge anyone to a perps duel on Pacifica. Pick 24 hours, 3 days or 7 days. Both of you trade your own accounts;
            we score each side from Pacifica trade history, counting only fills sent with builder code{" "}
            <strong className="text-ink">{e.BUILDER_CODE}</strong> inside the window.
          </p>
          <div className="mt-8 max-w-md">
            <Tug a={0.034} b={0.012} labels={["Port: duel creator", "Starboard: challenger"]} />
          </div>
          <ul className="mt-10 grid max-w-lg gap-3 text-sm text-ink-2">
            <li>
              <strong className="text-ink">Free to enter.</strong> Winners earn points; prizes, when offered, never depend on paying in.
            </li>
            <li>
              <strong className="text-ink">ROI, not size.</strong> A $500 account can beat a $50k account.
            </li>
            <li>
              <strong className="text-ink">Checked for abuse.</strong> Self-duels are refused; cross-trading and churn are flagged; a minimum
              volume of ${e.MIN_DUEL_VOLUME_USD.toLocaleString("en-US")} applies.
            </li>
          </ul>
        </div>
        <CreateForm />
      </section>

      <section aria-labelledby="live" className="border-t border-shoal pt-10">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 id="live" className="display text-3xl">
            In progress
          </h2>
          {s.kind === "memory" && <span className="text-sm text-ink-2">Stored in memory: set Supabase env vars to keep duels.</span>}
        </div>
        {live.length === 0 ? (
          <p className="mt-4 text-ink-2">No duels running. Create one above and send the link to your rival.</p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {live.map((st) => (
              <li key={st.duel.id}>
                <a href={`/d/${st.duel.id}`} className="panel block p-5 hover:border-ink">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">
                      {st.duel.tier} duel, {st.duel.window}
                    </span>
                    <span className="text-ink-2">{st.duel.endsAt ? remaining(st.duel.endsAt - Date.now()) : ""}</span>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-4">
                    <div>
                      <p className="font-semibold">{st.creator?.player.handle}</p>
                      <p className="display text-2xl num">{st.creator ? signedPct(st.creator.score.roi, 1) : "–"}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{st.challenger?.player.handle}</p>
                      <p className="display text-2xl num">{st.challenger ? signedPct(st.challenger.score.roi, 1) : "–"}</p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <Tug size="sm" a={st.creator?.score.roi ?? null} b={st.challenger?.score.roi ?? null} />
                  </div>
                  {(!st.creator?.live || !st.challenger?.live) && (
                    <div className="mt-3">
                      <SourceBadge live={false} reason={st.creator?.reason} />
                    </div>
                  )}
                </a>
              </li>
            ))}
          </ul>
        )}
        {open.length > 0 && (
          <>
            <h3 className="mt-10 font-semibold">Waiting for a challenger</h3>
            <ul className="mt-3 divide-y divide-shoal-2 border-y border-shoal-2">
              {open.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>
                    <strong>{d.creator.handle}</strong> wants a {d.window} {d.tier} duel
                  </span>
                  <a className="underline underline-offset-4" href={`/d/${d.id}`}>
                    View
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </Chrome>
  );
}
