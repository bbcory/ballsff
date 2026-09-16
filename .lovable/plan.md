# Team profiles and a full stats hub

Tapping any team logo or name in Live Scores opens that team's profile: big logo, name, record, conference, roster, player stats, team stats, injuries and recent news. Alongside it, each sport gets a deep, ESPN-style stats section.

## Team profile page

Opened from a team logo or name anywhere in Live Scores — score cards, the game screen, the box score, standings and plays.

Header
- Large logo, full team name, team colors behind it
- Record, conference/division and place in it, current streak
- Next game or final result of the last game, with a tap through to that game

Tabs below the header
- **Overview** — season snapshot, leaders in the main categories, last five results, next few games, injuries, recent headlines
- **Roster** — every player with number, position, height/weight, age, experience; grouped by position for football, by position group for the other sports
- **Stats** — player stats for the team, split by category (passing/rushing/receiving, batting/pitching, scoring/shooting, skaters/goalies), sortable
- **Schedule** — full season schedule with results and upcoming games
- **News** — recent stories about the team

Season handling
- Roster is always the current, up-to-date roster
- Stats shown are the most recent completed numbers, so a player who just signed appears on his new team with last season's line (labeled with the season and, where the feed provides it, the team he produced them with)
- As soon as this season logs games, the numbers switch to this season automatically

College football
- Lightweight profile only: logo, name, record, conference, schedule and news. No full roster or player stat tables (rosters are too large to be useful on a phone).

## Stats hub

A new Stats section in Live Scores, per sport, matching what people expect from ESPN.

- **Players** — leaderboards for every stat category, sortable by any column, with filters for position, team and qualified-only, and a per-game / totals toggle
- **Teams** — team stat tables for offense and defense, sortable, with per-game / totals and league-rank display
- Season selector so past seasons can be browsed
- CFB included at the team level; player leaderboards for CFB limited to top performers rather than the full field

## Navigation

- Team logos and names become tappable everywhere in Live Scores
- Back always returns to the exact screen and date you came from
- Stats sits next to Scores and Standings in the Live Scores header

## Technical notes

- New route `/live/team/$sport/$teamId` with tabbed sections, and `/live/stats/$sport`.
- Data comes from the same public sports feeds already in use, read server-side: team profile (record, colors, logos), roster, team and player season statistics, schedule, injuries and team news. Requests go through the existing mirror/cooldown fetch helper.
- New cached tables: `sport_teams` (identity, colors, conference, current record), `sport_team_rosters`, `sport_player_season_stats` (season-scoped, so last season's line survives a team change), plus a small sync-state table for refresh windows. All public-read with an `anon` SELECT policy and the standard grants; writes happen only from server functions.
- Server functions: `getTeamProfile`, `getTeamRoster`, `getTeamStats`, `getTeamSchedule`, `getTeamNews`, `getStatLeaders`, `getTeamStatTables` — all public, each with its own freshness window (rosters and season stats refresh daily, records and injuries hourly, live-game scores stay on the existing fast path).
- `sport_games` gains `home_team_id` / `away_team_id` so score cards can link straight to a profile without an extra lookup; existing rows backfill on the next sync.
- Table sorting, filtering and toggles run client-side over a cached payload, so switching columns is instant.
- Where a feed does not expose a category for a sport, that filter is hidden rather than shown empty.

## Not included

- No PWA or service worker changes
- No changes to fantasy scoring, rosters or the trade engine
- No paid data providers
