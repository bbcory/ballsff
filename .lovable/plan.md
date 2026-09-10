# Trade Calculator (league-specific)

A new locked section that values any two sides of a trade using the ESPN player data the site already pulls. No second player database, no new toggles, no changes to the existing refresh flow or other pages.

## What you get

- New top-menu link **Trade Calc**, gated by the password `trade1` (stays unlocked for the rest of the browser session, same feel as the commissioner PIN).
- Two trade sides, phone-friendly search, tap to add/remove player chips.
- Live raw totals, adjusted totals, stacked comparison bars.
- Big verdict (Fair / Slight edge / Clear win / Lopsided) with the gap percentage.
- Per-player breakdown showing every modifier applied, plus the package and waiver-fill math — nothing hidden.
- Short "How it works" panel and a Reset button.
- Kickers and defenses are excluded from search and always worth 0, so they can never swing a verdict.

## Player data being reused

From the existing ESPN catalog (`espn-players.server.ts`) — no parallel table:

- `playerId`, `name`, `position`, `proTeam`, `injury`, `onTeamId`
- `seasonProjection` (ESPN PPR points), `weekProjection`, `seasonPoints`, `percentOwned`

Two fields get added to that same catalog record (not a new table):

- `projReceptions` — season projected receptions, needed for the TE-premium correction.
- `byeWeek` — from ESPN's pro-team schedule, used for games remaining.

## League scoring

ESPN default, with TE receptions at 1.25 instead of 1.00. Since ESPN's projections are 1.0 PPR, TE points are corrected as `espnPoints + 0.25 * receptions` and nothing else. All other positions use ESPN points as-is.

## Valuation module (single file)

All math lives in `src/lib/trade-value.ts`; UI components contain no formulas.

- Replacement level from the current pool: QB 12th, RB 25th, WR 27th, TE 13th (last player if the pool is shorter).
- `vorp = max(0, leaguePoints - replacementPoints)`; `score = vorp ^ 1.20`; `baseTV = 10000 * score / max score across QB/RB/WR/TE`.
- Modifiers, multiplied: games remaining (vs. best at position), availability (Active 1.00, Q 0.94, D 0.70, O 0.45, IR 0.10, SUS 0.35), playoff 1.00 (range 0.94–1.06 reserved), volatility `clamp(1 - 0.04 * z, 0.93, 1.00)` with z = 0 default, TE flex bonus 1.03 for the top 8 TEs by VORP. K and D/ST final value 0.
- Games remaining = weeks left through week 17, minus the player's bye if it hasn't passed.
- Side math: `adjustedSide = rawSide * packageMult + waiverFill`, with packageMult 1.10 / 1.04 / 1.00 for 1 / 2 / 3+ assets and `waiverFill = 450 * max(0, sent - received)`.
- Gap thresholds: ≤5% Fair, ≤10% Slight edge, ≤18% Clear win, else Lopsided.

## Technical notes

- `src/lib/espn-players.server.ts`: add projected receptions (season projection stat split) and bye week from ESPN's pro-team schedule endpoint; existing catalog consumers are unaffected.
- `src/lib/trade-value.ts`: pure valuation module, no React.
- `src/routes/_league/trade-calc.tsx`: new route, reuses `espnPlayerCatalogQuery` and existing panel/typography styles.
- Nav entry added in `src/routes/_league/route.tsx` only; no other pages touched.
- The `trade1` gate is a simple client-side unlock (session-scoped), matching how the commissioner PIN already works — it keeps casual visitors out, not a security boundary.
