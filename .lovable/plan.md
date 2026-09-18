# Pull ESPN rosters into Big Balls, on demand

Yes, this is doable and it stays small. Your ESPN league is already readable by the app (that's how the schedule and scores were imported). I'll add a one-button "Sync rosters from ESPN" tool that only you can press, and it only ever touches the Big Balls league.

## What you get

- A new card in Site Admin (owner-only screen) called **ESPN roster sync**.
- A **Preview** button first: it shows, per team, who would be added, who would be dropped, and any players it couldn't confidently match — nothing changes yet.
- An **Apply** button that makes the app's rosters match ESPN exactly for every team in Big Balls.
- A short result summary afterwards: teams updated, players moved, players skipped, and when it last ran.
- Nobody else sees this. Other leagues are untouched — the tool refuses to run on anything but the featured league.

## How matching works

- Teams: matched the same way the season import already does it (by team name), so the mapping is already proven.
- Players: ESPN gives a name, position and pro team; the app's player list comes from a different source, so each player is matched on name + position, then name + pro team as a backstop. Anything ambiguous is listed as "skipped" in the preview instead of being guessed at.
- Defenses and kickers are matched by team code / position rather than by person name.

## What it changes and what it leaves alone

- It rewrites who is on which roster in Big Balls (adds and drops), marked as a commissioner move so it shows up in league activity.
- It does not change lineups, scores, standings, trades or waiver budgets.
- Running it twice in a row is safe; the second run just reports "no changes".

## Technical notes

- New `src/lib/espn-roster-sync.server.ts`: `previewEspnRosters(leagueId)` and `applyEspnRosters(leagueId)`, reusing `fetchEspnLeague()` and `mapEspnTeams()` from the existing ESPN files, plus a name/position matcher against `nfl_players`.
- New server functions in `src/lib/espn.functions.ts` guarded by `requireSupabaseAuth` + a site-admin role check, and a hard guard that `leagueId === site_settings.featured_league_id`.
- Writes go through the admin client into `roster_spots` (delete rows not on the ESPN roster, insert missing ones with `acquisition: 'commissioner'`), and log a `league_transactions` entry summarising the sync.
- UI: an `EspnRosterSyncPanel` component rendered inside `OwnerTools` in `src/routes/_league/admin.tsx`, with preview/apply states and the unmatched list.
