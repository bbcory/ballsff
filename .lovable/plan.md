# Trade Calculator, rebuilt on your league's value model

The calculator currently runs its own separate math (ESPN-style projections, a power curve, generic modifiers). It has no idea what your rankings board says, what your league's scoring is, or who's actually starting. This rebuild makes it use the same value engine that powers your roster value metric and position rankings, adds a public market second opinion, and grades the deal by what it actually does to each team's lineup.

## What you'll get

**One trade, three readings**

1. **League value** (headline) — rest-of-season surplus above replacement in your exact scoring, ordered by your rankings board. Same numbers you see on Position Ranks, so a trade grade can never contradict your own board.
2. **Market check** — the public redraft market (FantasyCalc, 10-team full PPR) converted to the same scale, shown next to your value. When the two disagree sharply on a player, you get a flag saying so.
3. **Legacy formula** — the old calculator kept as a third column, so you can see what changed and why.

The final verdict blends league value and market, weighted toward your league (default 75/25) with a slider to shift it.

**Playoff weighting**

Values cover rest of season, with the fantasy playoff weeks counted heavier (default: playoff weeks worth double a regular week). Toggle it off for a pure rest-of-season read. Byes and games already missed are handled by the week-level projections, not a blanket modifier.

**Lineup impact, per team**

Under the headline, each team gets a before/after readout:

- projected starting-lineup points this week and per week rest-of-season
- which positions improved or got worse, and by how much
- roster count after the trade, with a warning if a side ends up short or over the limit
- a "starter upgrade vs depth loss" line, so 2-for-1 consolidations read honestly instead of being punished for shedding bodies

**Send it as a real offer**

One tap turns the graded package into an actual proposal in the Trade Center, using the existing trade flow, with the grade attached to the proposal note. Only available for teams you own (or any team if you're the commissioner).

**Transparency**

Every player row expands: rest-of-season projected points, replacement level at his position, surplus, board rank, market rank, role on his current team (starter / flex / depth), and the playoff-week share. No hidden multipliers.

## Public sources

- **FantasyCalc redraft values** — already cached in your database; this reuses that feed rather than adding a new one. Used as the market column and the divergence flag.
- **Sleeper weekly projections** — already cached; the basis for rest-of-season and playoff-week points.

No new third-party account or key is needed.

## Technical notes

- `src/lib/trade-value.ts` is rewritten as a thin layer over `src/lib/player-value.ts` + `player-value.server.ts`: it reuses `loadPlayerValues`, `replacementLevels`, `blendBoardOrder` and `scoreTeamRooms` instead of its own VORP/exponent/modifier stack. The current formula moves to `src/lib/trade-value-legacy.ts` unchanged and is used only for the third column and as a fallback when projections are unavailable.
- New `weeksWeighting` option in `player-value.server.ts` so rest-of-season totals can be computed with a per-week weight vector (playoff weeks weighted). Existing callers keep the flat weighting; no change to current rankings output.
- New server function `gradeTrade` in `src/lib/trade.functions.ts`: takes `{ leagueId, teamAId, teamBId, sendA[], sendB[], marketWeight, playoffWeighted }`, returns per-player values, side totals, lineup-impact before/after (via `scoreTeamRooms` on each roster pre/post), market comparison, legacy totals, and the verdict. Authenticated, league-membership checked.
- `src/routes/_league/trade-calc.tsx` rebuilt around that one call: team pickers, tap-to-add roster lists (unchanged interaction), verdict bar, three-column value table, expandable per-player breakdown, lineup impact cards, weight slider, playoff toggle, and a "Propose in Trade Center" button that calls the existing trade-proposal function.
- Verdict thresholds stay percentage-of-larger-side based; roster-spot / package multipliers are replaced by the lineup-impact math, which handles the same effect with real numbers.
- No schema changes. No changes to rankings, position ranks, or Home output.
