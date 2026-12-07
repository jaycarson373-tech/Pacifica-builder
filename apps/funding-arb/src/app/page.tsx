import { SourceBadge, SuiteFooter, SuiteHeader, suiteLinks } from "@/shared/brand";
import { Board } from "@/components/board";
import { loadScan } from "@/lib/data";
import { env } from "@/lib/env";
import { VENUE_LABEL } from "@/lib/types";

// Exchange APIs must never be called at build time; every request renders fresh,
// and venue fetches use a 30s data cache.
export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Page({ searchParams }: { searchParams: SP }) {
  const e = env();
  const sp = await searchParams;
  const notional = clamp(Number(sp.notional) || e.DEFAULT_NOTIONAL_USD, 100, 5_000_000);
  const hold = clamp(Number(sp.hold) || e.HOLD_HOURS, 1, 24 * 90);
  const scan = await loadScan(notional, hold);
  const links = suiteLinks();
  const allLive = scan.venues.every((v) => v.live);

  return (
    <>
      <SuiteHeader current="carry" links={links} />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="pt-10 pb-8 md:pt-14">
          <h1 className="display max-w-[18ch] text-4xl sm:text-5xl">Funding spreads, per hour, after costs.</h1>
          <p className="mt-4 max-w-[40rem] text-ink-2">
            Short where funding is highest, long where it is lowest. Every rate below is converted to an hourly rate before it
            is compared, then charged for taker fees, half the spread and slippage at your size.
          </p>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Data sources">
            {scan.venues.map((v) => (
              <li key={v.venue} className="flex items-center gap-2 rounded-full border border-shoal bg-surface py-1 pr-1 pl-3 text-sm">
                <span className="font-semibold">{VENUE_LABEL[v.venue]}</span>
                <span className="text-ink-2 num">{v.markets} markets</span>
                <SourceBadge live={v.live} reason={v.reason} />
              </li>
            ))}
          </ul>
          {!allLive && (
            <p className="mt-3 max-w-[44rem] text-sm text-ink-2">
              Venues marked demo could not be reached from this server, so their rows use generated numbers. Do not trade on
              demo rows.
            </p>
          )}
        </section>

        <form method="get" className="panel flex flex-wrap items-end gap-4 p-4" aria-label="Scan settings">
          <label className="grid gap-1 text-sm">
            <span className="text-ink-2">Size per leg (USD)</span>
            <input className="field w-40" type="number" name="notional" min={100} step={100} defaultValue={notional} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-ink-2">Hold (hours)</span>
            <input className="field w-28" type="number" name="hold" min={1} max={2160} defaultValue={hold} />
          </label>
          <button className="btn" type="submit">
            Rescan
          </button>
          <p className="text-sm text-ink-2 sm:ml-auto">
            Books priced for {scan.booksPriced} legs. Pacifica taker includes our {(e.BUILDER_FEE_RATE * 1e4).toFixed(1)} bps builder fee.
          </p>
        </form>

        <Board
          opportunities={scan.opportunities.slice(0, 80)}
          notional={notional}
          hold={hold}
          builderCode={e.BUILDER_CODE}
          executionEnabled={e.ARB_EXECUTION_ENABLED}
        />

        <section aria-labelledby="method" className="mt-16 grid gap-8 border-t border-shoal pt-10 md:grid-cols-3">
          <h2 id="method" className="display text-2xl md:col-span-3">
            How the numbers are made
          </h2>
          <div>
            <h3 className="font-semibold">Hourly first</h3>
            <p className="mt-1 text-ink-2">
              Pacifica, Hyperliquid and Lighter each settle hourly today, but the scanner divides each raw rate by its venue&apos;s
              interval anyway, so a 4h or 8h venue can be added without wrong spreads. Mixed intervals are flagged.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Costs at your size</h3>
            <p className="mt-1 text-ink-2">
              Open and close on both legs: taker fees, twice the half-spread, plus slippage from walking the visible book to your
              size. Net APR spreads those costs over your hold. Breakeven is how long the spread must last to pay them back.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Points mode</h3>
            <p className="mt-1 text-ink-2">
              Pairs with a Pacifica leg can be worth holding at a small loss for Pacifica points. Those rows are marked when net
              APR is above -{(e.POINTS_MAX_COST_APR * 100).toFixed(0)}%. The Pacifica leg is sent with builder code {e.BUILDER_CODE}.
            </p>
          </div>
        </section>
      </main>
      <SuiteFooter current="carry" builderCode={e.BUILDER_CODE} links={links} />
    </>
  );
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
