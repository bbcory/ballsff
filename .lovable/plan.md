# Lab upgrade: pickup grades, smarter sells, fresh stats, Player Trends, and a polish pass

## 1. Waivers: grade players as pickups
Right now the waiver chip shows the player's overall value, so almost everyone is an F. It becomes a **Pickup grade (A+ to F)** that compares each player only to other available players. It is built from:
- How much he adds to your lineup (with "Use my team" on), or his weekly projection compared with the waiver-level player at his position (general mode)
- Rising usage and breakout signals
- Path to a bigger role (starter hurt, handcuff value)
- How available he is (% rostered), plus a small boost for an upcoming soft schedule

The chip reads "Pickup B+", and tapping it shows the 2–3 reasons behind the grade. Stashes and K/DEF get the same grade, measured against their own group. The "Safest drop" card shows a "Keep value" grade instead.

## 2. Sell high: only players worth selling
- **Only relevant players qualify:** a projected weekly starter at his position (top ~36 RB/WR, top ~15 TE, scaled to league size), or rostered in 60% of leagues or more. Deep backups scoring off one touchdown are left out.
- **More context goes into each call:**
  - Points vs. what his volume supports, over the last 3 *and* last 5 games
  - Touchdown rate vs. his career and position average
  - Red-zone and snap trend
  - The next 4 weeks of schedule
  - What his team's projected scoring says
  - Age, for RBs
  - Whether a teammate returning from injury will cut into his role
  - How the market values him compared with our model (Sleeper / ESPN rank vs. our rank)
- **A "market gap" sell:** players the market ranks well above our model, even when they aren't on a lucky streak, show up as "Sell — the market overrates him".
- Sells are ranked by how much trade value you'd gain, not by raw value.

## 3. "Stats current as of"
- Every Lab tool that uses weekly stats shows a small stamp, for example: "Stats through Week 6 (all games final) · updated 2h ago".
- The stamp turns amber if the latest finished week hasn't been loaded yet, so you know when the numbers are stale.
- It reads from the saved stats themselves (latest week and when they were pulled), so it's always truthful.

## 4. Leaders: easier to use and better looking
- **A sticky control bar** with three clear rows:
  - Window: Season / Last 3 / Last week
  - Position
  - Stat picker as a sheet with search, grouped Usage / Efficiency / Next Gen / Passing, with a short explanation of each stat
- **A one-tap switch** between one stat and combined stats, showing the current pick as a summary line ("Target share · WRs · Last 3").
- **A top-3 podium** with headshots, then a cleaner ranked list with bars and up/down trend markers.
- **Tap any player** to open his Player Trends page.

## 5. New Lab tool: Player Trends
A standalone page: search any player and see where his fantasy-relevant usage is heading.
- **Header:** last game played (opponent, points, snaps, targets/carries), then a "what changed" summary comparing his last game, last 3 and season.
- **Trend cards with working graphs** (week-by-week line or bars, season-average line, byes and missed games shown as gaps, never filled in):
  - Snap %, route-based target share, carry share, air-yard share, WOPR
  - Red-zone and goal-line touches, aDOT
  - Expected vs. actual fantasy points
  - Yards after catch, separation, rush yards over expected, when the source has them
- **Range selector:** Last game / Last 3 / Last 5 / Season. Tap any week for that game's full line.
- **Compare:** overlay up to 2 other players on the same graph.
- **Context panel:** role on the depth chart, injury status and the next 4 weeks of schedule.
- Links to his player page, Buy/Sell and Breakouts.

## 6. Playoff schedules: visual and functional rework
- **Heat-map grid:** rows of players, columns for weeks 15/16/17, with colored cells (easy/average/tough) showing the opponent and projection.
- **A sort switch:** Easiest schedule / Most playoff points / Best combined. Filters for position, Available/Rostered and team.
- **My Players:** a summary showing your total playoff projection vs. the league average and the weakest week to plan around, with a "pickups to cover it" suggestion for each week.
- **DEF/K streaming:** a week-by-week planner. Pick a defense for each week and see the combined plan and when to grab each one.
- Weather and dome flags on late-season outdoor games, once a forecast exists.

## 7. Polish pass on other Lab tools
- **Waivers:** pickup grades from section 1, tidier cards (gain, bid range, reason in one row) and filters by position and type.
- **Rankings / ROS:** a sticky position/format bar, tier breaks with labels, movement arrows vs. last week, and a compact row layout with a tap-to-expand detail.
- **Start/Sit:** a clearer head-to-head card (projection, floor/ceiling bar, matchup, usage trend, weather) and a written verdict built from those facts.
- **Trade:** a cleaner two-column builder, a value bar that shows the gap visually, and the reasons for the grade listed under it.

## Technical details
- `pickupGrade()` in a new pure `src/lib/pickup-grade.ts`: a percentile within the available pool using the weighted inputs above, mapped to letters. Tests: a waiver-level player gets C; a breakout lead-in-waiting grades above an equal-projection backup.
- `tradeTargets()` gets a relevance gate (`isRelevant` by position rank × team count, or rostered ≥ 60%) and extra sell signals (5-game window, TD-rate vs. position, a market gap from `intel.rosPrev`/market rank, a returning-teammate note via `depthChart`). Tests cover the gate and the market-gap sell.
- Stats freshness: `buildIntel` returns `statsThrough` (max usage week), `statsPulledAt` (latest `nfl_advanced_weekly`/`player_stats` fetch time) and `expectedThrough` (from `currentWeek()` − 1). A shared `<StatsStamp>` in `lab-ui`.
- Player Trends: new route `src/routes/lab.trends.tsx` (with `?player=` search param), reusing `components/charts` and `chart-series.ts`. Data comes from the existing intel usage/extra fields; no new tables. Added to the Lab home and nav.
- Playoffs: `lab.playoffs.tsx` rewritten. It reuses `scheduleBoard`/`playoffStrength` and adds a pure `streamPlan()` helper (tested).
- No database changes expected.
