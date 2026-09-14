# Position group strength from your rankings + a deeper player pool

## How it works today (and why it feels wrong)

1. Your saved player board gives every player an overall rank.
2. For each team, only the top few at each spot count: 1 QB, 2 RB, 3 WR, 1 TE. Everyone deeper is ignored entirely.
3. Each counted player scores `(300 - overall rank) / 3`, so anyone outside the top 300 is worth 0.
4. Teams are sorted by that score for each position group.
5. The overall composite is just the average of a team's four group *ranks* (1st/4th/2nd/6th -> 3.25). It ignores how big the gaps are, so finishing 1st by a mile counts the same as 1st by a hair.

So today your extra RB depth literally does not count, a QB2 never counts at all, and the composite is a rank average rather than a strength average.

## What changes

### 1. Depth counts, but with diminishing returns

Every rostered player at a group contributes, ordered best to worst, with each additional body worth less:

- 1st at the group: 100% of his value
- 2nd: 55%
- 3rd: 30%
- 4th: 15%
- 5th and beyond: 7% each, capped so a hoarder can't stack junk into a high score

Result: your 3 top-16 RBs (two in the top 6) produce a huge RB score, while five bad WRs add up to almost nothing. A QB room of 3rd + 13th clearly beats 5th + 30th, but the backup never swings it on its own.

### 2. Player value comes from your rank, on a curve

Instead of a straight line to 300, value uses a decay curve on the player's rank *within his position* on your board: the QB1 is worth far more than the QB6, and the gap between QB20 and QB30 is tiny. Unranked players get a small floor value rather than zero, so an unranked body is still better than an empty spot.

### 3. Composite = strength, not rank average

The composite grade sums each team's group scores with fantasy-relevant weights (RB and WR carry the most, QB next, TE least), then scales the result across the league. A genuinely elite RB room lifts the composite the way it should.

Group weights: WR 1.0, RB 1.0, QB 0.8, TE 0.6.

### 4. Bigger ranking pool

Your board is currently seeded from the top 300 by projection overall, which is why QBs stop around 32 and an injury-replacement starter is missing. Changes:

- Seed by position with real depth: 48 QB, 90 RB, 120 WR, 48 TE, 32 K, 32 DST (plus overall depth), instead of one flat top-300 cut.
- Include players with a low or zero projection as long as they're active and fantasy-relevant, so newly promoted starters appear.
- Keep search-and-add in the editor for anyone still missing.

### 5. Transparency in the UI

Tapping a team's group rank shows which players counted and how much each contributed, so the number is explainable.

## Technical notes

- `src/lib/rankings.functions.ts`: replace `GROUP_DEPTH` slicing in `autoTeamPositionRanks` with weighted full-depth summation; value function keyed on position rank from the board (fallback to projection board ranks).
- `projectionBoard()` gains per-position quotas rather than a single `limit` on `proj_ppr` order.
- `src/lib/positional-composite.ts`: `computeComposite` gains a score-based path used for automatic rankings; the manual-edition (published override) path keeps its current rank-average behavior.
- `src/routes/_league/position-ranks.tsx` and the home composite panel read the new scores; add the per-group contribution breakdown.
- No schema change needed.
