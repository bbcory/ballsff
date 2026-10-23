# Projection engine: smarter injury hand-offs and deeper matchup context

The engine keeps working the way it does now: it projects a stat line, scores it with each league's rules, and shows a "why" breakdown. This upgrade feeds it more detail. Depth charts are never the main input. Who gets the work is learned from how each team actually uses its players.

## Part 1: Hand off lost workload the way each team really does it

When a player is downgraded (Questionable, Doubtful, Out, IR, inactive), his expected snaps, carries, targets, routes and red-zone looks are handed to teammates based on that team's own history, not split evenly or given to whoever is next on the depth chart.

- **Learn each team's "who replaces who" pattern.** For each team and position, look at the games or drives where a player was missing or off the field, and measure who actually picked up his carries, targets, routes and goal-line work. Raiders: most of Washington's work goes to Jeanty. Denver: it gets split across the committee as usual.
- **Committee vs. bell-cow score per backfield.** It comes from snap share, carry share and how evenly the work is spread from week to week. Bell-cow teams hand the lost work to the lead back. Committee teams spread it out.
- **Role-aware hand-off.** Early-down carries, passing-down snaps (routes and targets) and goal-line work are passed on separately. A pass-catching back's routes can go to a different player than his carries do.
- **Questionable means partial.** A Questionable player keeps most of his projection. Only the expected lost share moves, based on how often players in that status sit or are limited. Doubtful and Out move nearly everything.
- **WR and TE too.** When a receiver is out, his routes and targets go to the players who actually fill those snaps (slot for slot where we can tell), plus a small bump to the TE and RBs if that's how the team has adjusted before.
- **QB changes.** A backup QB lowers or reshapes the receivers' projections based on the backup's own efficiency and depth of throws, where we have his data.
- **Faster updates on game days.** Injury reports and inactive lists are checked more often on Sundays, Mondays and Thursdays, so changes show up before kickoff. ESPN-style: Washington gets downgraded, Jeanty's number moves within minutes.
- The "why" breakdown on the player card gets a line like "+2.1 from Washington out (team gives ~80% of his work to Jeanty)".

## Part 2: Use more advanced player stats in every projection

These feed the existing opportunity, efficiency and matchup steps:

- **Opportunity:** snap %, routes run (estimated as pass snaps x route participation where we don't have the real number), target share, targets per route, air-yards share, carry share, red-zone and inside-10 share, two-minute and third-down role. Recent games count more.
- **Efficiency, pulled back toward normal:** yards per route, yards after catch, aDOT, catch rate over expected, rushing yards over expected, explosive-play rate, success rate, missed-tackle/after-contact proxies where available, fantasy points over expected.
- **QB:** EPA per play, completion % over expected, time to throw, deep-throw rate, scramble and designed-run rate, sack rate.
- **Player style tags** (used for matchups): QB = pocket or mobile. RB = power/between-the-tackles or outside/agile, plus receiving back. WR = mostly slot or mostly outside, deep or short. TE = receiving or blocking. Built from usage and size data, never guessed when the data isn't there.

## Part 3: Team defense and offense context, by type of player

New per-team defensive profiles, built from play-by-play and refreshed weekly, with recent games counted more and small samples pulled toward average:

- **Vs. QB type:** points and EPA allowed to pocket passers vs. mobile QBs, including QB rushing allowed (example: Colts worse against running QBs).
- **Vs. pass direction and depth:** middle-of-field vs. outside, short vs. deep. This is the slot vs. outside proxy (example: Patriots strong outside, weaker against slot).
- **Vs. RB type:** runs between the tackles vs. outside runs, yards before and after contact allowed, and RB receiving allowed.
- **Vs. TEs** and vs. receivers by depth.
- **Pressure and coverage:** pressure/sack rate and blitz rate faced, which help or hurt QBs and quick-game receivers.
- **Offense context:** pace, pass rate over expected, red-zone trips per game, offensive line run and pass blocking proxies, implied team total and spread (already used).

Each matchup multiplier pairs the player's style with the matching defensive split, so a slot receiver is judged against slot defense, not overall pass defense.

## Part 4: Honesty about data

- Free public NFL play-by-play, Next Gen Stats and FTN charting cover most of this, updated weekly.
- True routes run, exact slot/outside alignment and personnel groupings aren't available for the current season without a paid provider. We'll use proxies (pass snaps, throw location, NGS alignment data where published) and label them as estimates. Nothing is made up. If a stat is missing, that factor is left out.

## Part 5: Checks before it goes live

- Backtest on 2024–2025 and this season's finished weeks. A new factor stays only if it improves accuracy. Otherwise it's turned off automatically, using the learning step that already exists.
- Spot checks: Jeanty when Washington is out, Denver's backfield split, a mobile QB against the Colts, slot receivers against New England.
- Admin Projections page shows accuracy before vs. after each new factor.

## Open question

You didn't say whether this should also change rest-of-season trade values or only this week's projections. My default: injury hand-offs affect only the week(s) the player is out, and the advanced stats and matchup context also feed rest-of-season values, since they're about the players themselves. Tell me if you want trade values left alone.

## Technical notes

- New tables (migration with RLS, authenticated read, service-role write): `team_backfill_profiles` (per team/position: concentration index, absence-transfer matrix by role), `defense_splits_weekly` (team x split type: qb_style, pass_location, air_depth, run_gap, rb_receiving, te, pressure), `player_style_tags`.
- `src/lib/vacated-usage.ts` (pure): transfer matrix learned from games with player absent or low snaps, shrunk toward a role-based prior; Questionable sit/limited rates by status.
- `src/lib/defense-splits.server.ts`: build splits from nflverse PBP (`pass_location`, `air_yards`, `run_location`, `run_gap`, `qb_scramble`, designed QB runs, EPA), extending `nfl-advanced.server.ts` imports with FTN and NGS.
- `projection-model.ts`: add style-matched matchup multiplier, extra efficiency terms, and a vacated-usage step before team volume; each gets a `Contribution` entry; bump `PROJECTION_MODEL_VERSION`.
- `projection.server.ts` `gatherWeekInputs` loads the new tables. Injury-change trigger re-projects the whole team, not just the player. Game-day status poll is tightened in the existing scheduled job using leases.
- Learning step (`projection-learning.server.ts`) gets per-factor weights so a factor that hurts the backtest is disabled.
- Tests: Raiders-style concentrated transfer, Denver-style committee split, Questionable partial shift, style-matched matchup multiplier, missing data → neutral factor.
