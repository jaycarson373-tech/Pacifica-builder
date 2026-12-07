import { fetchPrices } from "@/shared/pacifica";
import { SuiteFooter, SuiteHeader, suiteLinks } from "@/shared/brand";
import { MakerConsole } from "@/components/console";
import { env } from "@/lib/env";
import { confluence, isStale, TIMEFRAMES } from "@/lib/fsvzo";
import { allSignals } from "@/lib/signals";

export const dynamic = "force-dynamic";

export default async function Page() {
  const e = env();
  const links = suiteLinks();
  const [prices, sig] = await Promise.all([fetchPrices(60), allSignals()]);
  const now = Date.now();
  const rows = [...sig.data.entries()].map(([symbol, s]) => ({
    symbol,
    cells: Object.fromEntries(TIMEFRAMES.map((tf) => [tf, s[tf] && !isStale(tf, s[tf]!, now, e.FSVZO_STALE_BARS) ? s[tf]!.signal : null])),
    ...confluence(s, now, e.FSVZO_STALE_BARS),
  }));
  const symbols = prices.data.map((p) => p.symbol).sort();

  return (
    <>
      <SuiteHeader current="mm" links={links} />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="pt-10 pb-8 md:pt-14">
          <h1 className="display max-w-[20ch] text-4xl sm:text-5xl">Quote both sides of Pacifica. Rehearse it first.</h1>
          <p className="mt-4 max-w-[42rem] text-ink-2">
            Tune a two-sided quoting strategy, replay it on the server against the live Pacifica book and recent candles, and lean it with FSVZO signals from TradingView. Live
            orders stay off until the operator turns them on, and every order carries builder code <strong className="text-ink">{e.BUILDER_CODE}</strong>.
          </p>
        </section>

        <MakerConsole symbols={symbols} initialRows={rows} matrixDemo={sig.demo} live={e.LIVE_TRADING} builderCode={e.BUILDER_CODE} claude={!!e.ANTHROPIC_API_KEY} />

        <section className="mt-12 grid gap-8 border-t border-shoal pt-10 md:grid-cols-2" aria-labelledby="hook">
          <div>
            <h2 id="hook" className="display text-2xl">
              Connect TradingView
            </h2>
            <ol className="mt-4 space-y-3 text-ink-2">
              <li>
                <strong className="text-ink">1.</strong> Set <code className="rounded bg-shoal-2 px-1">TV_WEBHOOK_SECRET</code> on the server{" "}
                {e.TV_WEBHOOK_SECRET ? "(set)" : "(not set: the webhook answers 503)"}.
              </li>
              <li>
                <strong className="text-ink">2.</strong> On each FSVZO chart (one per symbol and timeframe), create an alert with webhook URL <code className="rounded bg-shoal-2 px-1">/api/webhook/tradingview</code> on this site.
              </li>
              <li>
                <strong className="text-ink">3.</strong> Paste the message below, setting signal to long, short or flat for that alert condition.
              </li>
            </ol>
          </div>
          <pre className="self-start overflow-x-auto rounded bg-ink p-4 text-xs leading-relaxed text-paper">{`{
  "secret": "<TV_WEBHOOK_SECRET>",
  "symbol": "{{ticker}}",
  "timeframe": "{{interval}}",
  "signal": "long",
  "price": {{close}},
  "indicator": "FSVZO"
}`}</pre>
        </section>
      </main>
      <SuiteFooter current="mm" builderCode={e.BUILDER_CODE} links={links} />
    </>
  );
}
