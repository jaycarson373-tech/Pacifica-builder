# Wave Finance: market maker and AI-assisted quoting for Pacifica

**Live app:** `SUITE_MM_URL` (Vercel project `wave-finance`, root `apps/mm`)
**Builder code:** `WAVE` (placeholder until Pacifica confirms one shared code or one per app; set with `BUILDER_CODE`)

## Problem

Pacifica's points reward volume, and a lot of that volume is market making. Most traders who try it lose money
to spread and inventory without knowing what $1M of volume really costs them. They need a way to tune a
quoting strategy against real Pacifica conditions before risking funds, and a safe path to go live.

## What it does

- **Strategy config:** half-spread, inventory skew, quote size, max inventory, and FSVZO bias (bps per unit of
  signal confluence). Saved locally.
- **Paper simulator (server-side):** pulls the live Pacifica book (for the market's spread) and recent 1-minute
  candles, recomputes inventory-aware quotes at every candle, and fills a quote only when the candle trades
  through it. Reports net PnL, volume, fills, max inventory, equity and inventory curves. Falls back to badged
  demo data when Pacifica is unreachable.
- **Cost per $1M volume:** taker and maker cost including our builder fee, and what the simulated strategy
  actually made or lost per $1M. The number a points farmer needs.
- **FSVZO webhook:** `POST /api/webhook/tradingview` with a shared secret (constant-time compare), accepts
  TradingView `{{interval}}` values, stores the latest signal per symbol and timeframe (1m to 4h), and shows a
  timeframe matrix with sqrt-of-minutes weighted confluence and staleness.
- **Bias assistant:** with `ANTHROPIC_API_KEY`, Claude weighs confluence, recent returns, volatility and funding
  and suggests a bias with a rationale. Server-side only, suggestion only; without a key a rule-based bias is
  shown.
- **Live quoting (off by default):** `LIVE_TRADING=false` returns dry-run previews. When enabled, orders are
  post-only (`ALO`) limit orders.

## How the builder code is used

- `limitOrderData()` refuses to build an order without a valid builder code; the code always sits inside the
  signed `data`. A unit test covers this.
- Orders are signed with the user's **Pacifica API agent key** (account = main wallet, `agent_wallet` = agent
  pubkey). The key is either kept in the browser tab (signed locally; the server verifies the signed payload
  matches the order and still carries our code) or stored server-side encrypted with AES-256-GCM. Keys are
  never logged or returned.
- Before any order leaves the server, an audit row keyed by the order's idempotency key (`client_order_id`) is
  written; a reused key is refused, so a retry can never double-send.
- The builder fee is part of every cost figure, so users see exactly what attribution costs them.

## Demo steps

1. Open the app with no env vars: a simulation runs on load (demo-badged in sandboxes without Pacifica access).
2. Change half-spread or skew and rerun; compare the cost-per-$1M table.
3. In the FSVZO matrix, click **Use** on a row to apply its confluence, or ask the bias assistant and apply.
4. Set `TV_WEBHOOK_SECRET` and send:
   `curl -X POST $URL/api/webhook/tradingview -d '{"secret":"...","symbol":"BINANCE:SOLUSDT.P","timeframe":"240","signal":"long"}'`
   and the matrix updates within 30 s.
5. In Live quoting, enter an account and click **Preview bid**: the response shows the audit write and the exact
   signing message with `builder_code`. Repeat with the same key to see the idempotency refusal (API).
6. `cd apps/mm && npm test` runs quoting, simulator, FSVZO and signing tests.
