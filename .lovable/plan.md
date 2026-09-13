# Standalone fantasy platform: any league, any user, fully ours

## What's wrong today

- The home screen, rosters, trades, trade calculator, power/position ranks, draft order and trophy room all still read the ESPN feed for one hardcoded league. So no matter which league you switch to, you keep seeing Big Balls.
- New leagues can be created, but nothing in the app reads them — there is no team setup, no draft that matters, no scores of their own.
- In the Players list, tapping a player does nothing; the stats/news pop-up is only wired to the old ESPN player IDs.
- There is no way for you (or a commissioner) to move a player between teams, sign a free agent, or drop someone.

## The end state

Anyone signs up, creates a league with settings they choose, invites friends with a code, drafts, sets lineups, plays a season, trades, and adds/drops — all on our data. Big Balls becomes one of those leagues: everything we have in ESPN today is imported once, then ESPN is never read again.

---

## Pass A — Big Balls final import, then cut the cord

- One-time import of the current ESPN season into our league: every team's roster (already done), plus every played week's matchups, scores and records, written into our own schedule/score tables.
- After the import, the app never calls ESPN again. The old ESPN page is removed.
- Verification step: side-by-side check of records and weekly scores against ESPN before the old pages are deleted.

## Pass B — League creation with real settings

A proper multi-step create-league flow, plus a commissioner settings screen to change the same things later (locked once the draft starts, except where safe):

- Basics: league name, season, number of teams (4-16), timezone, public/private.
- Roster: how many QB/RB/WR/TE/FLEX (incl. superflex option)/K/D-ST/bench/IR spots.
- Scoring: full preset picker (standard / half PPR / full PPR) plus per-category editing — passing yards/TD/INT, rushing, receiving, receptions by position, fumbles, kicking by distance, defense points-allowed tiers, bonuses.
- Draft: snake or linear, date/time, seconds per pick, rounds, draft order (manual or random).
- Season: regular season weeks, playoff teams, playoff start week, tiebreakers.
- Transactions: waiver type (rolling priority or FAAB with budget), waiver period, trade deadline, trade review (none / commissioner / league vote), max acquisitions.

Joining: invite code, then claim an open team and name it.

## Pass C — Make every screen league-aware

Rebuild on our own data, driven by the active league:

- **Home**: your live matchup, league scoreboard, standings — for whichever league is selected. No ESPN.
- **Rosters**: each team's roster from our records, with starters/bench/IR.
- **Trades**: propose between any two teams in the league, with the league's own review rule and deadline.
- **Trade calculator**: values from our own player rankings.
- **Power ranks / position ranks / trophy room / draft order**: same features, keyed to the active league, scoped so one league never shows another's data.
- The league switcher actually switches everything; Big Balls is no longer a default for anyone but its own members.

## Pass D — Player pop-up everywhere

Tapping any player anywhere (Players list, matchup, roster, draft room) opens the slide-up card with season stats, projections, news, schedule and matchup difficulty — rebuilt on our player records so it works for every league.

## Pass E — Transactions and admin control

- **Free agents**: sign and drop with roster-size and position rules enforced; waivers run on the league's chosen rule (priority or FAAB bidding).
- **Commissioner tools** (inside their own league) and **site admin** (you, in every league): force a trade between any two teams, add a player straight to a roster, drop anyone, move to IR, edit lineups after lock, and correct a score. Every one of these is logged in a visible transactions feed so the league can see a commissioner acted.
- Site admin keeps the read-only default with an explicit "edit mode" switch.

---

## Technical notes

- New settings tables extend `league_settings` (scoring, roster, draft, waiver, trade, schedule JSON already exist); a typed settings module replaces the hardcoded defaults in `lineup.server.ts` and `engine.server.ts`.
- New tables: `transactions` (add/drop/trade/commish action log), `waiver_claims`, `trades_v2` + `trade_items_v2` scoped by `league_id`.
- A one-off importer maps ESPN weekly boxscores into `schedule_matchups` and `team_week_scores` for Big Balls, then `espn*.ts` server/query modules and `/espn`, `/matchups*` routes are deleted.
- `player-sheet.tsx` is rewritten around `nfl_players` UUIDs, backed by `player_stats` / `player_projections`.
- Every new server function is authorized per league: `is_league_member`, `is_league_commish`, or `has_role(admin)`; all queries filter by `league_id`.

## Order and checkpoints

I'll do one pass at a time and stop for your check after each. Suggested order: A → B → C → D → E. If you want transactions sooner, E can move ahead of D.
