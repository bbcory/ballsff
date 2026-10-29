# Team Rankings Rebuild

Goal: rankings that match how a sharp manager would judge rosters for this league's actual settings, plus a page that explains why each team sits where it does.

## What changes in the rankings

1. **Lineup-first scoring.** A team's score is mostly "how many points its best possible starting lineup is projected to score each week, rest of season." Depth is scored separately as a smaller add-on, not mixed in.
2. **Depth that's worth what it's really worth.**
   - Flex positions (RB/WR/TE): the first bench players count meaningfully, since they cover byes and injuries and can be traded.
   - One-starter positions (QB in 1-QB, TE when there's no flex): backups count only a little. The QB fix you already have stays in place.
   - Superflex leagues treat QB2 as a real starter.
3. **Availability built in.** Players who are out, on IR, or suspended lose the weeks they'll miss. Questionable players get a small discount. Bye weeks are counted so a roster with stacked byes isn't overrated.
4. **Rest-of-season schedule.** Each starter's projection is adjusted for his remaining opponents, with playoff weeks counting extra.
5. **Market check.** Each player's value is blended with the public market values the trade grades already use, kept within set limits, so one bad projection can't swing a whole team.
6. **Position grades on the same scale.** QB/RB/WR/TE grades stop being "best team 100, worst team 55." Each grade compares the team to the league average, so a 70 in RB really means something.

## What changes on the page

- **Overall card per team:** rank, overall grade, a "Starters / Depth" split bar, and change since last week (up or down).
- **Tap a team** to see its best lineup with each player's weekly projection, the bench players that actually add value, and flags for injuries and tough bye weeks.
- **Short "why" line** written from the numbers, e.g. "Best RB room in the league; QB is a weak spot."
- **Position tabs** keep the current view but show the new grades and each player's share of the room.
- **Weekly snapshot** saved so the up/down arrows and trends work.

## Bench and upside rating (new)

A separate "Bench" grade for each team, shown next to the overall grade. It counts only a little toward the overall rank.

- **Bench value:** what the non-starters are worth right now, using the same projections plus the market check.
- **Upside:** how much each bench player could grow. It uses facts only: how much his weekly scoring swings, his best games, a rising snap or target share, a starter ahead of him who is hurt or struggling, and age/rookie status. Each player gets a label: **Boom**, **Steady**, or **Stash**.
- **Team bench profile:** "Upside-heavy", "Safe depth", or "Thin", with the top 2-3 upside pieces named.
- Upside only counts at positions a team could actually use. A bench full of backup QBs in a 1-QB league gets almost no credit.

## How power rankings and playoff odds use it

Power rankings and playoff odds already use "roster strength." They switch to the new lineup-first number automatically, so all three pages agree.

## Checks

- Tests for the rules: lone QB4 beats QB7 + QB10 in 1-QB; two elite QBs edge one; superflex counts QB2 fully; an out-for-season starter lowers the team; stacked byes lower the team; a high-upside RB/WR bench beats a backup-QB bench of equal projection.
- Run the new ranking on Big Balls and show you the before and after order before it goes live.

## Technical details

- New pure module `src/lib/team-strength.ts` (lineup optimizer per remaining week, depth layer, availability/bye/SOS adjustments, z-score grading), with its own tests.
- `autoTeamPositionRanks` in `rankings.functions.ts` returns new fields (`starters`, `depth`, `delta`, `why`, per-team lineup); existing fields kept so other callers keep working.
- Inputs reused: `loadPlayerValues` (ROS by week), injury status on `nfl_players`, `anchoredValue` + `market_values`, schedule SOS from `projection-context.ts`.
- New table `team_strength_snapshots` (league, week, team, score, components), written by the Tuesday rollover; RLS lets league members read.
- Power rankings `gather()` and `playoff-odds.server.ts` read the same roster-strength function.
- UI changes in `src/routes/_league/position-ranks.tsx` plus a new team detail sheet. Daily sports keep their current ranking for now (they use `getHoopsTeamRanks`); they can adopt the same module later.
