import { fetchPrices } from "@/shared/pacifica";
import { DemoBadge } from "@/shared/brand";
import { Chrome } from "@/components/chrome";
import { TradeTicket } from "@/components/trade-ticket";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function Trade() {
  const e = env();
  const prices = await fetchPrices(60);
  const symbols = prices.data.map((p) => p.symbol).sort();
  return (
    <Chrome active="/trade">
      <section className="pt-10 pb-8">
        <h1 className="display text-4xl sm:text-5xl">Trade ticket</h1>
        <p className="mt-3 max-w-[40rem] text-ink-2">
          Duel trades must carry builder code <strong className="text-ink">{e.BUILDER_CODE}</strong>. This ticket builds Pacifica requests with the code inside the
          signed data and has your wallet sign them.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!e.DUEL_TRADE_TICKET_ENABLED && (
            <span className="rounded-full border border-shoal bg-surface px-3 py-1 text-xs font-semibold">Preview mode: nothing is signed or sent</span>
          )}
          {!prices.live && <DemoBadge reason={prices.reason} />}
        </div>
      </section>
      <TradeTicket builderCode={e.BUILDER_CODE} maxFeeRate={e.BUILDER_MAX_FEE_RATE} enabled={e.DUEL_TRADE_TICKET_ENABLED} symbols={symbols} />
    </Chrome>
  );
}
