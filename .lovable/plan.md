# Can we beat Sleeper? Yes — here's where the remaining gap is

No changes made. This is the diagnosis and the options, in order of expected payoff.

## Where we stand (Week 1, 2026)

Across every scored player we are already slightly ahead of Sleeper. The scorecard only shows us level because it filters to startable players.

| Outcome group | Players | Our avg miss | Sleeper |
| --- | --- | --- | --- |
| Scored nothing | 417 | 0.49 | 0.67 |
| Under 10 pts | 210 | 3.30 | 3.39 |
| 10-20 pts | 89 | 6.16 | 5.42 |
| 20+ pts | 37 | 12.03 | 11.70 |

By position we win WR, TE, DEF and tie RB; we lose QB and K by about 0.1-0.2.

So the backup problem is solved. The entire remaining gap is the top ~125 players — the ones who actually decide lineups. Both engines badly underproject big games (everyone is 12 points low on 20-point performances), which is normal, but Sleeper is slightly less low.

## The five things that would push us ahead

1. **Calibration layer (biggest, cheapest win).** Our projections are systematically compressed toward the middle: too high on the 10-20 group, too low on the 20+ group. Fit a per-position correction from past weeks (a simple stretch of the top end) and apply it after the model. This alone should close and likely reverse the mid/high gap without touching any of the underlying logic.

2. **Real usage inputs.** The model currently blends a preseason prior with recency-weighted box scores. It has no snap share, target share, route participation, carry share, or red-zone touches. Those are what separate "played well once" from "owns the role." Snap and target share are available from our game-log source; adding them as the volume driver, with box score as backup, is the largest true accuracy gain available.

3. **Fix K and QB specifically.** Kickers are the worst position for both of us and we are 1.6 low on average — the kicking archetype should be driven by team implied total and drive count rather than a flat rescale. QBs need rushing separated from passing; a rushing quarterback and a pocket passer currently share one archetype.

4. **Use the matchup data we already store.** `nfl_dvp` and `game_odds` are collected, but the matchup adjustment is capped at +/-18% and the position-vs-defense signal is coarse. Tighten it by position group and recent form rather than season-long averages.

5. **Ensemble (guaranteed to win the scorecard).** Blending our number with Sleeper's — even a plain 50/50 — almost always beats either alone, because the errors are partly independent. Worth noting as an option, though it undercuts the point of having our own engine. A middle path: use the ensemble only where our confidence is "low."

## Also worth fixing: how we grade ourselves

The comparison only covers Weeks 1-2 and one scoring pool. Before chasing decimals, widen it: run every completed week, and report startable-only and all-players side by side so a change that helps starters is not hidden by bench noise.

## Suggested order

Calibration layer, then usage inputs, then K/QB archetypes, then matchup tightening. Re-run the comparison after each so we can see which step actually moved the number.
