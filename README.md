# Fathom: a Pacifica builder suite

Three trading tools for [Pacifica](https://pacifica.fi), the perpetuals exchange on Solana, plus a hub site.
Every order the suite builds carries one Pacifica **builder code** (default `FATHOM`), so all volume is
attributed for the Pacifica Builder Program.

| App | What it is | Folder |
|---|---|---|
| **Hub** | Landing page: the three tools, the builder code, submission links | `apps/hub` |
| **Duel** | Free PvP perps duels (24h / 3d / 7d), scored server-side from builder-code fills; leaderboard; token holder board | `apps/duel` |
| **Maker** | Market-maker config, server-side paper simulator on the live book, FSVZO TradingView webhook, Claude bias assistant, gated live quoting | `apps/mm` |
| **Carry** | Funding arb across Pacifica, Hyperliquid and Lighter: per-hour normalization, execution cost at size, net APR, breakeven, points mode | `apps/funding-arb` |

Every app is a self-contained Next.js 15 (App Router, TypeScript, Tailwind 4) project with its own
`package.json` and `package-lock.json`. Each runs with **zero env vars**: anything it cannot reach is replaced by
generated data with a visible "Demo data" badge. Exchange APIs are never called at build time.

Docs:
- `docs/pacifica-research.md`: builder program, builder-code API, signing, endpoints, with sources, dates and what is unverified.
- `docs/legal-checklist.md`: Ontario / Canada contest and gaming notes for Duel. Stakes are disabled.
- `docs/submissions/duel.md`, `mm.md`, `funding-arb.md`: one write-up per entry.

## Deploy on Vercel (4 projects, one repo)

Import the repo four times. For each project set **Root Directory** as below; framework preset Next.js,
default build command. Node 20+.

| Vercel project | Root Directory | Required env | Optional env |
|---|---|---|---|
| `fathom-hub` | `apps/hub` | none | `BUILDER_CODE`, `BUILDER_FEE_RATE`, `REPO_URL`, `SUITE_*_URL` |
| `fathom-duel` | `apps/duel` | none | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BUILDER_CODE`, `BUILDER_FEE_RATE`, `BUILDER_MAX_FEE_RATE`, `DUEL_TRADE_TICKET_ENABLED`, `MIN_DUEL_VOLUME_USD`, `DUEL_TOKEN_MINT`, `DUEL_TOKEN_SYMBOL`, `HELIUS_API_KEY`, `HOLDER_BONUS_TIERS`, `IP_HASH_SALT`, `SUITE_*_URL` (`DUEL_STAKES_ENABLED` stays false) |
| `fathom-mm` | `apps/mm` | none | `TV_WEBHOOK_SECRET`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AGENT_KEY_ENCRYPTION_SECRET`, `LIVE_TRADING`, `PACIFICA_MAKER_FEE`, `PACIFICA_TAKER_FEE`, `FSVZO_STALE_BARS`, `BUILDER_*`, `SUITE_*_URL` |
| `fathom-carry` | `apps/funding-arb` | none | `ARB_EXECUTION_ENABLED`, `HOLD_HOURS`, `DEFAULT_NOTIONAL_USD`, `MIN_NET_APR`, `POINTS_MAX_COST_APR`, venue fees, `LIGHTER_FUNDING_INTERVAL_HOURS`, API URL overrides, `BUILDER_*`, `SUITE_*_URL` |

Set the same four links in every project so the suite nav works:
`SUITE_HUB_URL`, `SUITE_DUEL_URL`, `SUITE_MM_URL`, `SUITE_CARRY_URL`. Each app's `.env.example` lists every
variable with its default. All env is read server-side and parsed with zod; nothing is `NEXT_PUBLIC_`.

### Feature flags (all default off)

| Flag | App | When off |
|---|---|---|
| `DUEL_STAKES_ENABLED` | duel | Free duels only. The escrow stub refuses even when on. |
| `DUEL_TRADE_TICKET_ENABLED` | duel | Ticket shows the exact message to sign; nothing is signed or sent. |
| `LIVE_TRADING` | mm | Orders return a dry-run preview after an audit row is written. |
| `ARB_EXECUTION_ENABLED` | funding-arb | `/api/execute` returns 403 (on: dry-run plan only). |

## Supabase setup

Duel and Maker use Supabase when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set; otherwise they keep data
in memory (fine for demos, lost on restart).

1. Create a Supabase project.
2. Open SQL Editor and run `supabase/schema.sql` (tables: `duel_players`, `duels`, `duel_results`,
   `duel_stake_audit`, `fsvzo_signals`, `order_audit`, `agent_keys`). RLS is enabled with no public policies.
3. Copy the project URL and the **service role** key into the Duel and Maker Vercel projects. Never expose the
   service role key to the browser.
4. For Maker agent-key storage also set `AGENT_KEY_ENCRYPTION_SECRET` (32+ random chars).

## Local development

```bash
cd apps/<app>
npm install
npm run dev        # hub :3000, duel :3001, mm :3002, funding-arb :3003
npm run build
npm test           # duel, mm, funding-arb (vitest)
```

Shared UI and the Pacifica client live in `shared/src` and are **copied** into each app's `src/shared` so every
Vercel root stays self-contained. After editing `shared/src`, run `node scripts/sync-shared.mjs` and commit both.

## Builder code flow

1. User approves the code once by signing `approve_builder_code` with a `max_fee_rate` (Duel trade ticket).
2. Fathom puts `builder_code` inside the signed `data` of each order (Duel: wallet-signed market orders;
   Maker: agent-key-signed post-only limit orders, which refuse to build without a code; Carry: the Pacifica leg).
3. Pacifica attributes the fills; Duel reads them back with `/trades/history?builder_code=` for scoring.

Safety rules applied: flags default false, idempotency key plus audit row before any order leaves the server,
dry-run gating, no secrets in client code, no keys in logs.

## Visual identity

Own marks only (a lead-line sounding weight). Nautical-chart palette: chart paper `#eef3ef`, navy ink `#102a43`,
port red `#c8372d` and starboard green `#1f7a5a` for the two sides of a duel, signal amber `#e9a92b`, sea blue
`#0a78b5`. One typeface, Archivo, with its expanded width for display.
