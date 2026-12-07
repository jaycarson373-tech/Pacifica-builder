/* Copied into each app by scripts/sync-shared.mjs. Edit shared/src, then run `node scripts/sync-shared.mjs`. */
import type { ReactNode } from "react";

export type SuiteApp = "hub" | "duel" | "mm" | "carry";

export interface SuiteLinks {
  hub: string;
  duel: string;
  mm: string;
  carry: string;
}

export const PRODUCT_NAMES: Record<SuiteApp, string> = {
  hub: "Fathom",
  duel: "Duel",
  mm: "Maker",
  carry: "Carry",
};

/** Default local ports: hub 3000, duel 3001, mm 3002, funding-arb 3003. */
export function suiteLinks(env: Record<string, string | undefined> = process.env): SuiteLinks {
  return {
    hub: env.SUITE_HUB_URL || "http://localhost:3000",
    duel: env.SUITE_DUEL_URL || "http://localhost:3001",
    mm: env.SUITE_MM_URL || "http://localhost:3002",
    carry: env.SUITE_CARRY_URL || "http://localhost:3003",
  };
}

/** Lead-line mark: a sounding line with fathom ticks and a lead weight. Our own mark, not Pacifica's. */
export function Mark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M12 1.5v13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.5 4.5h5M10.5 8h3M9.5 11.5h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M9.6 15h4.8l1.6 7H8z" fill="currentColor" />
    </svg>
  );
}

export function SuiteHeader({ current, links, right }: { current: SuiteApp; links: SuiteLinks; right?: ReactNode }) {
  const items: { id: SuiteApp; href: string }[] = [
    { id: "duel", href: links.duel },
    { id: "mm", href: links.mm },
    { id: "carry", href: links.carry },
  ];
  return (
    <header className="border-b border-shoal bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75 sticky top-0 z-20">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <a href={links.hub} className="flex items-center gap-2 text-ink">
          <Mark size={22} />
          <span className="display text-[1.05rem] leading-none">Fathom</span>
          {current !== "hub" && (
            <span className="text-ink-2 font-semibold">{PRODUCT_NAMES[current]}</span>
          )}
        </a>
        <nav aria-label="Fathom suite" className="ml-auto flex items-center gap-1 text-sm">
          {items.map((it) => (
            <a
              key={it.id}
              href={it.href}
              aria-current={it.id === current ? "page" : undefined}
              className={
                "rounded px-2.5 py-1.5 font-medium " +
                (it.id === current ? "bg-ink text-paper" : "text-ink-2 hover:text-ink hover:bg-shoal-2")
              }
            >
              {PRODUCT_NAMES[it.id]}
            </a>
          ))}
          {right}
        </nav>
      </div>
    </header>
  );
}

/** Marks any number that came from the demo generator instead of a live API. */
export function DemoBadge({ reason, className = "" }: { reason?: string; className?: string }) {
  return (
    <span
      title={reason ? `Demo data: ${reason}` : "Demo data"}
      className={
        "inline-flex items-center gap-1.5 rounded-full border border-signal/60 bg-signal/15 px-2.5 py-0.5 text-xs font-semibold text-ink " +
        className
      }
    >
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />
      Demo data
    </span>
  );
}

export function LiveBadge({ label = "Live", className = "" }: { label?: string; className?: string }) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full border border-starboard/40 bg-starboard/10 px-2.5 py-0.5 text-xs font-semibold text-starboard " +
        className
      }
    >
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-starboard" aria-hidden="true" />
      {label}
    </span>
  );
}

export function SourceBadge({ live, reason, label }: { live: boolean; reason?: string; label?: string }) {
  return live ? <LiveBadge label={label} /> : <DemoBadge reason={reason} />;
}

export function SuiteFooter({ builderCode, links }: { builderCode: string; links: SuiteLinks }) {
  return (
    <footer className="mt-20 border-t border-shoal">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-ink-2 sm:flex-row sm:items-center sm:px-6">
        <p>
          Orders placed through Fathom carry builder code{" "}
          <code className="rounded bg-shoal-2 px-1.5 py-0.5 font-semibold text-ink">{builderCode}</code> on Pacifica.
          Not affiliated with Pacifica. Not financial advice.
        </p>
        <a className="sm:ml-auto underline underline-offset-4 hover:text-ink" href={links.hub}>
          About the suite
        </a>
      </div>
    </footer>
  );
}
