# Full-season College Football fantasy

Add College Football as a first-class fantasy sport in the existing Fantasy experience. Reuse the shared leagues, draft room, My Team, Players, trades, matchup/Pulse, standings, chat, history, awards and commissioner tools. Do not create a separate college hub or copy an engine.

## Navigation
- Fit NFL, NBA, NHL, MLB and CFB in a horizontally scrollable sport strip with full, readable labels. Keep the league picker on its own compact row on narrow screens; retain a single row where there is enough room.
- Selecting CFB opens the user's remembered college league or the existing create/join experience, never another sport's league.

## College rules
- All FBS by default; optional Power Four plus Notre Dame. FCS stays available in Scores but never enters the college fantasy pool.
- One player identity across transfers, with school, conference, primary position, class when provided and status. Commissioner corrections persist through feed refreshes.
- Default QB1 / RB2 / WR3 / TE1 / FLEX1 / Bench8, maximum 16. Optional Superflex and Team Offense each replace a bench spot, as selected. No kicker, defense or IDP.
- Team Offense is a distinct team asset, with at most one on a roster, never a fake player.
- Use the supplied editable half-PPR college formula, including scorer-only two-point conversions and the supplied Team Offense formula. Show missing source stats as a dash; do not invent stats or reuse NFL projections.

## Draft, rosters and transactions
- Required conference, school and position filters applied before rank/name sorting, with name search in Players and draft.
- Snake draft, queue, clock, board and pre-draft tradable owned picks through shared workflows. Require commissioner confirmation of pool, roster and scoring before opening the draft.
- Persist a weekly lineup; lock each player at their own game's kickoff, including neutral sites and conference championships. Later-game bench players remain editable. Bye players may stay in place and score zero.
- Shared add/drop and FAAB claims with college processing after the last game of the slate. An eligible player whose game is still ahead can be added. Pending claims remain creator-private.
- Shared offers, acceptance, commissioner review, votes and vetoes; no alternate trade path.

## Season and shared features
- Follow the actual college schedule and week identifiers, including Week Zero where present, rather than an NFL 17-week grid.
- Conference championship participation on by default; bowls a separate optional period, off by default. Commissioner-set playoffs default to four teams before bowls.
- Feed college scores into shared matchups, compact lineup rows, Pulse history, scoreboard, standings, power rankings, recaps, awards and notifications.
- Keep college rankings separate and site-admin controlled; projections use college production and the league's formula, with honest missing-data states and bye protection.
- New college leagues show no teams until members join, no rosters until drafted and no matchups until Week 1 is generated. No sample players or placeholder teams.

## Technical approach
- Introduce explicit sport adapters for pool, calendar, stat parsing, projections and kickoff locks beneath existing shared queries and transaction/draft services. College is a weekly-lineup sport; do not classify it as a daily sport just to reach another engine.
- Use stable ESPN athlete IDs for college players and separate team-asset IDs. Store school/conference metadata and league-specific corrections with protected, league-scoped access.
- Extend shared asset references, roster eligibility and draft-pick ownership additively where the existing NFL-only foreign keys require it. Preserve all existing sports and public URLs.
- Read FBS rosters and schedules from the existing Scores feed adapters, with bounded concurrency, pagination/conference sweeps and shared caching. A partial refresh must not deactivate players from schools that failed to load.
- Live scoring uses the same box-score source as Scores. Persist corrections and distinguish missing stats from explicit zeroes. Synchronization jobs use the existing private job-token, lease and telemetry safeguards, and skip when no college league needs them.
- Validate Team Offense touchdowns, turnovers and two-point attribution against real college payloads before enabling those assets; never infer offensive touchdowns from a final score.

## Verification
- Test FBS/Power Four isolation, transfer deduplication, persistent commissioner overrides, college scoring, missing stats, optional roster cap and one-Team-Offense limit.
- Test Friday versus Saturday kickoff locks, locked bench players, bye weeks, postponed games, championship/bowl settings and slate-based waiver timing.
- Exercise creation, invitations, draft/pick trades, lineup changes, claims, trades and shared matchup/Pulse screens in a private test league; keep real leagues untouched.
- Verify the sport strip and college filters at phone sizes, then run relevant shared-sport regression tests and check app health.

## Data limits
College injury reporting and some class/participation details can be incomplete. Display only supported information, keep unknown stats explicit, and allow authorized corrections rather than presenting guesses as facts.