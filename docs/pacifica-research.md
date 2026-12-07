# Pacifica research notes

Compiled 2026-12-06 for the PvP, Wave Finance and Motion xyz builder entries. Every claim has a source and the date it was read.
**Unverified** marks anything not confirmed from a primary source, or that could not be tested live
(this build sandbox blocks `api.pacifica.fi` and the other exchange APIs, so no endpoint was called).

Legend: **[docs]** Pacifica's own GitBook docs. **[mirror]** third-party mirror of Pacifica docs.
**[3p]** third-party article. **[blocked]** URL the research tool could not open.

## 1. Builder Program

| Item | Finding | Source |
|---|---|---|
| What it is | Third-party developers ("builders") earn fees on orders they send for users. A user must approve a builder code before it can be used on any of their orders. | [docs] pacifica.gitbook.io/docs/programs/builder-program (read 2026-12-06, stored copy) |
| Rewards | Up to **10,000,000 points** set aside for teams building on the program. | same |
| Dates | On 2026-03-12 the builder rewards program was extended by three months: "volume two" runs **2026-03-12 to 2026-06-12**. | same |
| After 2026-06-12 | **Unverified.** The docs page read on 2026-12-06 still shows the June end date; no newer extension found in search. Ask Pacifica ops whether a volume three is running before submitting. | - |
| Judging | Rewards are distributed "based on each team's contribution to Pacifica's growth"; only teams that make significant contributions are eligible. **No public rubric, weighting, or deadline for submissions.** | [docs] builder-program; [mirror] mintlify.wiki/pacifica-fi/docs-migrate/platform/builder-program (search snippet 2026-12-06) |
| Multiple entries per person | **Not addressed in the docs. Unverified.** Points go to "teams", judged on contribution, so three products from one builder are probably judged together or separately at Pacifica's discretion. Confirm with ops. | - |
| Getting a builder code | Email ops@pacifica.fi, open a Discord ticket (discord.gg/pacifica), or message @PacificaTGPortalBot on Telegram. | [docs] builder-program |
| Hackathon | A search snippet shows a "Pacifica Hackathon" page (one-month online event; teams must use the Pacifica API and/or builder code; registration via Google Form; Elfa AI partner). Fetching it on 2026-12-06 returned "Page not found", so it is likely over. **Unverified.** | [docs] pacifica.gitbook.io/docs/hackathon/pacifica-hackathon |
| Points program (context) | Weekly points every Thursday 00:00 UTC since 2025-09-04; a third-party guide (2026-08-20) cites 10,000,000 points per week. No token yet. | [docs] programs/points-program; [3p] intercom.help/cryptoreferralcodes article 16540288 |

## 2. Builder codes: API

Base URL `https://api.pacifica.fi/api/v1` (testnet `https://test-api.pacifica.fi/api/v1`, [3p]).

| Purpose | Endpoint | Notes |
|---|---|---|
| User approves code | `POST /account/builder_codes/approve` | Signed op type `approve_builder_code`, data `{builder_code, max_fee_rate}`. Example uses `expiry_window: 5000`. |
| List approvals | `GET /account/builder_codes/approvals?account=` | Returns `[{builder_code, description, max_fee_rate, updated_at}]`. |
| Revoke | `POST /account/builder_codes/revoke` | Op type `revoke_builder_code`, data `{builder_code}`. |
| Orders carrying a code | `POST /orders/create_market`, `/orders/create`, `/orders/stop/create`, `/positions/tpsl` | `builder_code` is optional and goes **inside the signed `data`**. For TP/SL it is top-level only, not inside `take_profit`/`stop_loss`. WebSocket equivalents: `create_market_order`, `create_limit_order`, `create_stop_order`, `set_position_tpsl`. |
| Update builder fee | `POST /builder/update_fee_rate` | Builder owner signs `update_builder_code_fee_rate` with `{builder_code, fee_rate}`. |
| Builder overview | `GET /builder/overview?account=` | **Response fields undocumented publicly. Unverified.** |
| Builder trades | `GET /builder/trades?builder_code=` | **Response fields undocumented. Unverified.** |
| Builder leaderboard | `GET /leaderboard/builder_code?builder_code=` | **Response fields undocumented. Unverified.** |
| User trades by code | `GET /trades/history?account=&builder_code=` | Listed on the builder page. The trade-history reference page does **not** list `builder_code` as a param; PvP sends it and also drops any row that states a different code. |

