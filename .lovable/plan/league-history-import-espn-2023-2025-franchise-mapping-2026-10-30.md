# League History Import (ESPN 2023–2025) + Franchise Mapping

## What you get
- **Admin → League History** page (site admin only) for Big Balls.
- Paste your two ESPN cookies (SWID, espn_s2) once; they're stored privately on the server, never shown back or sent to members. A "Test connection" button confirms they work.
- **Fetch seasons** pulls 2023, 2024 and 2025 from ESPN: every team, owner, weekly matchup, scores and playoff flags.
- **Franchise mapping screen**: one row per historical team per season, showing year, team name and owner name. Each row has a dropdown:
  - Link to a current team (pre-filled when the ESPN owner ID matches a current manager, so renames are handled automatically).
  - Mark as **Former member** — you can name them (e.g. "Mike (left 2024)"); their games are kept so current teams keep wins/losses against them.
  - Owner-ID matching means the same person across years groups together even if their team name changed.
- **Import** saves the mapped games. Re-running is safe (replaces that season's history, never touches the current season's live data).
- **Rivalries page and matchup rivalry strip** then show all-time records across 2023 → now, including series vs former members (labeled "Former").

## Not included
- No changes to current-season schedule, scoring, or standings.
- Traveling trophies still undecided.

## Technical details
- New tables: `league_history_franchises` (league, season, espn team id, espn owner ids, names, mapped team_id or former label) and `league_history_matchups` (league, season, week, home/away franchise ids, scores, is_playoff). RLS: members read, site admins write.
- Cookies stored in a service-role-only table `league_espn_credentials` (no client grants); read only inside admin server functions after a `has_role` check.
- `src/lib/league-history.server.ts`: fetch `mTeam`+`mMatchupScore` per season with cookie header; auto-match by owner GUID.
- `src/lib/league-history.functions.ts`: save creds, test, fetch preview, save mapping, import.
- `src/routes/admin.league-history.tsx` UI; admin nav link.
- Extend rivalry loader in `war-room.functions.ts` to merge history games into `rivalry-series.ts` inputs; add tests for merging and former-member series.
