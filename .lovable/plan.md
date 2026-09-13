# Real matchup grades: defense vs. specific position

Today's grade compares a player's weekly projection to his own season average. That is why almost everything lands on 5/10 and why the number ignores who he is actually playing. This replaces it with a true defense-vs-position system and restores the full color scale.

## The idea

A grade answers one question: **how well does this week's opponent defend this player's position?**

Ja'Marr Chase vs. a team that gets shredded by receivers = 10, bright green. A running back facing the best run defense in the league = 1, red. A defense being good against the run does not help their grade against a receiver.

## How the grade is built

1. **Points allowed by position.** For every NFL defense we collect what opposing QBs, RBs, WRs, TEs, kickers, and defenses actually produced against them, game by game.
2. **Per-game, per-slot normalization.** We count the players who matter in a real lineup (top QB, top 3 RBs, top 4 WRs, top 2 TEs), so a team that faced a 6-receiver committee is not penalized for volume.
3. **Scored with your league's rules.** The stat lines are stored raw and scored with each league's own settings, so Big Balls' TE premium and any reception value change the grade correctly.
4. **Recency weighting.** The current season counts most, the last four games count extra, and last season fills the gap in early weeks so grades are meaningful in Week 1 instead of defaulting to neutral.
5. **Ranked 1-10 across all 32 defenses.** The 3 worst defenses against that position get 10, the 3 best get 1, everything in between spreads evenly. The full scale is always in use — no more sea of 5s.
6. **Small context nudges.** Home/away and a bye week (no grade shown) adjust the final number slightly; kickers and defenses are graded against the opposing offense instead.

Grades are recomputed on a schedule (hourly during the season) and cached, so the app reads them instantly.

## Colors

A five-step ramp instead of the current three buckets:

- 9-10 bright green (great matchup)
- 7-8 green
- 5-6 neutral gray
- 3-4 orange
- 1-2 red

The same ramp is used everywhere a grade appears: the player popup's grade tile, the next-four schedule cards, the full-schedule list, and the small grade chips on the matchup screen.

## Where it shows up

- Player popup: this week's grade tile with a label (Elite / Good / Neutral / Tough / Avoid) plus the opponent, and every upcoming week in the schedule cards and full-schedule tab.
- Matchup and roster screens: the small per-player grade chip, now colored on the same scale.

## Technical notes

- New table `nfl_player_weeks` (season, week, player, position, team, opponent, raw stat line), filled from Sleeper's per-week, per-position stats feed which includes `team` and `opponent`. Backfill all of 2025 plus current 2026 weeks; the weekly sync job extends it going forward.
- New cached table `nfl_dvp` (season, defense team, position, sample games, recency-weighted mean stat line, updated_at). Because we store a mean stat line rather than a point total, each league scores it with its own rules at read time.
- `src/lib/matchup-grade.server.ts`: builds DvP, scores it per league, converts to a 1-10 rank across 32 defenses, exposes `gradesForWeek(leagueId, season, week, playerIds)` and a season outlook per player.
- `src/lib/player-detail.server.ts`: the outlook keeps Sleeper's per-player schedule for opponents/byes/projections but takes grades from the new engine instead of the projection-vs-baseline heuristic.
- `src/lib/lineup.server.ts`: the lineup grade path calls the same engine so matchup and popup never disagree.
- Shared `gradeTone(grade)` helper in the UI layer drives the five-step colors from existing semantic tokens; no hardcoded colors.
- Refresh job added to the existing public hooks route so DvP recomputes on a schedule.
