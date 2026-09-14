# Position group strength from your rankings + a deeper player pool

## How it works today (and why it feels wrong)

1. Your saved player board gives every player an overall rank.
2. For each team, only the top few at each spot count: 1 QB, 2 RB, 3 WR, 1 TE. Everyone deeper is ignored entirely.
3. Each counted player scores `(300 - overall rank) / 3`, so anyone outside the top 300 is worth 0.
4. Teams are sorted by that score for each position group.
5. The overall composite is just the average of a team's four group *ranks* (1st/4th/2nd/6th -> 3.25). It ignores how big the gaps are, so finishing 1st by a mile counts the same as 1st by a hair.

So today your extra RB depth literally does not count, a QB2 never counts at all, and the composite is a rank average rather than a strength average.

## What changes

### 1. Every rostered player at a group counts — no cutoff

The old "only your top 1 QB / 2 RB / 3 WR / 1 TE count" rule is gone entirely. Every rostered QB, RB, WR, and TE contributes, so a QB2 (or a second top-7 QB) counts fully, and your third elite RB counts too.

### 2. Group score = AVERAGE of player values, not a total

Each team's score at a group is the average value of its rostered players at that group. A team with three elite RBs scores higher than a team with eight merely decent ones, because quality is what moves the average — sheer headcount can't inflate it, and having fewer players isn't punished either.

### 3. Value comes only from where the player sits in your rankings

Each player's value is a decay curve on his rank *within his position* on your board. The curve is steep at the top and flattens fast:

- Positional top-5: very large value
- Mid-tier (roughly positional 10-25): modest value
- Deep (positional 40+): near zero

So two top-7 QBs average out to a very strong QB room, and a QB room of 3rd + 13th clearly beats 5th + 30th. Unranked players get a tiny floor value so a body still beats an empty spot.

### 3. Positional weighting for the composite only

Group scores are shown raw per position. For the overall composite, groups are weighted for fantasy relevance: WR 1.0, RB 1.0, QB 0.8, TE 0.6.

### 4. Composite = strength, not rank average

The composite grade sums each team's group scores with fantasy-relevant weights (RB and WR carry the most, QB next, TE least), then scales the result across the league. A genuinely elite RB room lifts the composite the way it should.

Group weights: WR 1.0, RB 1.0, QB 0.8, TE 0.6.

### 5. Bigger ranking pool

Your board is currently seeded from the top 300 by projection overall, which is why QBs stop around 32 and an injury-replacement starter is missing. Changes:

- Seed by position with real depth: 48 QB, 90 RB, 120 WR, 48 TE, 32 K, 32 DST (plus overall depth), instead of one flat top-300 cut.
- Include players with a low or zero projection as long as they're active and fantasy-relevant, so newly promoted starters appear.
- Keep search-and-add in the editor for anyone still missing.

### 6. Transparency in the UI

Tapping a team's group rank shows which players counted and how much each contributed, so the number is explainable.

## Technical notes

- `src/lib/rankings.functions.ts`: replace `GROUP_DEPTH` slicing in `autoTeamPositionRanks` with full-depth summation with no slot cutoff; value function keyed on position rank from the board (fallback to projection board ranks).
- `projectionBoard()` gains per-position quotas rather than a single `limit` on `proj_ppr` order.
- `src/lib/positional-composite.ts`: `computeComposite` gains a score-based path used for automatic rankings; the manual-edition (published override) path keeps its current rank-average behavior.
- `src/routes/_league/position-ranks.tsx` and the home composite panel read the new scores; add the per-group contribution breakdown.
- No schema change needed.
