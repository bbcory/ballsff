# Upgrade Audit — Nov 8, 2026 (phone session)

Seven areas, audited and fixed together. ✅ = done in this pass, ⚠️ = found, not changed (reason given).

## 1. Win odds in category and roto leagues ✅

**Found:** the win bar (matchup page, home card, scoreboard, win-history chart, Live Activities) was always computed from fantasy points, even when the matchup is decided by categories. A 7–2 category lead could show as a coin flip.

**Fixed:** new `src/lib/category-odds.ts` (tested). Each category's end-of-week value = current total + projected rest of week (`teamWeek` now returns `restTotals`, the projected stat lines behind the day projections). Counting categories use a √(stats still to come) spread; ratio categories (ERA, FG%, SV%) use a spread that shrinks with the share of innings/attempts left. The matchup chance is the chance of winning more categories than you lose (ties half). The daily engine puts it on each side as `categoryWinPct`, and `winChance()` uses it whenever both sides carry it — so every screen that draws the win bar is fixed at once. A finished category matchup goes to the category winner, not the points leader.

## 2. Speed of daily-sport league screens ✅

**Found:** every request rebuilt the whole player pool (all active players + 3–6 weeks of box scores), and each team's week made ~10 separate database reads (schedule, box scores, saved projections, and one saved-lineup read per day). A 12-team scoreboard ≈ 120+ reads plus the pool; standings, roto, knockout and power rankings repeat that per week. The home screen's "my matchup" computed every matchup in the league to show one.

**Fixed (`hoops.server.ts`):**
- `loadPool` is reused for 90 seconds per sport + scoring (pool doesn't change between those requests).
- `weekShared()` reads a week's schedule, every rostered player's box scores, saved lineups (one league-wide read with 45 days of lead-in) and saved projections **once per request**, shared by every team; `lineupFor` takes the prefetched rows and only falls back to its own read when a team hasn't saved a lineup in 45 days.
- `getHoopsMyMatchup` computes only your game.

Roughly: a scoreboard drops from ~120 reads to ~6, and the home matchup from a full scoreboard to two teams.

## 3. Projection accuracy for every sport ✅

**Found:** the accuracy page only graded football. Basketball graded itself nightly (`nba_projection_grades`) but nothing showed it; hockey, baseball and college weren't graded at all.

**Fixed:** migration **0198** adds `daily_projection_log` (service-role only). `logDailyProjections()` runs with each sport refresh (every 20 min at most): it saves default-scoring projections for players whose game hasn't started (first save wins — never rewritten after the fact) plus a plain season-average baseline, then grades finished days against box scores. Scratches don't count (same rule as football's page). `summarizeAccuracy` (pure, tested) gives average miss, miss vs baseline, % within a sport-sized window, lean (projects high/low), by position and by day. The Projection Accuracy page has a new "Other sports" section with sport chips. Same publish switch as football.

## 4. Security ✅ (one ⚠️)

Checked: row-level security on all 258 tables (all on), write policies open to everyone (none), tables anyone can read (all are public sports data), database functions clients can call that write without checking the caller (none — the two hits are triggers), sign-in/membership/admin checks on every server function, and every scheduled-job URL.

**Fixed:**
- **Chat push notifications could be faked.** `notifyChatSent` let any signed-in user push a "new message" alert to every member of *any* league, with any sender name, and "mention" any user in the app. Now: the sender must be an active member, mentions are limited to that league's members, and the sender's name comes from their profile. DM alerts now require the sender to be in the conversation.
- **Six background-job URLs ran for anyone** (`backfill-grades`, `backfill-history`, `refresh-dvp`, `refresh-nba-projections`, `refresh-odds-weather`, `settle-predict`), including season backfills controlled by the request body. New `guardPublicJob()`: callers with the job token are trusted as before; anyone else gets at most one default run per minute per URL, and their options are ignored. Existing schedules keep working either way. (Best: add the `x-job-token` header to those six schedules like every other job, so they're fully locked.)
- Removed `verifyCommishPin` — unused, and it let anyone guess the commissioner password with no limit.

**⚠️ Not changed:**
- `profiles` is readable in full by any signed-in user, so `last_seen_at` can be read directly even when someone hides their activity (the app itself uses the visibility-checked `social_last_seen`). Closing it means column-level grants on `profiles`, which would break any future column the app reads until it's granted — worth doing deliberately from the terminal session with the app open to test.
- `recordCheckIn` (old ESPN-league check-ins) accepts anonymous inserts. Low risk; remove it if that feature is retired.
- Storage bucket settings live in Lovable Cloud, not in the code; the app only uses signed (private) URLs, which is right.

## 5. Offseason and empty states ✅

Checked a baseball league in November: pool, drafting and trade values work off last season (the new projection model). Fixed the empty spots:
- Weekly rankings with no games in the next 7 days now rank by season value with a note, instead of "No rankings yet".
- The Today card becomes an **Opening week** countdown before a league's first week.
- The Lab shows a note when a sport has no games in the next two weeks.
- Knockout, accuracy logging and refresh jobs already skip cleanly with no games.

## 6. Football Lab tools for other sports ✅

- **Strength of schedule** (Schedule tab, basketball/hockey/baseball): for the next 7 or 14 days, how much each team's opponents give up to a position group vs an average team, with the opponent list. `scheduleStrength` (pure, tested).
- **Backups** tab (hockey, baseball) — football's handcuffs: each team's goalies with their share of starts (teams whose starter is hurt listed first as "Opening"), and each bullpen's closer and next-in-line. `depthRooms` (pure, tested).

## 7. Code health ✅

The pure parts of the daily engine moved out of the 3,000-line `hoops.server.ts` into `src/lib/daily-engine.ts` (week math, slot helpers, auto lineup, lock modes, `dayAdjusted`, `playValue`, the `HoopsPlayer` type), with tests in `tests/daily-engine.test.ts`. `hoops.server.ts` re-exports `dayAdjusted`, `playValue` and `HoopsPlayer`, so nothing else changed. New tests this pass: category-odds, daily-accuracy (incl. schedule strength and backups), daily-engine.

Next candidates: move scoring (`teamWeek`) and the draft out of `hoops.server.ts` the same way, with tests around weekly totals and caps.
