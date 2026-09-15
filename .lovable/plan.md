# Gap audit: what your league app is still missing

I went through the league engine, settings, waivers, trades, standings and scheduling code and compared it against what ESPN, Yahoo and Sleeper give a league. You already have: draft room + queues + autopick, rosters/lineups with kickoff locks, live scoring and live projections, your own projection engine, waivers (rolling and FAAB), trades with commissioner veto, trade calculator, chat and DMs, rankings, awards, history, admin/commissioner separation, and now auto-generated schedules.

Below is what's genuinely missing, split by how much it hurts.

## Tier 1 — a league cannot finish a season without these

1. **Playoffs.** Playoff teams, playoff weeks and a tiebreaker are all settings today, but nothing reads them. There is no seeding, no bracket, no byes for top seeds, no consolation bracket, no champion. The season just stops at week 14.
2. **Standings tiebreakers.** Standings sort without ever using the league's chosen tiebreaker (points for / head-to-head / points against), so ties are resolved arbitrarily.
3. **Trade deadline.** `deadline_week` is configurable but never enforced — trades can be proposed in the championship.
4. **Trade review window and league vote.** `review_hours` and the `league_vote` review mode exist in settings but no timer and no voting exist; only instant commissioner veto works.
5. **Weekly acquisition limit.** `max_acquisitions_per_week` is stored and ignored.

## Tier 2 — expected in every mainstream fantasy app

6. **Notifications.** Nothing tells a user their trade was offered, their waiver claim won or lost, their starter is out, or their lineup has an empty/bye slot. In-app alert center first; push via the wrapper later.
7. **Lineup warnings.** No "you have an empty slot / a player on bye / an injured starter" banner before kickoff.
8. **Player watchlist and trade block.** No way to follow a player or flag your own players as available.
9. **Injury report / news hub.** Player news exists inside the popup, but there is no league-wide injury or news page.
10. **Matchup extras.** No head-to-head history between two teams, no win-probability or playoff odds, no "best possible lineup" review after a week.

## Tier 3 — polish that makes it feel finished

11. **Keepers.** No keeper or dynasty carry-over between seasons, and no season rollover at all (archive a season, start the next).
12. **Auction draft** and **draft recap/grades** after the draft.
13. **Bye-week planner and remaining strength of schedule.**
14. **Player compare** (side-by-side two players).
15. **Commissioner quality-of-life:** edit a final score, replay/reprocess waivers, email the league.

## Suggested build order

- **Pass A (Tier 1):** playoff bracket engine + seeding + tiebreakers, trade deadline, review timer + league vote, weekly acquisition cap. This closes every setting that currently lies to the user.
- **Pass B (Tier 2):** notification center + lineup warnings + watchlist/trade block + injury page.
- **Pass C (Tier 3):** season rollover/keepers, draft recap, planning tools.

## Technical notes

- Playoffs: extend `generateSchedule` in `src/lib/lineup.server.ts` to leave playoff weeks empty, add a `seedPlayoffs(leagueId)` that snapshots seeds from `getStandings` at the end of the regular season and writes `is_playoff` rows week by week (winners advance as each playoff week finalizes via `team_week_scores`). Byes for the top seeds when `playoff_teams` is not a power of two; optional consolation bracket for the rest.
- Tiebreakers: apply `settings.schedule.tiebreaker` inside `getStandings`, with head-to-head computed from completed `schedule_matchups`.
- Trade rules: enforce `deadline_week` in `proposeTrade`, add a `trade_votes` table plus a pending-until timestamp for `review_hours`, and resolve on a scheduled hook alongside the existing waiver job.
- Acquisition cap: count `league_transactions` of kind add/waiver per team per week before allowing an add.
- Notifications: one `notifications` table (league, user, kind, payload, read_at) written from the existing transaction/waiver/trade helpers, surfaced as a bell in the header with unread count, reusing the chat unread pattern.
- All new tables get league scoping, RLS and grants; no existing data touched.