Rules ([docs] builder-program, read 2026-12-06):
- Codes are alphanumeric, max 16 chars. Errors: 400 bad format, 403 not approved or `max_fee_rate` too low, 404 unknown code.
- An order is rejected if the code does not exist, the user has not approved it, or the user's `max_fee_rate` is below the builder's `fee_rate`.
- Builder codes only affect Pacifica's fee logic; the builder fee is charged on top of normal fees ([mirror] says "applies your configured fee rate on top of the platform's standard fees").

CCXT's Pacifica implementation exposes `builder/overview`, `builder/trades` and `leaderboard/builder_code` as public endpoints ([3p] docs.ccxt.com/docs/exchanges/pacifica/implicit-api, 2026-12-06).

## 3. Signing

Source: [docs] api-documentation/api/signing/implementation (read 2026-12-06, stored copy) and signing/api-agent-keys.

1. Header `{type, timestamp (ms), expiry_window (ms, optional, default 30000)}`.
2. Message = header plus `data: {operation fields}` at the same level.
3. Recursively sort keys at every level, serialize compact JSON (`separators=(",", ":")`), UTF-8.
4. Ed25519-sign the bytes with the Solana key; base58-encode the signature.
5. Request body = `{account, agent_wallet, signature, timestamp, expiry_window, ...operation fields}`. No `type`, no `data` wrapper.
6. **API agent keys**: `account` stays the main wallet; the agent private key signs; `agent_wallet` = agent public key. Agent keys are created on the Pacifica frontend or via the Python SDK (`bind_agent_wallet` → `/api/v1/agent/bind`).
7. All POSTs need signing; GETs and WebSocket subscriptions do not ([docs] signing).
8. Op type for `/orders/create` is `create_order` (docs example). Op type for `/orders/create_market` is assumed `create_market_order` per the operation-types table pattern. **Unverified**: the operation-types page was only seen as a partial search snippet.

Implemented in `apps/duel/src/lib/pacifica-sign.ts` (wallet signs in browser) and `apps/mm/src/lib/sign.ts` (agent key, tweetnacl). Both have unit tests that check the exact sorted message.

## 4. Public market and account data

| Data | Endpoint | Shape (per docs) | Source |
|---|---|---|---|
| Market info | `GET /info` | specs incl. tick/lot size, funding | [docs] rest-api/markets/get-market-info |
| Prices (all) | `GET /info/prices` | `{symbol, funding, next_funding, mark, mid, oracle, open_interest (base), volume_24h (USD), yesterday_price, timestamp}` | [docs] websocket/subscriptions/prices; [mirror] mintlify markets |
| Order book | `GET /book?symbol=&agg_level=` | `{s, l: [bids[], asks[]], t}` with levels `{p, a, n}` | [mirror] mintlify markets |
| Candles | `GET /kline?symbol=&interval=1m&start_time=&end_time=`; mark candles `/kline/mark` | `{t, T, s, i, o, c, h, l, v, n}` | [mirror] |
| Recent trades | `GET /trades?symbol=` | `{event_type, price, amount, side, cause, created_at}` | [docs] get-recent-trades |
| Funding history | `GET /funding_rate/history?symbol=&limit=&cursor=` | `{oracle_price, bid_impact_price, ask_impact_price, funding_rate, next_funding_rate, created_at}`, `next_cursor`, `has_more`; limit default 100, max 4000 | [docs] get-historical-funding |
| Account | `GET /account?account=` | `{balance, fee_level, maker_fee, taker_fee, account_equity, ...}`; example fees maker 0.00015, taker 0.0004 | [mirror] mintlify account |
| Positions | `GET /positions?account=` | `{symbol, side: bid/ask, amount, entry_price, ...}` | [mirror] |
| Trade history | `GET /trades/history?account=&symbol=&start_time=&end_time=&limit=&cursor=` | `{history_id, order_id, client_order_id, symbol, amount, price, entry_price, fee, pnl, event_type, side: open_long/open_short/close_long/close_short, created_at, cause}` | [docs] get-trade-history (read 2026-12-06) |
| Account funding | `GET /funding/history?account=` | `{history_id, symbol, side, amount, payout, rate, created_at}` | [docs] get-funding-history |
| Equity history | `GET /portfolio?account=&time_range=7d` | `{account_equity, pnl, timestamp}` | [docs] get-account-equity-history |

