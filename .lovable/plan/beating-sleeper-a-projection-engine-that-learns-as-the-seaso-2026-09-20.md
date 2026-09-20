# Beating Sleeper — a projection engine that learns as the season goes

No changes made yet. This is the diagnosis and the build order.

## Where we stand (Week 1, 2026)

Across every scored player we are already slightly ahead of Sleeper. The scorecard shows us level only because it filters to startable players.

| Outcome group | Players | Our avg miss | Sleeper |
| --- | --- | --- | --- |
| Scored nothing | 417 | 0.49 | 0.67 |
| Under 10 pts | 210 | 3.30 | 3.39 |
| 10-20 pts | 89 | 6.16 | 5.42 |
| 20+ pts | 37 | 12.03 | 11.70 |

By position we win WR, TE and DEF, tie RB, and lose QB and K narrowly. The backup problem is solved; the whole remaining gap is the top ~125 players, where both engines undershoot big games and Sleeper undershoots slightly less.

## The core idea: the engine learns every week

Right now the model is static. Every setting — how fast recent games outweigh preseason expectations, how much a matchup matters, how much a high-scoring game lifts a player — was chosen by hand and never changes. The fix is to let finished weeks teach it.

**Weekly learning loop.** After each week's stats land, the engine replays its own past predictions against what actually happened and adjusts itself, then re-projects the coming week. Everything it learns is stored with the week it learned it in, so we can always see how it changed and roll back a bad step.

What it learns:

1. **Self-correction by position.** Measure how far off we ran on quarterbacks, backs, receivers, tight ends, kickers and defenses over the last several weeks, and correct the next projection by that amount. Also corrects the shape of the error — right now we sit too high on mid-range players and too low on the big games, so the top end gets stretched back out.
2. **How fast to trust a new role.** How many games it takes before recent play outweighs preseason expectation is currently a fixed number for everyone. Let the data pick it, per position — receivers settle into roles faster than backs.
3. **How much matchup and game total actually matter.** Tune those dials against real results instead of guessed caps.
4. **A guard rail.** A change only sticks if it would have improved the last several weeks. Otherwise the previous settings stay. A learning page in admin shows each week's settings, what improved, and lets you revert.

Early in a season there isn't much to learn from, so it starts from last season's settings and leans on preseason expectation, then tightens week by week.

## Two things learning can't fix on its own

- **Real usage inputs.** The model has no snap share, target share, route participation, carry share or red-zone touches — only box scores. Those are what separate "played well once" from "owns the role," and it's the largest true accuracy gain available.
- **Kickers and quarterbacks.** Kickers are the worst position for both engines and we run 1.6 low; the kicking expectation should follow the team's expected scoring rather than a flat scale. Quarterbacks need running separated from passing, since a runner and a pocket passer currently share one template.

## Also worth fixing: how we grade ourselves

The comparison covers only Weeks 1-2 and one pool. Widen it to every completed week and report startable-only and all-players side by side, plus a running season-long chart, so we can see whether each change actually moved the number.

## Build order

1. History + weekly self-correction by position (the largest, cheapest win).
2. Learned trust speed and matchup strength, with the guard rail and admin learning page.
3. Usage inputs — snap, target and carry share.
4. Kicker and quarterback rework.
5. Widen the accuracy scorecard and re-run every week after each step.

## Technical notes

- New table for learned parameters per season/week/position (bias, top-end stretch, prior strength, matchup weight, total weight), plus the backtest score that justified them.
- Fitting runs in a server function over `player_projections_app` (which already stores its own reasoning per player) joined to `player_stats`, on a rolling window of completed weeks, guarded by the existing site-admin check.
- The projection model stays pure math: it takes learned parameters as input instead of constants, so backtests can replay any week with any parameter set.
- Trigger from the existing Tuesday rollover and expose a manual "Learn from last week" button beside the accuracy panel in admin.
