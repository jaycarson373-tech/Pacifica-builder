# Duel: legal checklist (Ontario / Canada)

Prepared 2026-12-06 as a research checklist for the owner, who is based in Ontario. **This is not legal
advice.** It summarizes public sources so a lawyer can be briefed quickly. Do not enable paid entry,
stakes, or cash-value prizes without written advice from Canadian gaming counsel.

## Current state of the code

- `DUEL_STAKES_ENABLED` defaults to false, and the only escrow code is a stub (`apps/duel/src/lib/stakes.ts`)
  that throws on every call even if the flag is true. `/api/stakes` returns 501.
- Duels are free to create and accept. Outcomes earn **points**. No payment, custody or escrow code exists.
- The rules page (`/rules`) is a draft written for a free contest.

## What the law says (summary of sources)

1. **The Criminal Code governs.** Part VII (ss. 197-209) prohibits gaming and betting; s. 207 lets only
   provincial governments conduct and manage lottery schemes (in Ontario: OLG and iGaming Ontario under AGCO
   oversight). There is no general licence for a private company to run its own paid game.
   Sources: Chambers *Gaming Law 2026: Canada* (chambers.com, read 2026-12-06); Legal 500 Canada gaming guide.
2. **"Game" means chance or mixed chance and skill** (s. 197(1)). Canada does **not** use the US
   "predominantly skill" test: any built-in element of chance makes it mixed. Games of chance or mixed chance
   and skill are illegal lotteries **unless no consideration is paid to enter, play or win**.
   Source: Chambers 2026. The Ontario Court of Appeal held a skill-heavy machine game ("GotSkill") was still
   mixed chance and skill (2019 ONCA 648); see Gowling WLG, *Online prize competitions* (2026).
3. **A trading duel has a large chance element.** PnL depends on market moves no player controls, so a court
   would very likely treat a duel as mixed chance and skill. Paying to enter a duel for a prize, or two players
   staking against each other, would then be an illegal lottery or bet (s. 206; betting provisions ss. 201-202),
   and taking a cut would add common-betting-house / bookmaking exposure.
4. **Paid fantasy-style contests left Ontario.** AGCO's Registrar's Standards for Internet Gaming classify fantasy
   sports as sports betting; DraftKings and FanDuel shut paid DFS in Ontario rather than run it under iGO.
   Sources: Chambers 2025; Covers.com (2024-03, 2025-06-23).
5. **Free entry plus a skill-testing question is the usual contest structure, but not a universal shield.**
   Gowling (2026): free entry addresses consideration; the skill question addresses "pure chance"; s. 206(1)(f)
   still catches disposing of property by mixed chance and skill where participants pay.
6. **Contest disclosure rules.** Competition Act s. 74.06 requires fair disclosure for promotional contests
   (number and value of prizes, regional allocation, chances of winning, skill requirement). Quebec has its own
   publicity-contest regime (Régie des alcools, des courses et des jeux); many sponsors exclude Quebec or comply
   separately. *Unverified details: confirm current Régie thresholds with counsel.*
7. **Trading itself.** Perpetual futures are derivatives. Whether Pacifica may serve Ontario residents is a
   securities question for Pacifica (OSC); other venues list Canada as restricted (e.g. Deribit). Pacifica's own
   jurisdiction terms were not found. **Unverified.** A duel product should not encourage use where the venue
   prohibits it.

## Features in this repo that need counsel's view before any prize has cash value

- [ ] **Builder fee as consideration.** Duel only counts orders sent with our builder code, and the builder
      earns a fee on those orders. If a prize is offered, a regulator could argue players pay (through fees we
      receive) for the chance to win. Possible mitigations: zero builder fee on duel orders (`BUILDER_FEE_RATE=0`
      for the duel ticket), or prizes not tied to fee-bearing activity. Ask counsel.
- [ ] **Holder bonus as consideration.** Holding `$TOKEN` multiplies points. If points decide a prize, buying the
      token is a purchase that improves your chance of winning. Options: exclude the multiplier from prize scoring
      (show it as cosmetic), or drop prizes. As shipped, the multiplier is display-only on the leaderboard and does
      not change duel outcomes.
- [ ] **Exchange trading fees.** Players pay Pacifica fees to compete. Counsel should say whether that is
      consideration when the operator is a third party and a free alternative entry is impossible.
- [ ] **Head-to-head stakes / escrow.** Treat as prohibited. Leave the stub refusing.

## Safer structure if prizes are wanted

- [ ] Free entry, no purchase necessary; no stake; no rake.
- [ ] Prizes funded by the sponsor, announced in advance, awarded on season points, capped value.
- [ ] Mathematical skill-testing question for Canadian winners; written official rules with Competition Act
      disclosures; odds statement framed for a skill contest.
- [ ] Eligibility: age of majority in the entrant's province (18 or 19), one account per person, exclude Quebec
      unless Régie compliance is done, exclude jurisdictions where Pacifica or contests are restricted.
- [ ] **Geofencing:** block prize eligibility by IP/country at registration (e.g. Vercel `x-vercel-ip-country`
      header) plus a residency attestation; re-check at prize claim with KYC-light verification.
- [ ] Holder multiplier excluded from prize scoring; builder fee waived for duel orders if counsel requires it.
- [ ] Anti-abuse review before awarding (the code already flags self-duels, same network, cross-trading, churn
      and minimum volume; a human should review flagged winners).
- [ ] Privacy: IP addresses are stored only as salted hashes (`IP_HASH_SALT`); publish a privacy notice
      (PIPEDA). Email marketing needs CASL consent.
- [ ] Tax: prizes to Canadian residents are generally not taxable to winners, but confirm sponsor reporting.

## Questions to bring to a lawyer

1. Is a free, points-only trading duel with no cash-value prize outside Part VII entirely? (Expected yes.)
2. With sponsor-funded season prizes, do builder fees or Pacifica trading fees count as consideration?
3. Does a token-holder points multiplier convert the contest into a paid one if points decide prizes?
4. Is any form of paid head-to-head (entry fee, stakes, escrow) possible for a private operator in Ontario,
   e.g. through iGaming Ontario registration? (Expected: not for a solo operator; needs a registered operator.)
5. Quebec: register, comply, or exclude?
6. Exposure for operating a site used by Ontario residents to trade on an offshore perps venue.

## Sources

- Chambers and Partners, *Gaming Law 2026: Canada, Law and Practice* (chambers.com) and 2023-2025 editions.
- Gowling WLG, *Online prize competitions* (2026) and *Demystifying contest laws in Canada* (2023).
- Legal 500, Canada gaming guide (s. 197 definitions).
- Torys LLP, *Cross-border betting and gaming for Ontario* (2025-11): Reference re iGaming Ontario, ONCA 2025-11-11.
- Covers.com: Ontario DFS coverage (2024-03, 2025-06-23).
- IAGR, *Legal update: games of skill* (GotSkill, 2019 ONCA 648).
All read through web search on 2026-12-06.
