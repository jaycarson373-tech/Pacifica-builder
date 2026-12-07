import { PRODUCT_NAMES, SuiteFooter, SuiteHeader, suiteLinks } from "@/shared/brand";
import { env } from "@/lib/env";

// Read env per request so app URLs can change in Vercel without a rebuild.
export const dynamic = "force-dynamic";

const APPS = [
  {
    id: "duel" as const,
    doc: "duel",
    color: "bg-port",
    line: "Head-to-head perps duels on Pacifica.",
    body: "Challenge another trader to a 24-hour, 3-day or 7-day duel. Fills that carry the builder code are scored on the server by ROI, so a small account can beat a big one. Free to enter.",
  },
  {
    id: "mm" as const,
    doc: "mm",
    color: "bg-signal",
    line: "Market-making strategies, tested against the live Pacifica book.",
    body: "Set spread, inventory skew and size, replay them in a paper simulator, see the cost per $1M of volume, and feed in TradingView signals. Live quoting stays off until you turn it on.",
  },
  {
    id: "carry" as const,
    doc: "funding-arb",
    color: "bg-starboard",
    line: "Funding spreads across Pacifica, Hyperliquid and Lighter.",
    body: "Rates are normalized per hour, then charged for fees, spread and slippage at your size. Net APR, breakeven hours, a position calculator and funding history. Pacifica legs are marked for points.",
  },
];

export default function Home() {
  const e = env();
  const links = suiteLinks();

  return (
    <>
      <SuiteHeader current="hub" links={links} />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="pt-12 pb-12 md:pt-20">
          <h1 className="display text-[2.6rem] sm:text-6xl">Three trading tools built on Pacifica.</h1>
          <p className="mt-6 max-w-[40rem] text-lg text-ink-2">
            Pacifica is the perpetuals exchange on Solana. Each app below is independent and puts its own Pacifica builder code inside
            the signed data of every order it builds, so its fills are attributed and auditable.
          </p>
        </section>

        <section aria-label="Apps">
          <ul className="divide-y divide-shoal border-y border-shoal">
            {APPS.map((a) => (
              <li key={a.id} className="grid gap-4 py-8 md:grid-cols-[12rem_1fr_auto] md:gap-8">
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-8 w-1.5 rounded-full ${a.color}`} aria-hidden="true" />
                  <h2 className="display text-2xl">{PRODUCT_NAMES[a.id]}</h2>
                </div>
                <div className="max-w-[44rem]">
                  <p className="text-lg font-semibold">{a.line}</p>
                  <p className="mt-2 text-ink-2">{a.body}</p>
                  <a className="mt-3 inline-block text-sm text-ink-2 underline underline-offset-4 hover:text-ink" href={`${e.REPO_URL}/blob/main/docs/submissions/${a.doc}.md`}>
                    Write-up
                  </a>
                </div>
                <div className="md:pt-1">
                  <a className="btn whitespace-nowrap" href={links[a.id]}>
                    Open {PRODUCT_NAMES[a.id]}
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[44rem] text-sm text-ink-2">
            Source code is in the{" "}
            <a className="underline underline-offset-4 hover:text-ink" href={e.REPO_URL}>
              repository
            </a>
            . Real-money duel stakes are switched off.
          </p>
        </section>
      </main>
      <SuiteFooter current="hub" links={links} />
    </>
  );
}
