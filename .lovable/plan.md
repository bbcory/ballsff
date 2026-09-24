# Multi-sport fantasy — starting with basketball

## Goal
Add fantasy leagues for more sports, starting with NBA basketball, then MLB, then college football and hockey. Each sport gets the full football feature set in the end. We build the core first, then add projections, rankings and dynasty.

## How it looks
- The top of Fantasy gets sport tabs: **Football | Basketball** (Baseball, CFB and Hockey appear later). Each tab shows only that sport's leagues, and the league switcher works inside the selected tab.
- Everything else (bottom nav, trade hub, chat, top bar) stays the same and adapts to the open league's sport. That means positions, stat names, lineup slots and scoring labels change with the sport.

## Basketball league setup
- The commissioner picks the format when creating the league:
  - **Points**: points per stat, with editable values (PTS, REB, AST, STL, BLK, 3PM, TO, FG/FT made/missed).
  - **Categories** (head-to-head): the default 9 are PTS, REB, AST, STL, BLK, 3PM, FG%, FT%, TO. Each week you win, lose or tie each category.
- Default lineup: PG, SG, SF, PF, C, G, F, UTIL x2, bench 3, IR 2. The commissioner can edit it.
- **Daily lineups**: each player locks at his own tip-off. A "Start active players" button fills your lineup with guys who play that day.
- Matchups run weekly (Mon–Sun) and follow the NBA calendar, with fantasy playoffs in the final weeks before the NBA season ends.

## Phase 1 — Core (this round)
1. Leagues remember their sport and format. Existing leagues are marked football automatically.
2. NBA player pool with photos, teams, positions and injury tags, from the same ESPN feeds the Scores side already uses.
3. Stats come in from game logs every day, and live scoring during games uses the existing live pipeline.
4. League creation gets a sport step, plus basketball scoring and lineup settings.
5. Snake draft room: grid, player cards and queue work for NBA positions and stats.
6. My Team shows a daily lineup view with a day switcher and games-today badges.
7. Matchup screen:
   - Points leagues show the score and win chance.
   - Category leagues show a category-by-category scoreboard (e.g. "5-3-1").
   - Both show games left this week for each side.
8. Waivers and free agents, with filters for basketball stats.
9. Trades and the trade hub work for basketball rosters.
10. Standings and schedule, including category records (W-L-T per category).

## Phase 2 — Brains
- Basketball projections engine: per-game projections from recent form, minutes, pace and opponent, multiplied by games that week.
- Player values power trade grades, draft rankings and the balancing suggestions in the trade hub.
- Admin-only basketball rankings board. Position rankings come from it, same as football.
- Playoffs and brackets, plus the persistent live lock-screen banner for basketball matchups.

## Phase 3 — Dynasty basketball
- Rookie drafts from the real NBA draft class, trading picks up to 3 years out, and taxi squad and contracts, all on the existing dynasty engine.

## Then
Repeat the same pattern for MLB (daily lineups, hitter and pitcher categories or points, innings caps), then college football, then hockey.

## Technical details
- `leagues.sport` (enum reusing the existing sport keys) and `leagues.scoring_format` ('points' | 'categories'). Default is `nfl`, so current leagues are unaffected.
- A sport registry (`src/lib/fantasy-sports.ts`) holds positions, slot eligibility, stat keys, default scoring, default categories and the season calendar. Engines read from it instead of hardcoded NFL values.
- New tables: `nba_players` (or a generalized players table with a sport column), `player_game_stats` keyed by sport, and `daily_lineups` (team, date, slot, player), all with grants and RLS matching the current fantasy tables.
- Per-player lock time comes from the scoreboard start time. Server-side checks reject lineup changes after tip-off.
- Category scoring: a weekly aggregate compared per category. Percentages are computed from totals made/attempted, not averaged.
- Existing NFL-specific code paths are guarded by `league.sport === 'nfl'` so football behavior stays identical.
- Verification: unit tests for category scoring and slot eligibility, then a Playwright pass at 393x852 creating a test basketball league, drafting, setting a daily lineup and viewing the matchup.
