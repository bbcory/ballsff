# Instant-open screens across the app

Extend the "show the last copy instantly, refresh quietly behind it" approach from My Team and Matchups to every screen where it is safe, using one shared system instead of per-page patches.

## What gets it (shows last copy instantly)
- Fantasy: home, standings, schedule, rosters/team pages, players list, player cards, waivers, trades list, transactions, rankings/power rankings, playoffs, league settings view, recap, draft recap, watchlist
- Lab: home, Player Trends, Leaders, D/ST streams, rankings, breakouts and other tool boards
- Scores: sport scoreboards list, standings, news, team pages, player profiles, Matchups history
- Profile / people pages, badges, trophy room, Stubs list
- Status / injury board

## What never gets it (always loaded fresh)
- Live game feeds, play-by-play, live box scores, heartbeat (already near-instant; stale plays would mislead)
- Draft room state and draft queue (picks must be exact)
- Chat threads and DMs (privacy on shared devices)
- Pending waiver claims and trade offers (private, change often)
- Predict balances/picks, shop purchases, admin screens
- Anything mid-edit (lineup save, settings editor) — saving always uses the server answer

## Safety rules
- Saved copies are tied to the signed-in account; signing out or switching accounts wipes them, so nobody sees another person's league.
- League data stays league-scoped (existing rule) — a copy only shows on the same league.
- Copies are marked stale so a fresh fetch always runs on open; the screen swaps quietly when it arrives.
- Size cap and age limit (drop copies older than ~3 days, keep the most recent screens) so phone storage never bloats.
- A version stamp: when an app update changes data shapes, old copies are discarded instead of crashing a screen.

## Extra speed-ups bundled in
- Warm likely next screens when a tab is shown (e.g. neighbouring weeks, the team you tap most).
- Restore saved copies before the first paint so there is no skeleton flash on return visits.

## Technical details
- Add one persister module (`src/lib/persist-cache.ts`) hooked into the QueryClient in `src/router.tsx`: subscribes to the query cache, writes allowlisted successful queries (by key prefix) to localStorage, debounced, keyed by user id + app version; hydrates on client boot with `updatedAt: 0`.
- Allowlist by key prefix (e.g. `engine/standings`, `engine/schedule`, `lab/*`, `sports-teams/*`); denylist wins (`draft`, `draft-queue`, `waivers` claims, `trades` offers, chat, predict, live game/plays/boxscore, admin).
- Clear on auth sign-out / user change via the existing auth listener.
- Migrate `matchup-cache.ts` and `my-team-cache.ts` onto the shared persister so there is one mechanism; keep `week-cache.ts`.
- Add tests: denylisted keys are never saved, another user's copies are not restored, expired/old-version copies are dropped.
- Record the rule in `AGENTS.md`. Verify with Playwright timing on a return visit for Lab, standings and player pages.
