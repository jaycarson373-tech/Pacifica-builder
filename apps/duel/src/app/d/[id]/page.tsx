import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { Chrome } from "@/components/chrome";
import { JoinForm } from "@/components/join-form";
import { SideCard } from "@/components/scoreboard";
import { ShareLink } from "@/components/share-link";
import { Tug } from "@/components/tug";
import { env } from "@/lib/env";
import { remaining } from "@/lib/format";
import { standings } from "@/lib/standings";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

const OUTCOME: Record<string, string> = {
  win: "won on ROI",
  forfeit: "won by forfeit (opponent under minimum volume)",
  draw: "Draw",
  void: "Void: no winner",
};

export default async function DuelPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const d0 = await store().get(id);
  if (!d0) notFound();
  const st = await standings(d0);
  const d = st.duel;
  const e = env();
  const inviteValid = !!sp.invite && sp.invite === d.inviteCode;
  const now = Date.now();
  const winnerHandle = st.leader === "creator" ? d.creator.handle : st.leader === "challenger" ? d.challenger?.handle : null;

  return (
    <Chrome active={null}>
      <AutoRefresh enabled={d.status === "active"} />
      <section className="pt-10 pb-6">
        <p className="text-sm text-ink-2">
          {d.tier} duel, {d.window} window{d.demo ? ", seeded demo" : ""}
        </p>
        <h1 className="display mt-1 text-4xl sm:text-5xl">
          {d.creator.handle} vs {d.challenger?.handle ?? "open seat"}
        </h1>
        <p className="mt-3 text-ink-2">
          {d.status === "open" && "Waiting for a challenger. The window starts when they accept."}
          {d.status === "active" && d.endsAt && (now < d.endsAt ? `${remaining(d.endsAt - now)}. Standings refresh every 30 seconds.` : "Window closed.")}
          {(d.status === "settled" || d.status === "void") && d.result && (
            <>Final. {d.result.outcome === "draw" || d.result.outcome === "void" ? OUTCOME[d.result.outcome] : `${winnerHandle} ${OUTCOME[d.result.outcome]}`}.</>
          )}
        </p>
        {st.pending && <p className="mt-2 text-sm text-port">{st.pending}</p>}
      </section>

      {sp.created && d.status === "open" && (
        <section className="panel mb-8 border-port/40 p-5" aria-labelledby="share">
          <h2 id="share" className="display text-xl">
            Send this link to your opponent
          </h2>
          <p className="mt-1 mb-3 text-sm text-ink-2">Anyone with the link can accept. Keep it private if you want a specific rival.</p>
          <ShareLink path={`/join/${d.inviteCode}`} />
        </section>
      )}

      {d.status !== "open" && (
        <div className="mb-6">
          <Tug a={st.creator?.score.roi ?? null} b={st.challenger?.score.roi ?? null} labels={[d.creator.handle, d.challenger?.handle ?? ""]} />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <SideCard side="port" s={st.creator} leading={st.leader === "creator"} handle={d.creator.handle} />
        {d.status === "open" && inviteValid ? (
          <JoinForm id={d.id} invite={d.inviteCode} creatorHandle={d.creator.handle} />
        ) : (
          <SideCard side="starboard" s={st.challenger} leading={st.leader === "challenger"} />
        )}
      </div>

      {st.findings.length > 0 && (
        <section className="mt-8" aria-labelledby="flags">
          <h2 id="flags" className="font-semibold">
            Integrity checks
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {st.findings.map((f, i) => (
              <li key={i} className={f.severity === "block" ? "text-port" : f.severity === "warn" ? "text-ink" : "text-ink-2"}>
                {f.severity === "block" ? "Blocks settlement: " : f.severity === "warn" ? "Flag: " : "Note: "}
                {f.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 grid gap-6 border-t border-shoal pt-8 text-sm text-ink-2 md:grid-cols-3">
        <p>
          <strong className="text-ink">What counts.</strong> Fills on Pacifica carrying builder code {e.BUILDER_CODE} between the start and end of the window. Positions
          opened before the duel do not count; positions still open are marked to the current mark price.
        </p>
        <p>
          <strong className="text-ink">How to trade.</strong> Use the <a className="underline" href="/trade">Fathom trade ticket</a>, which signs your orders with the builder code. Orders
          placed elsewhere without the code are ignored.
        </p>
        <p>
          <strong className="text-ink">Winning.</strong> Highest ROI after fees. Each side needs ${e.MIN_DUEL_VOLUME_USD.toLocaleString("en-US")} of volume or forfeits. Winner
          100 points, loser 25, draw 40 each.
        </p>
      </section>
    </Chrome>
  );
}
