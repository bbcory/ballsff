# Fantasy Baseball + Fantasy Hockey (full parity)

Both sports ship together as first-class fantasy sports, on the same screens and flows as football and basketball. Only true sport differences change.

## Locked choices
- Scoring: head-to-head points, with commissioner-editable point values
- Matchups: weekly (Mon–Sun), daily lineups that lock when each player's game starts
- Default rosters (commissioner-editable):
  - Hockey: C×2, LW×2, RW×2, D×4, G×2, UTIL×1, Bench×5, IR×2
  - Baseball: C, 1B, 2B, 3B, SS, OF×3, UTIL×2, SP×2, RP×2, P×3, Bench×5, IL×3
- Default points:
  - Hockey: G 3, A 2, +/- 0.5, PPP 1, SOG 0.4, HIT 0.3, BLK 0.5; goalie W 4, GA −2, SV 0.2, SO 3
  - Baseball: R 1, 1B 1, 2B 2, 3B 3, HR 4, RBI 1, BB 1, SB 2, K −0.5; pitching IP 3, K 1, W 5, L −3, SV 5, HLD 3, ER −2, H −1, BB −1

## What each sport gets (same as basketball)
- League creation with the sport picker, plus league settings, commissioner tools, and dynasty/keeper options
- Draft room: live, auto-pick, queue, mock, and rookie/dynasty drafts
- My Team lineup sheet with headshots, position-chip editing, open Bench/IL, and daily locks
- Players screen: free agents by next-game projection, ownership, Add, and injury rules
- Waivers and claims (pending claims private to the creator), plus add/drop
- Trade Hub, Calculator, Finder, and Block, with Value Grade (1–99) and letter grades
- Matchup screen in the compact ESPN style, plus Matchup Pulse (win % timeline with "What changed")
- Weekly scoreboard, standings, playoffs, schedule, and Rivalry Week
- Live fantasy points from the Scores box-score feed, the same feed that powers Live Scores
- Daily projections, weekly and rest-of-season rankings, and an admin ranking board
- Alerts and badges, wired into the existing notification and badge systems

## Delivery order (one build, verified at each step)
1. Sport registry and data: player pools, positions, game times, and stats from the existing Scores feed
2. The shared daily engine extended to cover both sports: draft, lineups, matchups, and transactions
3. Projections, live scoring, and scheduled refresh jobs
4. Every shared screen gets its sport adapters: draft, roster, players, trades, waivers, rankings, matchup, pulse, scoreboard, and rivalry
5. Tests for scoring, slot eligibility, lineup locks, and trade grades; then end-to-end checks with a test league for each sport

## Technical details
- Generalize the basketball engine (`hoops.server.ts` and its functions, the `hoops_*` tables, `fantasy_players`/`fantasy_rosters`/`fantasy_player_games`/`daily_lineups`) into one sport-keyed "daily sport" engine instead of copying it per sport. Add a `sport` column where it's missing (defaulting to `nba`), so existing basketball leagues keep working unchanged.
- In `fantasy-sports.ts`, turn the `mlb`/`nhl` stubs into real definitions. All UI branching moves from `sport === "nba"` to a shared `isDailySport(sport)` check plus registry lookups.
- Player pools come from ESPN team rosters. Live stats are pulled from `sport_games` box scores (one source, matching Scores). Official totals overwrite the live numbers once games go quiet.
- Projections: a per-sport recent-form plus opponent model, modeled on `nba-projections.server.ts`. Baseball accounts for probable starting pitchers; hockey accounts for confirmed starting goalies when available.
- Scheduled hooks use `requireJobToken` + `runJob`, with staggered timing per sport.
- Rivalry Week maximum week per sport: hockey defaults to 24, baseball to 24.
- Migrations follow the GRANT and RLS rules, with league-scoped membership policies.

## Caveats
- Baseball is in its offseason, so live baseball scoring can only be checked against past games until spring.
- The first projections will be rougher than the mature football model, and they'll be tuned over time.
