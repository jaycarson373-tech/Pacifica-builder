# PvP: head-to-head perps duels on Pacifica

**Live app:** `SUITE_DUEL_URL` (Vercel project `pvp`, root `apps/duel`)
**Builder code:** `PVP` (placeholder until Pacifica confirms one shared code or one per app; set with `BUILDER_CODE`)

## Problem

Trading competitions on perp DEXs are leaderboards: the biggest account wins, small traders tune out, and
there is no reason to bring a friend. Head-to-head is the format people actually share, but nobody offers it
on Pacifica, and a naive version is easy to game (self-duels, two accounts trading into each other).

## What it does

- Create a duel with a **24h, 3d or 7d** window and a tier label (Minnow, Dolphin, Whale), get a private
  invite link, and both players register their Pacifica account address.
- The clock starts when the challenger accepts. Starting equity is captured for both sides.
- Standings are computed **on the server** from Pacifica `GET /trades/history`, filtered to fills that carry
  our builder code inside the window. PnL is recomputed from in-window opens only (a position opened before
  the duel cannot bank old gains), open positions are marked to Pacifica's mark price, and fees are subtracted.
- Winner: highest **ROI** (net PnL / starting equity), so a $500 account can beat a $50k one. A minimum volume
  applies; under it you forfeit.
- Live duel page with the "tug" rope (the knot slides toward the leader), auto-refreshing every 30 s.
- Global leaderboard (points: win 100, draw 40, loss 25) and a holder board for a pump.fun token via Helius
  DAS, with a points multiplier for holders (display-only; never changes a duel result).
- Anti-abuse: self-duels refused (also a DB constraint), same-network registration flagged (salted IP hash),
  fills that look like the two players trading against each other flagged and, when heavy, voiding the duel,
  sub-30s churn flagged, minimum volume enforced. Real duels are never settled on demo data.
- **Free to enter.** Real-money stakes are off (`DUEL_STAKES_ENABLED=false`) and the escrow is a stub that
  refuses every call. See `docs/legal-checklist.md`.

## How the builder code is used

1. **Approve:** the PvP trade ticket asks the user's wallet (Phantom, Solflare, Backpack) to sign
   `approve_builder_code` with our code and a max fee rate (`BUILDER_MAX_FEE_RATE`).
2. **Trade:** the ticket builds `create_market_order` requests with `builder_code` inside the signed `data`,
   the wallet signs the sorted compact JSON, and a thin relay forwards it. The relay refuses any order whose
   `builder_code` is not ours, and it holds no keys. Every market order needs a UUID `client_order_id`
   (inside the signed data); the relay writes an `order_audit` row keyed by it before forwarding and refuses a
   reused key, so a retry can never fill twice.
3. **Score:** only fills carrying the code count (`/trades/history?builder_code=` plus a row-level check), so
   every duel is, by construction, Pacifica volume attributed to the builder code.

The ticket ships in preview mode (`DUEL_TRADE_TICKET_ENABLED=false`): it shows the exact message the wallet
would sign but sends nothing.

## Demo steps

1. Open the app with no env vars. Seeded demo duels appear, clearly badged "Demo data".
2. Create a duel: pick 24h, a tier, paste a Solana address and a handle. Copy the invite link.
3. Open the link in another browser, enter a different address, tick the rules box, accept. Using the same
   address is refused.
4. Watch the duel page: ROI, net PnL, unrealized, fees, volume, win rate, and integrity checks.
5. Open **Trade ticket**, connect a wallet, preview the approval and a market order to see `builder_code`
   inside the signed data.
6. Open **Leaderboard** (settled demo duel included) and **Holders** (set `DUEL_TOKEN_MINT` + `HELIUS_API_KEY`
   for live data).
7. `cd apps/duel && npm test` runs the scoring, anti-abuse and signing tests.
