import { SuiteFooter, SuiteHeader, suiteLinks } from "@/shared/brand";
import { env } from "@/lib/env";

const SECTIONS = [
  ["/", "Duels"],
  ["/leaderboard", "Leaderboard"],
  ["/trade", "Trade ticket"],
  ["/token", "Holders"],
  ["/rules", "Rules"],
] as const;

export function Chrome({ children, active }: { children: React.ReactNode; active: (typeof SECTIONS)[number][0] | null }) {
  const links = suiteLinks();
  return (
    <>
      <SuiteHeader current="duel" links={links} />
      <nav aria-label="Duel sections" className="border-b border-shoal bg-surface/60">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          {SECTIONS.map(([href, label]) => (
            <a
              key={href}
              href={href}
              aria-current={active === href ? "page" : undefined}
              className={
                "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium " +
                (active === href ? "border-port text-ink" : "border-transparent text-ink-2 hover:text-ink")
              }
            >
              {label}
            </a>
          ))}
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 sm:px-6">{children}</main>
      <SuiteFooter current="duel" builderCode={env().BUILDER_CODE} links={links} />
    </>
  );
}
