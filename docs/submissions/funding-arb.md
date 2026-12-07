# Motion xyz: cross-venue funding arbitrage with a Pacifica leg

**Live app:** `SUITE_CARRY_URL` (Vercel project `motion-xyz`, root `apps/funding-arb`)
**Builder code:** `MOTION` (placeholder until Pacifica confirms one shared code or one per app; set with `BUILDER_CODE`)

## Problem

Funding dashboards compare raw rates across venues that settle on different intervals, and ignore what it costs
to get in and out. A 4h venue at -0.20% next to a 1h venue at -0.05% looks like a 0.15% spread; it is zero.
Traders farming Pacifica points also want to know which delta-neutral pairs are cheap to hold, not only which
are profitable.

## What it does

- Pulls funding, marks and open interest from **Pacifica, Hyperliquid and Lighter** public endpoints on the
  server (30 s data cache), each with its own demo fallback and status badge.
- **Per-hour normalization** before any comparison (`toHourly(raw, intervalHours)`); mixed intervals are flagged.
- For the top pairs, walks each venue's live order book at your size to price **execution cost**: half-spread
  twice plus slippage, open and close, both legs, plus taker fees (Pacifica's includes our builder fee).
- Ranks every pair by **net APR** over your hold, with gross APR, round-trip cost, **breakeven hours**, basis,
  thin-book and large-basis flags.
- **Points mode:** pairs with a Pacifica leg are tinted and tagged "Points" when they cost less than
  `POINTS_MAX_COST_APR` to hold, since that volume earns Pacifica points.
- **Position calculator:** size, hold and leverage give funding collected, fees, slippage, net, net APR,
  breakeven and margin for both legs.
- **Funding history chart:** 7 days of hourly funding for both legs, annualized, with crosshair tooltip and a
  table view.

## How the builder code is used

- The Pacifica leg of any pair is the leg Motion xyz would route, and it is always built with `builder_code`
  (see `/api/execute`). Execution is disabled by default (`ARB_EXECUTION_ENABLED=false` returns 403; true
  returns a dry-run leg plan only; a real executor must write an idempotent audit row before either leg).
- Our builder fee is added to Pacifica's taker fee in every cost and APR figure, so the attribution cost is
  visible and honest.

## Demo steps

1. Open the app with no env vars; each venue shows Live or Demo.
2. Change size to $100,000 and rescan: execution cost rises and thin books get flagged.
3. Filter **Has Pacifica leg**, then **Points**.
4. Click a row: the calculator and funding chart load; hover the chart for hourly values.
5. `curl -X POST $URL/api/execute` shows execution is off.
6. `cd apps/funding-arb && npm test` runs the normalization, scan, exec-cost and calculator tests.
