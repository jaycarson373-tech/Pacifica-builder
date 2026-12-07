import { Mark, SuiteFooter, SuiteHeader, suiteLinks } from "@/shared/brand";
import { env } from "@/lib/env";
import { RouteChart } from "./route-chart";

// Read env per request so URLs and the builder code can change in Vercel without a rebuild.
export const dynamic = "force-dynamic";

const PRODUCTS = [
  {
    id: "duel" as const,
    name: "Duel",
    color: "bg-port",
    line: "Challenge another trader to a 24-hour, 3-day or 7-day perps duel on Pacifica.",
    body: "Both players register a Pacifica account. Fathom reads each account's trade history, keeps only fills that carry our builder code inside the duel window, and scores PnL and ROI on the server. Free to enter; points and prizes, no stakes.",
    code: "Duel trades are placed from the Duel ticket, which signs every order with the builder code.",
  },
  {
    id: "mm" as const,
    name: "Maker",
    color: "bg-signal",
    line: "Configure a two-sided quoting strategy and replay it against the live Pacifica book.",
    body: "Set half-spread, inventory skew, size and limits. A server-side paper simulator replays recent Pacifica candles, a TradingView webhook feeds FSVZO signals across ten timeframes, and an optional Claude assistant suggests a bias. Live quoting stays off until you turn it on.",
    code: "The live order path refuses to build an order without the builder code.",
  },
  {
    id: "carry" as const,
    name: "Carry",
    color: "bg-starboard",
    line: "Find the widest funding spreads between Pacifica, Hyperliquid and Lighter.",
    body: "Funding is normalized to a per-hour rate before anything is compared, then charged for fees, half the spread and slippage at your size. You get net APR, breakeven hours, a position calculator and funding history. Pairs with a Pacifica leg are marked for points.",
    code: "The Pacifica leg of any pair is sized for an order that carries the builder code.",
  },
];

export default function Home() {
  const e = env();
  const links = suiteLinks();
  const href = { duel: links.duel, mm: links.mm, carry: links.carry };
  const feeBps = (Number(e.BUILDER_FEE_RATE) * 1e4).toFixed(1);

  return (
    <>
      <SuiteHeader current="hub" links={links} />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="grid items-center gap-10 pt-12 pb-16 md:grid-cols-[1.05fr_1fr] md:pt-20">
          <div>
            <h1 className="display text-[2.6rem] sm:text-6xl">
              Three trading tools. One builder code on every order.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg text-ink-2">
              Fathom is a small suite built on Pacifica, the perpetuals exchange on Solana. Each tool sends its orders with
              builder code <strong className="text-ink">{e.BUILDER_CODE}</strong>, so every fill is attributed and auditable.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a className="btn" href={links.duel}>
                Start a duel
              </a>
              <a className="btn btn-quiet" href="#builder-code">
                How the builder code works
              </a>
            </div>
          </div>
          <RouteChart code={e.BUILDER_CODE} />
        </section>

        <section aria-labelledby="products" className="border-t border-shoal pt-12">
          <h2 id="products" className="display text-3xl sm:text-4xl">
            The tools
          </h2>
          <ul className="mt-8 divide-y divide-shoal border-y border-shoal">
            {PRODUCTS.map((p) => (
              <li key={p.id} className="grid gap-4 py-8 md:grid-cols-[12rem_1fr_auto] md:gap-8">
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-8 w-1.5 rounded-full ${p.color}`} aria-hidden="true" />
                  <h3 className="display text-2xl">{p.name}</h3>
                </div>
                <div className="max-w-[44rem]">
                  <p className="text-lg font-semibold">{p.line}</p>
                  <p className="mt-2 text-ink-2">{p.body}</p>
                  <p className="mt-3 text-sm text-ink-2">
                    <span className="font-semibold text-ink">Builder code: </span>
                    {p.code}
                  </p>
                </div>
                <div className="md:pt-1">
                  <a className="btn btn-quiet whitespace-nowrap" href={href[p.id]}>
                    Open {p.name}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="builder-code" aria-labelledby="bc" className="grid gap-10 pt-16 md:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 id="bc" className="display text-3xl sm:text-4xl">
              The builder code
            </h2>
            <p className="mt-4 max-w-[34rem] text-ink-2">
              Pacifica lets third-party apps attach a builder code to orders they send for a user. The user approves the
              code once, with a maximum fee rate, and can revoke it at any time. Pacifica rejects any order whose code is
              unapproved or whose fee is above what the user allowed.
            </p>
            <dl className="panel mt-6 grid grid-cols-2 gap-px overflow-hidden bg-shoal">
              <div className="bg-surface p-4">
                <dt className="text-sm text-ink-2">Code</dt>
                <dd className="display mt-1 text-2xl">{e.BUILDER_CODE}</dd>
              </div>
              <div className="bg-surface p-4">
                <dt className="text-sm text-ink-2">Builder fee</dt>
                <dd className="display mt-1 text-2xl num">{feeBps} bps</dd>
              </div>
            </dl>
          </div>
          <ol className="space-y-5 md:pt-14">
            {[
              ["Approve", "Sign an approve_builder_code message in your wallet, with a max fee rate at or above our fee. One signature, no transaction."],
              ["Trade", "Fathom puts the code inside the signed data of each market, limit, stop or TP/SL order it builds."],
              ["Attribute", "Pacifica filters trade history by builder code, so duels and the builder leaderboard only count fills made through Fathom."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="display flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink text-base">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="text-ink-2">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="submission" className="mt-16 border-t border-shoal pt-12">
          <h2 id="submission" className="display text-3xl sm:text-4xl">
            For the Pacifica Builder Program
          </h2>
          <div className="mt-6 grid gap-8 md:grid-cols-3">
            {(
              [
                ["Duel", "duel"],
                ["Maker", "mm"],
                ["Carry", "funding-arb"],
              ] as const
            ).map(([name, file]) => (
              <a
                key={file}
                href={`${e.REPO_URL}/blob/main/docs/submissions/${file}.md`}
                className="group flex items-start gap-3 rounded-[6px] border border-shoal bg-surface p-5 hover:border-ink"
              >
                <Mark size={20} className="mt-0.5 text-ink-2 group-hover:text-ink" />
                <span>
                  <span className="block font-semibold">{name} write-up</span>
                  <span className="block text-sm text-ink-2">Problem, builder-code use and demo steps.</span>
                </span>
              </a>
            ))}
          </div>
          <p className="mt-6 max-w-[44rem] text-sm text-ink-2">
            Source, research notes and the legal checklist for duels are in the{" "}
            <a className="underline underline-offset-4 hover:text-ink" href={e.REPO_URL}>
              repository
            </a>
            . Real-money duel stakes are switched off; see the legal checklist before anyone changes that.
          </p>
        </section>
      </main>
      <SuiteFooter builderCode={e.BUILDER_CODE} links={links} />
    </>
  );
}
