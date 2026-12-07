import { Chrome } from "@/components/chrome";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function Rules() {
  const e = env();
  const rules: [string, string][] = [
    ["Free entry", "Duels cost nothing to create or accept. There is no stake, wager or buy-in, and nothing you pay Pacifica in trading fees buys entry or a better result."],
    ["Who can play", "Adults (18+, or the age of majority where you live) trading their own Pacifica account, where using Pacifica and entering free contests is lawful. One account per person."],
    ["The window", "24 hours, 3 days or 7 days, starting when the challenger accepts."],
    ["What counts", `Only fills on Pacifica that carry builder code ${e.BUILDER_CODE} inside the window. Positions opened before the window are ignored; positions still open at the end are marked to Pacifica's mark price.`],
    ["Scoring", "ROI after fees: net PnL divided by your account equity at the start. If equity is unavailable, the basis is one tenth of your volume (at least $100) and is labelled estimated."],
    ["Minimum activity", `Each player needs $${e.MIN_DUEL_VOLUME_USD.toLocaleString("en-US")} of volume. Below it you forfeit; if both are below it the duel is void.`],
    ["Fair play", "You cannot duel your own account. Fills that look like the two players trading against each other, and fast round trips that only churn volume, are flagged; heavy cross-trading voids the duel. Flags are reviewed before any prize is awarded."],
    ["Points and prizes", "Win 100 points, draw 40, lose 25, forfeit 0. Any prize for a season is announced in advance, awarded on points, and requires a winner in Canada to answer a skill-testing question. Holder bonuses scale points only."],
  ];
  return (
    <Chrome active="/rules">
      <section className="max-w-[46rem] pt-10 pb-6">
        <h1 className="display text-4xl sm:text-5xl">Duel rules</h1>
        <p className="mt-3 text-ink-2">Plain-language rules. Draft for the builder program, pending legal review before any prize is offered.</p>
        <ol className="mt-8 space-y-6">
          {rules.map(([h, b], i) => (
            <li key={h} className="flex gap-4">
              <span className="display w-6 shrink-0 text-right text-ink-3">{i + 1}</span>
              <div>
                <h2 className="font-semibold">{h}</h2>
                <p className="mt-1 text-ink-2">{b}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-10 text-sm text-ink-2">Trading perpetuals is risky. Duels do not change that: you can lose money in your account while winning a duel, and the reverse.</p>
      </section>
    </Chrome>
  );
}
