# Rebuild matchup grades into a trustworthy position-specific model

## Goal

Replace the current grade calculation with a reproducible matchup model that answers one question: **how difficult is this opponent for this specific fantasy position?**

The final scale will follow the confirmed direction:

- **1–2: easiest matchup, bright green**
- **3–4: favorable, green**
- **5–6: neutral, gray**
- **7–8: difficult, orange**
- **9–10: hardest matchup, red**

The compact grade remains visible beside players. Tapping the grade itself opens the supporting evidence; tapping the player still opens the normal player card.

## Confirmed problems to correct

- The current cache contains only one incomplete 2026 week covering 20 opponents, but labels blended 2025/2026 samples as 17–18 “games.”
- Current-week partial results can enter the formula while games are still being played.
- Inactive and low-usage player rows can enter the position totals.
- The model selects top players using generic PPR before applying the league’s actual scoring.
- Prior-season games retain a flat weight even when defensive personnel have changed.
- Small samples are ranked as confidently as large samples.
- Home/away is applied to one side of the comparison rather than modeled consistently.
- K and D/ST require different opponent logic from QB/RB/WR/TE.
- There are no direction, finality, completeness, or historical-accuracy tests guarding the output.

These defects explain why a strong QB defense such as Seattle can receive an implausibly favorable-looking grade.

## Data foundation

Use **nflverse** as the primary historical and current-season analytics source because its public datasets include play-by-play, weekly player stats, schedules, participation, and rosters. Keep the existing Sleeper feed for live fantasy scoring and as a cross-check, not as the sole matchup authority.

Cache only the fields needed by the model:

- completed plays and games from the current and previous season;
- offense, defense, week, score state, down, distance, field position, and play result;
- passer, rusher, receiver, position, targets, carries, touchdowns, turnovers, sacks, and relevant efficiency values;
- weekly roster/participation data used to measure defensive continuity;
- source timestamp, completed-through week, and data-quality status.

Canonicalize all 32 team codes at ingestion so Seattle, Washington, Jacksonville, and relocated-team aliases cannot silently miss lookups.

## Position-specific formula

### Shared foundation

For each defense and position:

1. Use **only completed games through the previous NFL week**. Never let an in-progress week grade itself.
2. Calculate fantasy production allowed under the active league’s scoring rules **per completed game**, then aggregate. This keeps PPR, TE premium, passing-touchdown rules, kicker distances, and D/ST scoring accurate.
3. Compare actual production allowed with what those opposing players/offenses were expected to produce from their rolling pregame baseline. This produces **fantasy points over/under expectation**, reducing schedule-strength bias.
4. Normalize volume and efficiency separately so a fast-paced game does not automatically make a defense look bad.
5. Apply exponential recency weighting, with roughly a four-game half-life.
6. Blend the previous season through empirical-Bayes shrinkage: it matters heavily in Weeks 1–2, then fades as current-season completed games accumulate.
7. Reduce prior-season influence when weekly roster participation shows low defensive continuity. Coaching-change metadata will also lower the carryover weight when reliably available.
8. Regress unstable events—interceptions, defensive touchdowns, long touchdowns, and kicker misses—more strongly toward league average.

### QB

Use opponent-adjusted fantasy points allowed plus dropback efficiency, passing success, explosive passes, passing touchdowns, pressure/sack outcomes, interceptions, and QB rushing production allowed. Seattle’s QB grade should therefore reflect how Seattle performs against quarterbacks, not how it performs against running backs or receivers overall.

### RB

Separate rushing and receiving work: carries, rushing success/efficiency, explosive runs, goal-line production, RB targets, receptions, receiving yards, and receiving touchdowns. Weight the blend using the opposing player’s recent rushing/receiving role when available.

### WR

Use WR targets, receptions, yards, touchdowns, efficiency per target, explosive receptions, and red-zone targets allowed. Use wide/slot participation splits when the source data is complete; otherwise fall back to the team’s WR-group profile without inventing alignment precision.

### TE

Build an independent TE profile using targets, receptions, yards, touchdowns, efficiency per target, and red-zone usage allowed. TE results never borrow the defense’s WR or overall pass-defense rank.

### K

Model the opposing defense/offense context through drives reaching field-goal range, red-zone stall rate, field-goal attempts, attempt distance, extra-point chances, and weather only when a reliable source is available. Apply heavy shrinkage because kicker outcomes are volatile.

### D/ST

Grade the opposing offense rather than the opposing defense. Model sacks allowed, giveaways, offensive points allowed, negative plays, and defensive/special-teams touchdown opportunity separately, with strong regression for rare touchdowns.

## Turning the model into a 1–10 grade

- Produce a continuous difficulty score within each position; positions are never ranked against one another.
- Rank all 32 opponents by that position’s opponent-adjusted result.
- Convert rank to stable deciles where **1 is easiest and 10 is hardest**.
- Use tie-aware rank bucketing so tiny floating-point differences do not create arbitrary jumps.
- Shrink low-confidence teams toward 5.5 before ranking rather than allowing one unusual game to create a 1 or 10.
- Freeze a week’s published grades before the first game and only revise for verified stat corrections, preventing grades from moving during Sunday games.

## Evidence behind the grade

Tapping a matchup-grade chip opens a focused detail sheet showing:

- grade, color, and label;
- opponent rank versus that exact position, such as “Seattle: 4th-hardest vs QB”;
- current-season result and recent four-game trend;
- prior-season contribution and how much it still influences the grade;
- opponent-adjusted fantasy points above/below expectation;
- completed games included, data timestamp, and confidence level;
- a short plain-language explanation naming the two or three factors that moved the grade most.

This detail interaction will be available everywhere the shared grade chip appears without replacing the existing player-card or live-game interactions.

## Refresh and failure behavior

- Refresh source data after games become final and again after weekly stat corrections.
- Build the next week’s grades from finalized data, not every 20-second live-stat refresh.
- Keep the last verified grade if a source is unavailable, visibly mark it stale, and never silently rebuild from partial data.
- Record ingestion completeness for all 32 teams and each position; do not publish a new grade set when coverage is incomplete.

## Validation before release

- Add synthetic tests proving the scale and colors: easiest = 1/green, hardest = 10/red.
- Add tests proving QB, RB, WR, TE, K, and D/ST use independent formulas and correct opponent semantics.
- Add tests excluding active/current-week games, inactive rows, and mismatched team codes.
- Add league-scoring tests for standard, half-PPR, full-PPR, TE premium, kicker, and D/ST rules.
- Run walk-forward historical backtests: each past week may use only information available before that week.
- Measure error, rank correlation, and calibration against actual fantasy results; compare against naive points-allowed and rolling-average baselines.
- Add named sanity checks such as Seattle versus QB, but validate from source data rather than hardcoding expected grades.
- Audit all 32 teams across all six positions for missing, duplicated, stale, or implausible outputs before switching the app to the new grade set.

## Technical changes

- Add migrations for normalized play/game inputs, defensive position metrics, versioned weekly grade snapshots, and model confidence/provenance.
- Replace the existing top-N raw-stat averaging pipeline with per-game league scoring and opponent-adjusted aggregation.
- Centralize NFL team-code normalization.
- Return a structured grade object—grade, rank, confidence, trend, explanation, sample, model version—in lineup and player-detail data.
- Reverse the shared labels and semantic color ramp to the confirmed **1 easy / 10 hard** scale.
- Add the tappable grade-detail sheet and preserve all existing player and live-score tap targets.