Notes:
- **Funding interval is 1 hour.** Rate sampled every 5 s; the UI shows a TWAP of the next 1h rate ([mirror] mintlify platform/funding-rates). Motion xyz treats `funding` as hourly.
- **Trade-history doc inconsistencies** (read 2026-12-06): the table describes `price` as "current price" and `entry_price` as "price at which the trade executed", but the worked example (`close_short`, amount 0.1, price 1.1904, entry 1.176247, pnl -0.001415) only reconciles if `price` is the fill price and `entry_price` the position's average entry. The event_type table also swaps maker/taker in one place, and the example URL points at `/positions/history`. PvP uses `price` as the fill price and recomputes PnL itself.
- Whether `pnl` is net of `fee` is **unverified**; PvP recomputes realized PnL from fills and subtracts `fee` once.
- WebSocket host and full channel list were not read (page blocked). **Unverified.**
- Rate limits and API config keys exist (`/account/api_keys/*`, up to 5 per account) ([docs] rate-limits/api-config-keys).

## 5. Other venues used by Motion xyz

| Venue | Endpoint | Interval | Status |
|---|---|---|---|
| Hyperliquid | `POST https://api.hyperliquid.xyz/info` `{type: "metaAndAssetCtxs"}`, `{type: "l2Book", coin}`, `{type: "fundingHistory", coin, startTime}` | 1h (rate is hourly) | Known public API; not called from this sandbox. |
| Lighter | `GET https://mainnet.zklighter.elliot.ai/api/v1/funding-rates`, `/orderBookDetails`, `/orderBookOrders?market_id=&limit=`, `/fundings?market_id=&resolution=1h...` | Hourly funding, clamped to ±0.5%/h ([3p] docs.lighter.xyz/perpetual-futures/funding) | **Verified live 2026-12-07:** `/funding-rates` returns every listed exchange's rate normalized to 8h (divide by 8 for hourly); `/orderBookDetails` has `mark_price`, OI in base units; `/fundings` returns `rate` as percent per hour with `direction` (side that pays). |

## 6. URLs the research could not open

Permission prompts timed out for these, so they were read only through search snippets or mirrors:
`pacifica.gitbook.io/docs` (root), `.../signing/implementation.md`, `.../rest-api/account/get-trade-history.md`,
`.../markets/get-historical-funding.md`, `.../markets/get-prices.md`, `.../markets/get-orderbook.md`.
`mintlify.wiki/pacifica-fi/docs-migrate/*` failed at the site. `api.pacifica.fi` and `pacifica.gitbook.io`
are blocked for `curl` from the build sandbox.

## 7. Open questions for Pacifica ops

1. Is the builder rewards program running after 2026-06-12, and what is the next evaluation date?
2. Are multiple products from one builder judged as one team or separately? One builder code or one per product?
3. Field schemas for `/builder/overview`, `/builder/trades`, `/leaderboard/builder_code`.
4. Does `/trades/history` accept `builder_code` as a filter, and does each row include `builder_code`?
5. Op type string for `/orders/create_market` (we assume `create_market_order`).
6. Jurisdiction restrictions: is Pacifica available to residents of Ontario / Canada?


## Live verification (2026-12-07, via a browser on the owner's machine)
- `GET /api/v1/info/prices`, `/book?symbol=` — field names match; `funding` is hourly (SOL 0.0000125 = Hyperliquid's base hourly rate).
- `GET /api/v1/funding_rate/history?symbol=&limit=` — rows: `funding_rate`, `next_funding_rate`, `oracle_price`, `bid/ask_impact_price`, `created_at`; cursor paging (`next_cursor`, `has_more`).
- `GET /api/v1/account?account=` — includes `taker_fee` 0.0004 and `maker_fee` 0.00015 at fee level 0.
- `GET /api/v1/trades/history?account=&builder_code=` — **the builder_code filter works** (100 trades -> 13 for code `test`). Rows: `history_id`, `order_id`, `symbol`, `side` (open_long/close_long/...), `amount`, `price`, `entry_price`, `fee`, `pnl`, `event_type`, `cause`, `created_at`. Rows do not echo `builder_code`.
- `GET /api/v1/builder/trades?builder_code=` — rows: `address`, `history_id` (same id as trades/history), `symbol`, `amount`, `price`, `builder_fee`, `created_at`.
- `GET /api/v1/builder/overview` requires `account` (the builder's own account), not `builder_code`.
- `GET /api/v1/leaderboard/builder_code?builder_code=` — per-trader `volume_1d/7d/30d/all_time`, `fees_*`, `address`, `username`.
- `GET /api/v1/leaderboard` — `limit` must be 10, 100, 1000 or 5000.
- Builder codes must be 3-16 alphanumeric characters (API validation message).
