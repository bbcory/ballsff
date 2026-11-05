# Changes pushed from the phone session

A second Claude session (from Cory's phone) pushes to `main` while a terminal session may have local work in progress. **Terminal session: before you push, run `git pull --rebase`, read this file, and reconcile anything that overlaps your changes.** Newest first. This file is updated with every push from the phone session.

## 2026-11-04 — Model audit fixes (commits 412639e, e77d92e)

Full reasoning is in the audit doc Cory has. CI (vitest + tsgo) passed.

**Files touched**

- `src/lib/projection-model.ts`: v2.4. Templates gain fumbles and first downs. Per-stat shrink (`priorStrengthFor`: volume 0.6×, TDs/INT/fumbles 2×). D/ST `pts_allow`/`yds_allow` come from the opponent's implied total (`GameContext.oppImplied`), with the market anchor still setting the total. `ALLOWED_KEYS` are never scaled by multipliers. A bye or Out leaves an empty stat line. New `dropPartialGames`.
- `src/lib/projection.server.ts`: passes `oppImplied`. Drops partial games from the model's history. The combined cap on opponent-driven layers (style, slot, pace, pressure, trench) is `OPPONENT_CAP = 0.12`, recorded as contribution `oppCap`. Season context is now called with the healthy base. `appProjections` uses `scoreProjection`.
- `src/lib/ros-context.ts`: `contextAdjustedWeekly(weekly, rate, games, healthyBase?)` is a ratio on the healthy base, bounded 0.8 to 1.25. The boom premium is no longer added to `rate`.
- `src/lib/scoring.ts`, `src/lib/defense-scoring.ts`: new `scoreProjection` / `ScoreOptions.expected`. Projected yardage bonuses and D/ST points/yards-allowed brackets are weighted by chance. Actual scoring is unchanged.
- `src/lib/projection-selection.ts`, `player-detail.server.ts`, `player-value.server.ts`, `weekly-rankings.server.ts`: score projected lines with `scoreProjection`.
- `src/lib/weekly-rankings.server.ts`: the matchup grade no longer multiplies the ranking value (badge only).
- `src/lib/win-probability.ts`: optional `WinSide.inPlayShare` and `footballShareLeft(period, clock)`. In-play variance scales with time left.
- `src/lib/lineup.server.ts`, `src/routes/_league/scores.$week.$home.tsx`, `src/lib/hoops.server.ts`: compute and pass `inPlayShare` (football only).
- `src/lib/projection-learning.server.ts`: grids include 0 for matchup/total. Fits on older weeks and accepts only if it wins on the newest unseen week by 0.05+. Players are selected by baseline projection, not result.
- `src/lib/projection-context.ts`: `FACTOR_TOLERANCE` changed from 0.05 to 0.01.
- `src/lib/dynasty-rank.ts`: the age curve is read relative to the current age.
- `src/lib/whats-new.ts`: one highlight line.
- Tests: `tests/model-audit-fixes.test.ts` (new), `tests/ros-context.test.ts` (cap test updated).

**Deliberately unchanged:** game script and live-script logic, weather, all play-by-play layers, power-score weights, playoff D/ST board order.
