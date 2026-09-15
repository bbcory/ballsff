# Phase B Audit — Standalone Platform Readiness

## 1. Executive verdict

- The standalone engine is real: league create, invite join, draft, rosters, waivers, trades, lineups, schedule, scoring, standings all write to our own tables.
- A brand-new league can be drafted and played end to end without ESPN.
- But a legacy single-league system still runs in parallel and is wired into Home panels and the entire Commissioner Tools page.
- Commish Tools writes to the old hardcoded league regardless of which league is active. This is the worst bug found.
- `commishMovePlayer` (force add/drop) exists server-side but has zero UI.
- Big Balls lineups were never imported: every lineup was auto-filled by rank, which explains Team Honch starting Jake Ferguson over Tucker Kraft.
- Lineup locking is dead code; only a per-player kickoff check exists. Retroactive commissioner editing already works, unintentionally.
- Projections are 100% Sleeper, scored through our own scoring table; DEF/K therefore differ from ESPN by design.
- Mobile/App Store surface is in good shape: legal pages, deletion flow, safe areas, no PWA, no OAuth popups.
- Main mobile risks: `user-scalable=no` in viewport, and ~11 destructive buttons with no confirmation.

## 2. Standalone league scorecard

| Feature | Status | Evidence | Tester impact |
|---|---|---|---|
| Create league wizard | REAL | `engine.server.ts:47-93` → `leagues`, `league_settings`, `teams_v2` | Works |
| Invite-code join | REAL | `engine.server.ts:163-194` | Works |
| League switcher | REAL | `active-league.tsx:43-72`, `user_preferences` | Works |
| Role enforcement | REAL | `engine.functions.ts:97-108` `assertMember` | Works |
| Settings persist | REAL | `engine.server.ts:125-160` | Works |
| Player pool / availability | REAL | `engine.server.ts:383-454` vs `roster_spots` | Works |
| Draft room + clock + autopick | REAL | `engine.server.ts:502-722` | Works |
| Lineups | REAL | `lineup.server.ts:257-401` | Works |
| Add/drop + transaction log | REAL | `transactions.server.ts:79-155` | Works |
| Waivers + scheduled processing | REAL | `waivers.server.ts:59-263`, `api/public/hooks/process-waivers.ts` | Works |
| Trades propose/accept/veto | REAL | `transactions.server.ts:222-385` | Works |
| Schedule / scoreboard / standings | REAL | `lineup.server.ts:406-616` | Works |
| Scoring from stats + `scoring_json` | REAL | `lineup.server.ts:150-254`, `scoring.ts` | Works |
| Chat league scoping | REAL | `chat.ts:68-78` | Works |
| Commissioner Tools page | FAKE for new leagues | `commish.tsx:29-43` imports `league.functions.ts` (no `leagueId`) | Edits hit the wrong league |
| Home announcements / news | FAKE for new leagues | `index.tsx:11,61-78` same legacy calls | All leagues share one feed |
| Force move player | PARTIAL | `transactions.server.ts:158-202`, no caller | Unreachable |
| Activity feed | PARTIAL | `listTransactions` only rendered in Trades tab | No league feed page |
| Trophy room / recap / awards | PARTIAL (ESPN-bound) | `espn.server.ts:1` `ESPN_LEAGUE_ID` hardcoded | Meaningless in new leagues |
| Lineup lock | MISSING | `lineup.server.ts:361` status never set | Lineups editable forever |
| Historical ESPN lineups for Big Balls | MISSING | `espn-import.server.ts:34-97` imports scores only | Wrong starters shown as history |

## 3. Fresh-league happy path, and where it dies

Create league → settings → invite → claim teams → draft → rosters → lineups → schedule → scores → standings → waivers → trades → chat. All of this holds.

It dies at: Commissioner Tools (writes to legacy league), Home announcements/news panels (shared global feed), Trophy Room / weekly recap / awards (ESPN league ID), and no activity feed or force-move UI.

## 4. Redundant screens and files

Merge/redirect: `matchups.tsx`, `matchups_.$week.$home.tsx`, `lineup.tsx` are redirect shims — keep for now, they are cheap.
Consolidate: `rankings.tsx` vs `rank-board.tsx` overlap; `archive.tsx` and `rank-board.tsx` are only reachable from Commish.
Delete later (zero importers): `home/hero-matchup.tsx`, `home/league-scoreboard.tsx`, `home/standings-power.tsx`, `player-quick-view.tsx`, `sos-panel.tsx`, `weekly-awards-card.tsx`, `weekly-recap-hero.tsx`, `espn-sync.functions.ts`, plus ~28 unused shadcn primitives.
Quarantine: `espn-players.server.ts`, `espn.server.ts`, `espn-import.server.ts` — still fetch ESPN hosts.

## 5. P0 blockers

1. Commissioner Tools and Home announcements/news are not league-scoped; they write to the legacy league.
2. Big Balls lineups are rank-auto-filled fiction, presented as history (Ferguson vs Kraft).
3. No lineup lock; the status check is dead code.
4. Admin/commissioner force-move has no UI.

## 6. Safe P1 cleanup

- League-scope the legacy commish/news/history/rankings writes.
- Add confirmation dialogs to the ~11 one-tap destructive buttons.
- Remove `user-scalable=no` / `maximum-scale=1` from the viewport meta.
- Delete the nine zero-importer files.
- Add an Activity feed screen over `league_transactions`.

## 7. P2 later

- Rename Commissioner Tools to Admin Settings, restrict site-level area to you, and publish the projection/value formula there.
- Build OUR OWN proprietary projection engine (usage/role, opponent defense, weather/venue, injuries/news, betting totals when available), weekly + rest-of-season, for new leagues, with an admin-only projection-source switch for Big Balls. Today: Sleeper supplies raw projected stats and we score them through our own league scoring — that is not our own projection model yet.
- Retroactive lineup editing as an explicit, logged commissioner action rather than an accident of missing locks.
- Prune unused shadcn primitives.

## 8. Questions remaining

- Big Balls history: leave auto-filled lineups visible, hide past-week lineups, or let you hand-correct week 1?
- Should new leagues get a hard lineup lock at kickoff, with commissioner override logged?
- Trophy Room / recap / awards: rebuild on engine data, or keep Big Balls-only?

## 9. Proposed cleanup passes

- Pass 1 (low risk, no data loss): league-scope commish + home writes, destructive-action confirms, viewport fix, delete dead files.
- Pass 2 (medium): lineup lock + logged commissioner override UI, force-move UI, activity feed.
- Pass 3 (medium): Admin Settings rename/restriction, formula transparency page.
- Pass 4 (higher): proprietary projection engine for new leagues + Big Balls source switch, ESPN quarantine removal.

No table drops, no data wipes, no PWA, no restyle in any pass.

Say "do cleanup pass 1" to start.
