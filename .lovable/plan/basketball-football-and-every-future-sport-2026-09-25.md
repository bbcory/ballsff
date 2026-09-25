# Basketball = Football (and every future sport)

Replace the separate basketball "hub" with the exact same screens football uses. Basketball keeps only what the sport truly needs: its positions, daily lineups, its stat lines, and the categories option.

## What you'll see
- **Draft**: basketball opens the same full-screen draft room — Grid / Players / My Team tabs, player cards with photos, rank, projection, tier, injury and recent form, the clock ring and screen pulse, queue with drag-to-reorder and autopick, the confirm card, the pre-draft setup, commissioner pause/resume/force pick, draft recap and grades, mock drafts.
- **Home**: same dashboard as football — your matchup panel on top with win chance and history graph, then standings, news, activity.
- **Scoreboard + matchup screen**: same scoreboard list and the same compact matchup screen (starters on one screen, bench below, win-chance history, alert me).
- **My Team**: same roster screen, with a day picker added because basketball lineups are daily.
- **Players**: same free agent list, player card popup, watchlist.
- **Trades**: same four-tab trade hub (Block, Teams, My block, Offers) with the same offer builder, grades and balancing suggestions.
- **League pages**: same standings, schedule, playoffs bracket, history, dynasty HQ, rankings, commissioner settings (with basketball scoring/roster options).
- Basketball-only bits stay: daily lineups with tip-off locks, the Projections tab (moves into the Players area), categories scoring.

## How it gets done (order)
1. One "sport adapter" layer so every football screen asks the adapter for players, lineups, scores and projections instead of football tables directly.
2. Draft room on the adapter (biggest visible gap) — retire the basketball draft tab.
3. Home, scoreboard, matchup screen, win-chance history.
4. My Team, Players, player card.
5. Trade hub, standings, playoffs, dynasty, settings.
6. Remove the old basketball hub; football checked for zero changes.
7. Test each screen in the preview for both sports on a phone-sized screen with a real test basketball league (created, drafted, then cleaned up).

## Technical details
- New `src/lib/sport-adapter.server.ts`: `nfl` wraps existing engine/lineup code; `nba` wraps hoops.server.ts (hoops_leagues, hoops_picks, daily_lineups, fantasy_players, nba_daily_projections). Shared DTOs match what football components already consume (PlayerRow, DraftRoomState, scoreboard/teamWeek shapes).
- `getDraftRoom`, draft actions (pick, queue, autopick, pause, setOrder, start, rookie start) branch by league sport; enriched board uses fantasy_players + season_avg + daily projections + admin nba_rank_board / dynasty value.
- Scoreboard/teamWeek/win-history record basketball weeks (7-day spans) so the same WinBar + WinHistorySheet work.
- Route switches (`FootballDashboardSwitch`, etc.) removed; routes render shared components; `src/components/hoops/hub.tsx` deleted at the end.
- Future sports (MLB, CFB, NHL) only add an adapter + sport config entry.
