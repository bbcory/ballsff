# Trade value rebuild: a real scale where every useful player is worth something

## Why Jordan Mason showed 0

Today a player's trade value = (rest-of-season projected points) minus (replacement level at his position), floored at zero, plus a tiny "depth credit" that only starts at 60% of replacement and caps around 12%. Two problems:

1. **Projections are flattened.** Rest-of-season points are his *average* weekly projection times weeks left. A backup who will start next week because of an injury gets that one big week averaged away, so he looks like waiver filler.
2. **Hard zero cliff.** Anyone below the replacement line is worth nothing, even if he will start for you this week, is a top handcuff, or covers a bye.

The scale is also small (raw points), so differences among bench guys round to nothing.

## New formula (week-by-week, not averaged)

For every player, value is built week by week for the rest of the season, then summed:

1. **Weekly projection** from the league's actual weekly projections (already stored per week), so a short-term starting role, bye weeks, and injury returns all show up in the right weeks.
2. **Weekly start value** = how much that week beats a free-agent replacement *for that week*. A player starting for an injured teammate gets real value in that week.
3. **Start likelihood** per week: chance he'd actually be in a lineup (starter > flex > bench-useful > clutter), based on where his weekly projection ranks league-wide versus starting spots. Bench players get partial credit instead of zero.
4. **Insurance / handcuff value**: a backup tied to an injury-prone or currently injured starter on the same team gets a contingent value (starter's value x chance he takes over), capped below a marginal starter.
5. **Time weighting**: near weeks count a bit more (more certain), fantasy playoff weeks count more, weeks after the regular season count 0.
6. **Injury handling**: Out/IR weeks = 0, Doubtful heavily discounted, Questionable lightly discounted. **IR players are never zeroed for the season**: they get an expected return week (from the injury news/designation; default IR = about 4 weeks out), and every week after that counts at full value, slightly discounted for return uncertainty. So an IR player like Jordan Mason keeps "stash value" based on what he'll do once he's back.
7. **Market blend** stays as a sanity check on the top-end shape (no change in its weight unless you want it).

## New scale (0 to 10,000-style "trade points")

- Values are mapped onto a 0-10,000 curve: the league's #1 asset is roughly 9,000-10,000, a solid starter a few thousand, a useful bench piece/handcuff in the low hundreds, true clutter near 0.
- Non-linear so the gap between elite players stays big, but bench differences are visible (e.g. Mason 180 vs a deep backup 20).
- Every player shows a small breakdown: "This week", "Rest of season", "Insurance", so you see why Mason has value (one start week).

## Grading changes

- **Roster-spot cost**: in 2-for-1 deals, the team receiving more players pays for the bench spot they must clear (value of the worst player they'd drop). This stops "quantity" from beating quality.
- Value split %, verdict, deal read, and lineup impact keep working, now on the new scale.
- Same engine everywhere: Trade Calculator, Trade Hub, completed-trade grades, and Trade Alerts. Basketball leagues get the same structure using its weekly game projections.

## Validation

- Re-grade Tee Higgins + Jordan Mason for DeVonta Smith and the earlier Team Ben / Berto trade, and print before/after so we can confirm Mason now carries value and the result feels right.
- Tests: short-term starter > deep backup, bench never beats a marginal starter, handcuff > non-handcuff backup, injured weeks = 0, 2-for-1 roster-spot cost applied.

## Technical notes

- `src/lib/player-value.server.ts`: expose per-week projection arrays (not only the averaged ROS total).
- New `src/lib/trade-scale.ts`: weekly replacement levels, start-likelihood curve, handcuff contingency (same team + position, starter injury status), time/playoff weights, 0-10,000 mapping; pure functions with tests.
- `src/lib/trade-grade.server.ts`: replace `depthCredit` + flat VOR with the new per-week value; add roster-spot cost; NBA path too. Keep `depthCredit` only for the legacy fallback.
- `src/lib/trade-value.ts`: add `breakdown { week, ros, insurance }` and `scaleValue` to `TradePlayerValue`.
- `src/components/trade/offer-builder.tsx`: show the new trade-points number and the breakdown chips in player value rows.
- Rankings/roster value metric stay unchanged (trade grading only).
