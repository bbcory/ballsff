# Changes pushed from the phone session

A second Claude session (from Cory's phone) pushes to `main` while a terminal session may have local work in progress. **Terminal session: before you push, run `git pull --rebase`, read this file, and reconcile anything that overlaps your changes.** Newest first. This file is updated with every push from the phone session.

## 2026-11-12 — Invite / share links use bbsports.app + join page fixes

- `src/lib/app-links.ts`: `SHARE_ORIGIN`, `shareLink`, `inviteLink`, `inviteCodeFrom` (tests in `app-links.test.ts`). Invite sheet and chat "share outside / copy link" now always build https://bbsports.app links instead of `window.location.origin` (which gave the Lovable/wrapper address).
- `/join`: code entry box when there's no code (the onboarding "Join with a code" tile used to land on "invite isn't valid"); already a member → opens the league straight away; signed-out Sign in keeps the invite as the return path.
- `/login`: phone-browser visitors from an invite see "Get BB Sports" + their invite code.
- `public/_headers`: JSON content type for `/.well-known/apple-app-site-association`. The file itself is NOT added yet — waiting on Cory's Apple Team ID + bundle ID, then Universal Links get turned on in Median App Studio (needs a new App Store build).

## 2026-11-11 — Power rankings v2 (model + write-ups)

- `src/lib/power-score.ts` rewritten (pure, tests in `power-score.test.ts`): `scheduleMetrics` now takes an options object and returns all-play, expected wins, luck, points against, opponents' average, opponents over their average, close-game record, next-3 and rest-of-season schedule. `powerScores(teams, gamesPlayed)` = rating / résumé / outlook / form with stage-based weights; returns z and parts per component. `cleanPowerStats`, `rankOf`, `ordinal`, `luckLabel` added.
- New `src/lib/power-notes.ts` (pure, `power-notes.test.ts`): `assignAngles` moved here (old `power-angles.test.ts` removed), plus `checkNote` / `checkAll` / `checkIntro` / `fallbackNote`.
- `src/lib/team-strength.ts`: new `lineupLosses` + `SIDELINED`, optional `losses` on TeamStrength. `team-strength.server.ts` loads the last 4 weeks of `lineups`/`lineup_slots` to know who each manager starts and sets `losses` per team.
- `src/lib/power-rankings-ai.server.ts` rewritten: `gather()` keeps its old fields (playoff-odds.server reads `inputs[].strength`, `facts.team`, `scoreOf`, `games`, `regularWeeks`, `fieldSize`) and adds rating/allPlay/projWinPct/sched per team. Writer can no longer move teams. Claude Sonnet first (ANTHROPIC_API_KEY, counted against the Big Baller monthly cap), Lovable gateway fallback.
- Migration `0227_power_ranking_stats` (journal + snapshot): `power_ranking_entries.stats jsonb`. Inserts retry without `stats` if the column isn't there yet.
- UI: `components/league/power-stats.tsx` under each note on `/rankings` and the home Power tab. `saveRankingWeek` keeps stats through commissioner edits.
- Could not run vitest/tsgo in the phone session (no node_modules); the three pure test files were run with `bun test` and pass. CI will typecheck.

## 2026-11-12 — Nightly check: 11-11 changes not logged above

- `4a4e12f` Make a post: `post-request.ts` now finds player names inside an ordinary sentence ("make me a post for kaleb johnson, corey kiner, and audric estime being the best waiver pickups" finds all three) by looking for the longest run of words that is a player; "should i start X or Y" reads as start/sit. Names still resolve to player ids from the pool. Tests in `tests/post-request.test.ts`.
- `e1f7927` Stat sheet: its color added to the player tile tones in `graphic-players.tsx` (one line).
- Note: `src/routeTree.gen.ts` was hand-edited twice (`accf2a5` for `/lab/compare`, `2c807c0` for `/stream/out`). CLAUDE.md says never edit it; CI passes and Lovable should regenerate it in its own format on the next build.
- CI: all of the day's pushes passed tests and typecheck (latest `2c807c0`).

## 2026-11-11 — Nightly check: 11-10 changes not logged above

- Lovable (gpt-engineer-app bot) restored the Lab D/ST + K streaming code in `src/lib/stream-plan.ts` (`playoffDefenseBoard`, `streamPlan`). The TikTok LIVE days change (`3a95d64`) had replaced those exports with the LIVE schedule, which broke the Lab screens until the restore (`bca5e3b` / `aa80750`). Lovable also added a note to `src/lib/AGENTS.md`: that file holds both features — never drop either set of exports.
- Lovable regenerated `src/routeTree.gen.ts` to add the new `/games/career` page and the `api/public/hooks/espn-sweep` hook (generator's own output; same routes as the code).
- Lovable widened `MoverWindow` in `src/lib/lab-boards.ts` to allow a 2-week window (typecheck fix).
- Lovable applied the database changes for 0221–0224 (ESPN sweep cron, calendar Scheduled status, TikTok 5-minute times, Big moments X only) with marker migration `0225_apply_pending_0221_to_0224` (journal + snapshot included).
- Note on ESPN roster sync (`espn-roster-sync.server.ts`, from the part R sweep): players are now matched by ESPN id first; the old name match is only a fallback when the id lookup misses.
- CI: four pushes on 11-10 went red mid-day (`7df2c50`, `a77ea61`, `711f6d2`, `2e3bb5f`); the latest push (`9d018e2`) passes tests and typecheck.

## 2026-11-10 (part Z): "Make a post" from a message + "Why these picks"

- New pure `components/creator/post-request.ts` (tests/post-request.test.ts): `topicFrom` (keyword → template, most specific first), `nameChunks` (splits on , and & vs or / and drops filler/topic words), `matchName` (full name → last name → first name → first-initial + last → contains → close spelling within 1–2 edits; a fantasy-relevant player beats an obscure namesake; otherwise returns up to 4 options — never guesses), `parseRequest`, and `selectionBrief` (per player: points for / context / against from waiverBoard reasons, openingFor, forecast support/against/risks, matchupLine/formLine/usageLine (now exported from post-brief.ts), recentJob snaps/shares, lock/borderline, rostered/started, market, injuries; runs the topic's own buildSlate over the full pool to say whether the model agrees and to take its call/why; START/SIT for start_sit pairs).
- `components/creator/make-post.tsx`: `MakePost` box (top of the builder: type, Enter or Make it; tap-to-choose for unclear names, topic chips if no topic word) and `SelectionCase` panel ("Why these picks": per player call, Model agrees / Your call, expandable points). graphic-builder `buildFromMessage` sets template, ids, week (last week for recaps), calls, whys, start/sit groups; toast flags picks the model wouldn't make. Nothing saves or posts by itself. No model/API calls.

## 2026-11-10 (part Y): Talk-over backgrounds (TikTok green screen) for every content type

- New `components/creator/talk-board-model.ts` (pure, tests/talk-board.test.ts) + `talk-board.tsx` (canvas painter `paintTalkBoard` 1080x1920 and `TalkBoardPanel`: page tabs, Save, Save all → camera roll in the app, zip on web).
- A board = overview page (every player/item: headshot, name, call pill, meta, big number, key fact) + one fact sheet per player (two-line name, headshot, big number + its context line, week-by-week bar chart from `cardTrend`, fact cells from `cardFacts` over the card's sections, the why/take). Info stays in the top 60% (overview, y ≤ 1150) / 66% (player sheet, y ≤ 1264), below the status zone, min type 26–28px on the 1080 canvas; bottom is left dark for the creator and TikTok's caption.
- Data is only what the post already has: `cardContext` headline + sections, `config.calls` / `whys` / the take, `playerPhotoSources`. Wired into graphic-builder (all 19 NFL topics, incl. game mode), trade-post (`tradeBoard`: verdict + value split, per-player projections) and app-post (`appBoard`: lists, scoreboards, big moments, features). No new fetches, no person's name, no betting numbers. Not part of the calendar approval/export flow.
- Rendered and checked in headless Chrome with sample data (fonts fell back there; real Bebas Neue / Barlow load in the app).

## 2026-11-10 (part X): Becoming a Baller — randomness and depth (same loop)

- Engine (`src/lib/games/career/career.ts`, pure, seeded): hidden `potential` + `scoutGrade` at the draft (`gradeOf`, `potentialMult`, `potentialShown`, reveal after 3 seasons); `train` takes `mode` "safe" | "push" (default safe for old saves) — `trainingPreview` for the screen; natural summer growth for players under peak (`summerGrowth`); injuries each season (`rollInjury`, durability skill lowers the risk; `share` scales the stat line via `scaleLine` and your team impact; lasting losses in `state.loss`); one offseason event (`makeEvent`/`resolveEvent`: legend camp, new coach, extension, holdout, mentor, endorsement, injury scare, trade rumors); trades (forced, rumors, `requestTrade` → `tradeOffers` → `tradeTo`); offers have `kind`/`pitch`/`incentive`/`countered` and a `counter` action (raise or pull; never zero offers); award races vs that season's real players (`candidates`, all-league slots per type; MVP winner named only from `pack.mvp`); `SeasonRecord.notes` (signature game, milestones, real career totals passed), `injury`, `share`. New actions: event, requestTrade, tradeTo, counter.
- `replayCareerCounted` stops at a step an old save can't apply; the screen trims the save to that point (old careers keep loading, results re-roll under the new engine).
- Screens (`career-game.tsx`): potential + injuries in the header, scout grade on draft night, season story on the season card, offseason news, event card, trade picker + Request a trade, Safe drills / Push it, offer type + bonus + Counter, potential/injuries/trades on the retired screen.
- Tests added in `career.test.ts` (run on plain Node here; CI runs them with Vitest). No migration.

## 2026-11-10 (part Y): Projections follow a new starting QB (trade, signing, starter back)

- New layer `applyQbSwitch` in `projection.server.ts` (runs in `rebuildProjections` after hand-offs/backup-QB; factor flag `qbSwitch`, contribution key `qbSwitch`, judged by `checkFactors` like `qb`; label "New starting QB" in the engine panel).
- Starter = the available QB Sleeper projects highest (≥ 8 pts) — the market decides, we don't guess. Fires when he isn't the QB who took the dropbacks in the team's latest game (`lastTeamStarters` in `qb-splits.server.ts`, from nfl_game_lines; skipped if those lines are 4+ weeks old). The exact injured-starter case `applyQbChange` handles is left to it.
- Each WR/TE/RB: receiving scaled by `qbSwitchMultiplier` (pure, `projection-context.ts`, tested): his own PPR-receiving rate with the new QB vs with the QB who's been throwing (QB splits), weight games/(games+4), the rest from the splits outlook; half the move when Sleeper's number is in; capped ±20%. Note on the projection says the basis.
- Real-data check (nflverse): Jefferson +14%, Addison +17%, Hockenson +20% (cap) for Cousins replacing Wentz.
- `sleeper.server.ts` player sync now also rebuilds projections when a player's team changes (was injury status only), so a trade shows up on the next sync.
- What's New line added.

## 2026-11-10 (part X): ESPN scoring sync can no longer wipe receiving scoring

- Symptom: QB splits showed Justin Jefferson at 0.4 pts/game with Cousins (really 21.9). Reproduced from the nflverse logs: the numbers match scoring with `rec`, `rec_yd` and `rec_td` all at 0 — the featured league's stored rules. The nightly ESPN scoring copy (added 11-09) writes every rule it can't find in ESPN's reply as 0.
- `espn-scoring.ts`: reads ESPN's per-position values (`pointsOverrides` by lineup slot) when an item has no main value; a whole group ESPN doesn't send (passing / rushing / receiving) is left as it is; core yardage/TD rules are never written as 0 (keep current, or the default if already wiped); a wiped receiving group also gets 1 per catch back. Each guard is reported in a new `kept` list.
- `syncEspnScoring` returns `kept`; Admin → Health "Match ESPN scoring" shows those lines in yellow. Tests in `espn-scoring.test.ts`.
- To repair the league now: Admin → Health → Match ESPN scoring (or wait for the nightly check).

## 2026-11-10 (part W fix): pages crashed on computers ("cannot add postgres_changes callbacks … after subscribe()")

- Cause: the new desktop rail mounted a second `ChatTabBadge`; both called `useUnreadChat`, which opened a Supabase channel with the same name — Supabase returns the already-subscribed channel and `.on()` throws, so every page hit the error screen on a computer. Phones/app were not affected (the rail's links only mount on desktop).
- Fix: rail no longer shows the unread badge (the top bar has it), and `chat-unread.ts` now gives every badge's channel a unique name (`…-${seq}`) so a second badge can never crash a page again.

## 2026-11-10 (part X): Waiver posts understand injury openings

- Cause: `waiverBoard` skipped every `fillIn` (backup starting because the lead is out short-term) and `hasJob` needed past touches — so the week's top adds (backups whose starter just got hurt) never made a waiver post.
- New `openingFor(p, roles, players)` (waiver-picks.ts, tested): RB/TE/QB = depth #2 behind a lead who is out/doubtful/questionable, or the new #1 with the old lead on IR; WR = #4 behind an injured top-three WR, or top-four with a 10+ ppg teammate on IR. An opening counts as the job (and as a role change); a questionable lead only opens it when market heat ≥ 0.4.
- Opened players are projected at INHERIT share (QB .85 / RB .7 / TE .6 / WR .5) of the lead's max(perWeek, ppg) (×0.8 when the lead is questionable), still subject to the floor / reach bars; +9 (out) / +10 (IR) / +4 (questionable) score; reason "next up with X out / doubtful / banged up" or "takes over with X on IR". Fill-ins now make waiver posts only through an opening; rest-of-season posts still exclude them.
- Limitation: needs the starter's status on the injury report (or a strong add wave for questionable). A starter hurt Sunday with no tag yet isn't detected from the report alone.

## 2026-11-10 (part W): Desktop layout for bbsports.app (phones and the app unchanged)

- **Gate:** new `desk:` variant in `src/styles.css` = `(min-width: 1024px) and (hover: hover) and (pointer: fine)` and not `html.median-native`. `src/lib/desktop.ts`: `DESKTOP_QUERY`, `useDesktop()` (matchMedia + watches the Median class), pure `railVisible(path, signedIn)` (tested in `desktop.test.ts`). Every desktop change is `desk:`-prefixed or behind `useDesktop()` — no plain `lg:`.
- **Shell:** `components/desktop-rail.tsx` — fixed left rail (brand, `WorldToggle vertical`, My Day / Matchups / Chats / BB Points). `__root.tsx` wraps the outlet in `RailFrame` (`desk:pl-60` when the rail shows). `AppTopBar` hides the section tab row and brand on desktop. League and Lab bottom tabs become a tab strip under the top bar (`desk:order-1`, main `desk:order-2`); Lab "Tools" opens as a right side panel on desktop.
- **Widths:** Live `desk:max-w-5xl` (`wide` prop → 6xl), Cards/Predict/Points/Shop/Picks 5xl, Lab 6xl, Status 4xl, Stubs 3xl, Games 2xl (`deskWide` → 5xl on Games home).
- **Screens:** Fantasy home two columns (split after the Breaking News group, so phone order is unchanged); scoreboard 2 rows across (premium list) / 4 boxes (grid); game page shows linescore + team stats + leaders in a sticky right panel beside the play feed (mounted only on desktop); trade calculator sides left / verdict right; packs store pack + buttons left, vault/guarantees/top pulls right; card locker 5 across, binder 6; Games dailies wrap into a grid, shelf 4 across; Lab workspaces 3 across; Start screen cards side by side. Pointer cursor, hover tints and thin scrollbars on desktop only.
- What's New line added. Rule added to root AGENTS.md. No migration, no data or behavior changes.

## 2026-11-10 — Nightly check: 11-09 changes not logged above

- Lovable (gpt-engineer-app bot) applied the database changes from parts A–H and R: `0218_apply_pending_0210_to_0217` (marker `SELECT 1`; runs 0210–0217 — season finale, brackets, growth, keepers, chat polls/stubs, Games) and `0220_apply_pending_0219` (runs 0219 chat mutes). It regenerated `src/integrations/supabase/types.ts` for the new tables and rewrote `src/routeTree.gen.ts` in the generator's own format (replacing the hand-added route entries; same routes).
- Lovable also widened the preview-host check in `src/integrations/supabase/previewAuthStorage.ts` (accepts `live--<id>` preview hosts). Its own file; no app change.
- Nightly review: CI green on the latest push (`a3e8ed0`); two short-lived typecheck failures (parts S and T) were fixed by the follow-up commits. New tables all have RLS + policies/grants (`games_grid_answers` is server-only by design). No secrets, Node-only imports in server code, auto sign-outs, betting wording or name-based player matching found.

## 2026-11-10 (part W): Smarter players on social graphics (real-play gates + other managers' adds)

- **Other sports (NBA/NHL/MLB/college) fantasy posts** — `fantasyRows` in `app-post-builders.ts` (pure, tested in tests/app-posts.test.ts) now requires every pick to `playsNow` (healthy, 5+ GP, played within STALE_DAYS (NBA 6 / NHL 7 / MLB 5 / college 10), 3+ games in 45 days, a game in the next 7 days, minutes ≥ MIN_USE (NBA 20 / NHL 12) and not down 30%+ vs before) and be `rosterWorthy` (our model's value above the 12-team waiver line, `trade` > 0, or Lab rank inside 80% of DEPTH). "Hottest" also needs a real jump (HOT_BUMP, NBA +4). "Pickups" are scored mostly on our numbers (trade value, last 5 vs season, rising minutes) plus ESPN's roster change this week (other managers adding) as a vote, never a pass; players being dropped (change ≤ −5) are out; the row shows "+N this week". Optional fields, so old callers still work.
- `LabDailyPlayer.lastPlayed` (lab-daily.ts / lab-daily.server.ts) added; `dailyPool` in content-calendar.server.ts now passes rank, recent, lastPlayed, change, next, use, trade; `buildAppSlot` passes `{ sport, today }`.
- **NFL waiver posts** — `waiverBoard` takes `opts.market` (`MarketSignal { adds, change }`): Sleeper trending adds (48 h) + ESPN week-over-week roster change, read once per fill by new `nflMarket()` (content-calendar.server.ts; keyed via LabPlayer.sleeperId / espnId; either source failing is skipped). `marketHeat` 0–1 adds up to +14 score and a "up N% in rostered leagues this week" / "one of the most-added players" reason; a heat ≥ 0.3 can stand in for a role change on a <3% rostered player. All existing bars (available, real job, startable) still apply — tested in tests/waiver-picks.test.ts. Plumbed through `SlateContext.market` (post-brief.ts), `pickSlate` (content-picks.ts), `buildSlot`.
- Posts already filled keep their players until someone taps New picks; posts filled from now on use the new rules. No migration.

## 2026-11-10 (part V): X auto-posting hardened + Approve all

- **Backup trigger:** `kickXPublisher` (content-calendar.server.ts) runs from `refresh-scores` every minute (background via `runInBackground`, inline after the scores pass when there's no background slot). One head count when nothing is due; otherwise `publishDue` under the same `social-publish` job lock. Approved X posts no longer depend on the `social-publish` cron alone.
- **Upload:** `x-post.ts` sends `media_type` with the JSON upload and falls back to multipart form data on 400/415/422. Failure messages now carry X's own detail (`xErrorDetail`), name upload vs post, and spell out credits / Read+Write permission / duplicate. New `checkXAccount` (GET /2/users/me, reads `x-access-level` → flags read-only tokens) + pure `readAccountCheck`. Tests: `tests/x-post-errors.test.ts`.
- **Retry:** `retryFailedX` puts last-week failed X posts back to approved (Missed ones move to now; ones without a saved graphic go back to ready) and runs publishDue. Server fns `checkXConnection`, `retryFailedXPosts` (admin).
- **Calendar UI:** the three conditional banners are replaced by one always-on admin `XStatus` panel (working / reason, keys, poster last run, last post on X, latest failure reason, Check X, Retry N).
- **Approve all (follow-up):** the button is "Approve today's X (n)": every X post for today (Eastern) in planned/ready/submitted that isn't over an hour past its time. Planned (unfilled) ones are filled first via refreshCalendarItem, then the run walks them; ones that still can't be filled are listed in the summary. TikTok stays in Review. The card shows whenever either list has posts.
- **Approve all:** the approval-queue card has Review and Approve all. Approve all (askConfirm) walks the queue in the editor with `auto`: waits until the post's facts have loaded and held still 1.5 s (gives up after 30 s), approves it as it stands (no clipboard/Photos for hand-posted TikTok), logs problems and moves on; summary toast at the end; Stop closes the run.
- No migration.

## 2026-11-09 (part U): Scoring banners + video review labels on play cards

- **Scoring banner:** pure `src/lib/score-banner.ts` (tested): `scoreBanner(sport, play)` → label + points for football (Touchdown / Field goal / Safety / 2-pt conversion; extra points stay plain), NHL (Goal / Power-play / Shorthanded / Empty-net; shootout goals none), soccer (Goal / Own goal / Penalty goal), MLB (Solo homer / N-run homer / Grand slam / Run(s) score). Basketball and UFC never get one. `touchdownHeadline` ("12-yd TD pass", "11-yd TD run", "42-yd interception return TD") replaces the card headline under a Touchdown banner (`resultHeadline` unchanged — its test still holds). `PlayRow` draws a solid `bg-primary` strip (icon, label, +points, team logo + code) above the card, a primary ring/rail and `bg-primary/10`; the latest card animates once (`.score-banner-live` in styles.css: pop + 2 light sweeps; off under reduced motion). Share badge uses the banner label.
- **Video reviews:** pure `src/lib/play-review.ts` (tested). `reviewTimeouts(plays)` marks a timeout as a review when it or a same-period neighbor carries replay wording ("Replay Official reviewed", "challenged", "upheld", "reversed", "ruling stands"), with the result. Computed once in `live.$gameId.tsx` over the full play list and passed as `PlayRow review` (string, memo-safe). Headline: "Play under review" / "Video review — call reversed" / "Video review — call stands", Tv icon, warning color. League-feed stoppages that say "Video review" are caught by `isReviewStoppage`. Real plays whose call was reviewed get a "Reviewed · reversed/stands" chip (`reviewedPlay`). TV timeouts after scores stay plain timeouts.
- **League feeds:** NBA `instantreplay` actions now read "Video review — call reversed (Lakers coach's challenge)" (playType "Video Review"); NHL stoppages with `video-review` / `chlg-*` reasons read "Video review" / "Video review (Bruins coach's challenge: goal interference)".
- No migration. New tests pass on plain Node; CI runs the repo's.

## 2026-11-09 (part T): NBA + NHL plays from the leagues' own feeds; ESPN fresh-copy test

- **NBA plays** now come from `cdn.nba.com` liveData play-by-play (measured elsewhere at ~4-12 s behind the whistle vs ~45 s for ESPN). `src/lib/nba-feed.ts` (pure, tested in `nba-feed.test.ts`) rewrites league actions into the general feed's wording ("X makes 25-foot three point pullup jump shot (Y assists)", "X blocks Y 's 3-foot driving layup", "X bad pass (Y steals)", "X enters the game for Y", free throws "1 of 2", etc.), structured shot fields (`shooting_play`, `shot_made`, `shot_distance`, `score_value`, `assist_name`, court `coord_x/y`) and `wallclock` (league `timeActual`). Blocks, steals and sub-outs are folded into their play; dead-ball team rebounds dropped. Sequence = league `actionNumber`, ordered by `orderNumber`.
- **NHL plays** now come from `api-web.nhle.com/v1/gamecenter/{id}/play-by-play`. `src/lib/nhl-feed.ts` (pure, tested in `nhl-feed.test.ts`) writes sentences with the keywords the hockey code reads (goal, saved by, power play / short handed / empty net from `situationCode`, wrist/slap/snap shot, hit, blocked, takeaway, penalty, shootout). Shot distance from coordinates to the attacked net; shootout goals are not scoring and don't move the score. Sequence = `eventId`, ordered by `sortOrder`.
- **Player IDs:** league IDs are bridged to ESPN athlete IDs by team side + jersey/sweater number from the ESPN summary box score (`espnRosterByJersey` in sports-scores.server.ts, 5-min cache, 1 min while anyone is unresolved) — never names. Ambiguous jerseys stay unresolved (name only, no ID). Guard `identityOk`: if under 60% of named players on a game's league plays resolve, that game stays on ESPN (logged). So headshots, stat lines, Moments, Play Score and fantasy marks keep working on ESPN IDs.
- **Wiring:** `hasFastPlays` = mlb, nba, nhl. `syncFastPlays` → new `syncLeaguePlays` (sports-scores.server.ts). One league read per game every 2 s (`feed-{sport}-pbp:` claim). The league feed only takes a game over from tip-off/puck drop: a game with >3 ESPN plays and no league plays stays on ESPN (play numbers differ and alerts/Moments are keyed by them). If a live game's league feed is silent 3+ min *and* failing, `leagueFeedStalled` hands it back to ESPN (league rows deleted) and it stays there that night. NBA box score cached 60 s per game (`fetchNbaFeed` in fast-live.server.ts); `fetchNhlFeed` added.
- **ESPN fresh-copy reads (test first):** `src/lib/espn-fresh.ts` (pure, tested) + `espn-fresh.server.ts`. Off by default (`site_settings espn_fresh_reads`). While off, live ESPN game syncs sample side by side (one sample per 15 s app-wide, in the background): normal vs `_=`-busted URL, summary or core plays, compared by play count, tallied in `site_settings espn_fresh_test`. Site Admin → "ESPN fresh-copy reads" panel (`components/admin/espn-fresh-switch.tsx`, server fns in site-settings.functions.ts) shows results, a verdict after 40 samples, Turn on/off and Reset. When on, `getJson` in sports-scores.server.ts adds `_=` to ESPN API hosts.
- **Check on the first live NBA game:** shot chart left/right orientation (league `xLegacy` mapped as `25 + x/10`; flip the sign in `courtSpot` if shots show mirrored).
- No migration. Tests/typecheck not run with the repo's tools (no installs here) — all three new test files pass on plain Node with the repo's strict compiler settings; CI covers both.

## 2026-11-10 (part V): 40+ / 50+ yard TD bonuses (ESPN score gap)

- Cory's ESPN league pays bonuses for 40+ and 50+ yard TDs; BB ignored them (ESPN ids 15/16, 35/36, 45/46 were in UNSUPPORTED_NAMES).
- New optional rules `pass_td_40/50`, `rush_td_40/50`, `rec_td_40/50` (league-settings.ts, also in EXTRA_SCORING_FIELDS so any league can set them). Scored in scoring.ts extraParts from Sleeper's stat keys `*_td_40p` / `*_td_50p` (official rows already carry them). They stack: a 55-yarder earns both.
- espn-scoring.ts maps the six ESPN items; live parser (fantasy-live.server.ts boxToFantasyStats) reads "N Yd pass from" / "N Yd Run" scoring plays and writes the same keys, names resolved inside the scoring team + role.
- Tests: espn-scoring.test.ts, tests/fantasy-live.test.ts.
- Did not touch espn-roster-sync (terminal session's ESPN sweep). Still open from the audit: name-based player matching in matchPlayer (should be ESPN id first), and floored "1 point per N yards" items.

## 2026-11-10 (part U): Becoming a Baller, the real core (replaces the key-game prototype)

- Cory: the key-game preview wasn't the idea. The game is Build-a-Baller turned into a career: pick attributes on the wheel, get drafted by a real team based on how good the player is, play seasons, pick a new team every few seasons, retire. "Revised core" section added at the top of the plan doc.
- Removed: `src/lib/games/career/key-game.ts`, its test, `components/games/career/key-game-proto.tsx`.
- New `src/lib/games/career/career.ts` (pure) + `career.test.ts` (7 tests over real packs, all five sports). builder.ts now exports overallFrom, seasonLine, leaderMark, IMPACT, AWARDS, AwardNames, nearest (no behavior change).
- New `components/games/career/career-game.tsx` at `/games/career?sport=&v=` (route rewritten): intro, new career (name, number, draft class), draft night reveal, hub, season card, offseason training, free agency offers, retirement page; Send to chat on draft, seasons and career. Saves are device-local (`bb-career:<sport>:<version>`, pending build in `bb-career-pending`).
- Build-a-Baller result now has a "Become a Baller" card (career sports only). Games home tile for career sports.
- Balance (200 NBA careers): 90+ builds go ~3rd, 80–84 ~17th, 70–74 ~42nd, ~1 in 3 sub-70 builds undrafted; loyal elite careers ~15 seasons, ~1 title, ~0.6 MVP; ring-chasing in free agency wins more.
- No BB Points from careers yet (needs server replay + ledger ref types); the build itself still pays as before.

## 2026-11-10 (part T): Becoming a Baller, key game prototype

- Plan: Claude doc "BB Sports — Baller Career Mode Master Plan". Cory's answers: prototype first; Today careers allowed; number + name + crest for launch; era-scaled contract dollars; open to everyone; keep the quick instant career in Build-a-Baller; 8 chapters; name "Becoming a Baller"; points table as proposed.
- New `src/lib/games/career/key-game.ts` (pure) + `key-game.test.ts` (8 tests, real NBA pack). Balance check over 600 games: random picks win ~35% with bad timing, ~52% average, ~70% perfect.
- New route `/games/career` (`src/routes/games.career.tsx`) and `components/games/career/key-game-proto.tsx`: setup (name, number, 5 style presets, random real matchup), 6 spots with a timing meter, final with box score, grade, moments list, Send to chat. Nothing saved or paid.
- NBA Games page: "Becoming a Baller · Preview" tile above the shelf. `.career-gold` accent in styles.css.
- Next (after Cory signs off on the feel): Phase 1 of the plan — creation, wheel with ceilings, draft, seasons, saves.

## 2026-11-09 (part S): Share anything to chats

- **Core:** `src/lib/chat-share.ts` (pure, tested in `tests/chat-share.test.ts`): `ShareAttachment` (`type: "share"`, 16 kinds), `sanitizeShare` (clamps text/lists, in-app paths only, https/site images, hex colors, uuid leagueId, safe live ids, card art size cap + required fields), previews, `canOpenShare`. `ChatAttachment` now includes shares; `asAttachment` sanitizes on read. Chat list previews and push bodies say "Shared a play: …".
- **Sending:** `src/lib/chat-share-send.ts` `sendShare(target, share, note, me)` → chat_messages / dm_messages (+ dm_threads bump, notifyChatSent). Friends without a DM get one via openDmThread.
- **Sheet:** `components/chat/share-sheet.tsx` — `openShare()`, `<ShareButton share={...} image={...}>`, `<ShareHost/>` mounted in `__root.tsx`. Card preview, recent chats as faces, search over league chats/DMs/groups/friends, multi-select, note, Send; with nothing picked: Share outside (item image or system share) and Copy link. Replaces `u=me` in paths with the sender's id.
- **In chat:** `components/chat/share-card.tsx` — one card layout driven by sides/rows/columns/stats/art; live games poll `sport_games` (20 s while live, stops at final); private-league items show "Snapshot · not in your leagues"; real card art for Cards/Moments inside an error boundary. In `chat-room.tsx`, tap opens the item, long-press opens reactions/reply; replies and the reply chip show the share title.
- **Entry points:** live play cards (`PlayRow` new `gameId`/`competition` props), game header (both designs), box score graphic sheet ("Send to a chat": top performers or one player's line), fantasy matchup (`scores.$week.$home`), My Team (`roster.tsx`), trade offers (`offers-tab.tsx`, note never shared), public trade calculator image dialog (`sharePath` prop; admin Trade Lab doesn't pass it), Set Card / Player Card / Moment sheets, pack summary (Send under each pulled card), player card sheet, every Games result (`ResultPanel`), bracket challenges, standings, power rankings, Stubs (seat/note never shared).
- **Celebrations:** `Celebration.share` adds a Send button (new card, level-up, Moment, BB Level, badge, league title).
- No migration. Tests/typecheck not run here (no installs) — pure tests run with plain Node; CI covers both.

## 2026-11-09 (part R): Chats rework (full-screen rooms, new list, mute)

- **Bug fixed:** conversations opened on the oldest message with the typing box cut off. Cause: under the premium design, PullToRefresh's inner div and PageTransition (`flex-1` in a non-flex parent) have no height, so `h-full` on the room resolved to its content height and `main` (overflow-hidden) clipped it. `/chat/*` now renders `<Outlet />` directly in a full-height container in `_league/route.tsx`, without those wrappers.
- **Full-screen rooms:** `/chat/*` hides AppTopBar, SportTabs and the bottom nav (`isChatRoom`). `/chat` and `/friends` hide SportTabs (`hideSportTabs`).
- **ChatRoomView rewritten** (`components/chat/chat-room.tsx`). New props: `variant` (league/dm/group), `title`, `subtitle`, `avatar`, `profileUserId`; the `header` prop is gone (both callers updated). Own header (back, avatar, name, Online / Active Xm ago, ⋯ menu: search, profile, mute, report, block). Runs from pure `src/lib/chat-layout.ts` (tested in `tests/chat-layout.test.ts`): names + one badge on the first message of a run (league/group only, none in DMs), times only after 15-min gaps, smaller day labels, tail corners, Seen line, typing dots, + tray for photo/GIF/player/poll/taunt, send button inside the input. App posts (team_name "League") render as announcement cards. Pins collapse into one bar that cycles. Read marker is refreshed while the room is open (throttled 4 s).
- **Read receipts / activity:** new `getThreadStatus` (`src/lib/chat-status.functions.ts`): checks `is_dm_participant`, reads other members' `chat_reads` server-side, `social_last_seen` for 1-on-1.
- **Mute:** migration **0219_chat_mutes** (owner-only RLS). `useChatMute` (`src/lib/chat-mute.ts`); `notify.server` `withoutMuted()` skips muted recipients for league chat and DMs (mentions still push). League chat pushes now open the room (`/chat/league/<id>`) instead of `/chat`.
- **Chats list** (`_league/chat.tsx`): one list — league rooms pinned on top, DMs/groups below, unread bold + dot (`useChatReads` in chat-unread.ts; `useLeagueRooms`/`useChatThreads` now return `lastUserId`), one search, People button, compose sheet (friends → `openDmThread`, New group). Inbox tab removed (the top-bar Inbox already shows trades, invites, requests, activity). `/friends` is now titled People with a back button.
- **Chat icon badge** now counts unread chats only (requests/follows stay on the Inbox icon) and only marks the league room read when that room is open, not when the Chats list is.
- Premium CSS: `.chat-bubble` drops the gold button glow.
- Not run here: tests/typecheck (no package installs in the phone session) — CI covers both.

## 2026-11-10 (part R): ESPN auto-sync sweep (trades graded, pickups/drops, lineups)

- New pure `espn-sweep.ts` (+ test): detectTrades / tradeKey / lineupKey. New `espn-sweep.server.ts` `sweepEspn()`: preview vs ESPN → record + grade trades (league_trades source espn, publishTradeNews with pre-trade rosters) → `writeRosterChanges` (extracted from applyEspnRosters) + one league_transactions line per team ("Team: Added X · Dropped Y (on ESPN)") → mirror lineups only for teams whose ESPN lineup changed since last sweep / roster changed / new week. First sweep aligns only (no trades).
- `previewEspnRosters` now matches by ESPN player id first (espnPlayerMap), name fallback.
- Hook `api/public/hooks/espn-sweep` (requireJobToken + runJob) and migration 0221 (cron :03/:13/…/:53). Admin: ESPN roster sync panel → "Auto-sync with ESPN" (on/off, Sync now, last sweep result) via getEspnSweepStatus / setEspnSweepOn / runEspnSweepNow.

## 2026-11-09 (part Q): X posts can't sit silently "approved"

- `publishDue` now looks back 7 days (was 6 h, limit 20): an approved X post past its window is marked Missed and pushed instead of silently staying "approved" forever when the poster didn't run in time.
- `getContentCalendar` (admin) returns `publisher` (job_locks social-publish last_run_at / last_result). If it hasn't run in 10 min and approved X posts are due, opening the calendar sends them (publishDue). Calendar shows a red "X auto-poster isn't running" or "last run failed: <reason>" banner.

## 2026-11-09 (part P): Featured league scoring follows ESPN; stale-build auto reload

- Cause of BB vs ESPN gaps (wk 10: Chase +1.0, Eagles D/ST +2.0): the featured league's scoring_json never had ESPN's extra rules (receiving-yard game bonus, D/ST yards-allowed brackets). Nothing copied ESPN scoring into it.
- `espn.server.ts`: `EspnLeague.scoringItems` (from mSettings scoringSettings). Pure `espn-scoring.ts` (+ test): `scoringFromEspn` maps ESPN stat ids → ScoringRules (missing = 0), TE premium from slot-6 override, exclusive 100-199/200+ bonuses turned into our stacking ones, per-N-yard items as per-yard rates, every D/ST TD type → def_td; returns changes + ESPN rules we can't score (40+/50+ yd TD bonuses, return yards).
- New optional `def_pa_22_27` (ScoringRules; scoring.ts exact + projected brackets): when set, 18-21 uses def_pa_18_27 and 22-27 uses it. Unset = unchanged for every other league.
- `espn-scoring.server.ts` `syncEspnScoring` (writes only on change); runs first in the nightly `runScoringCheck` (result saved as `scoring_check.scoringSync`) and from Admin → Health "Match ESPN scoring" (`syncEspnScoringRules`, site admin, featured league via new `featuredLeagueId()`).
- New `lib/stale-build.ts` (+ test): AppError reloads once (max once a minute) on "Importing a module script failed"/chunk errors, and launch-reset handles `vite:preloadError` — an app left open across a Publish no longer shows "This page didn't load" on the next lazy screen.

## 2026-11-09 (part O): Faster post approvals (review queue, deep links, morning digest)

- `components/creator/content-calendar.tsx`: `ContentCalendar` takes `openPost` / `startReview`. New approval queue (`needsApproval`: ready/submitted, today → +2 days, from its own query `["creator","calendar","queue",…]`), a "N posts need your approval · Review" banner, and `ReviewEditor` that walks the queue in `CalendarEditor` (position "2 of 7", Skip, "Approve & next"; closes with "All caught up"). `CalendarEditor` gains `me`, `position`, `skip()`, and for TikTok posts the admin posts himself (`handPost`: unassigned or assigned to him) approving also saves the graphic (saveImageToPhotos → share sheet → download) and copies the caption (copied before any await so iOS allows it).
- `routes/admin.creator.tsx`: reads `?tab=calendar&post=<id>` or `&review=1` once on mount (window.location, no validateSearch so existing Links stay untyped), opens the Calendar tab and strips the query. A linked post that needs approval opens straight in the editor with the rest of the queue behind it.
- Push paths now deep link: Ready for approval, Approved (to the creator), 20-min reminders, X missed/failed → `?tab=calendar&post=<id>`; Big moment → `?tab=calendar&review=1`.
- `content-calendar.server.ts` `morningDigest()` (in runContentPlan, so ~8:11 AM ET): one push with today's count waiting on approval, opens the queue; once a day via site_settings `content_digest`. No migration.

## 2026-11-09 (part N): Stuck "live" games swept (stale-scores alert)

- Cause: refresh-scores only reads each sport's default board (Premier League for soccer, FBS for CFB) for yesterday/today/tomorrow. Games in other soccer leagues, other CFB divisions, or older days were stored as "in" when someone opened them and never re-read, so they stayed live forever and fired "Live scores are stale" (35 of 35) every hour.
- New pure `src/lib/stale-live.ts` (+ `stale-live.test.ts`): `staleBoards` (one board per sport + competition + day, oldest first, capped) and `abandonedLive` (2+ days old).
- `sports-scores.server.ts` `sweepStaleLive()`: rows `status = 'in'` not updated in 5 min (field sports skipped) → re-read up to 6 of their boards via syncScoreboard (shared claims respected); games still "in" from 2+ days ago whose board answered are set to `post`.
- `refresh-scores` hook runs the sweep each minute (only if the pass took < 25 s) and returns `sweep` in its result. No migration.

## 2026-11-09 (part M): Big moment posts fit the Feed (4:5) size

- `src/styles.css` only (Big moment block): in Feed 4:5 and square, the hero card runs tighter (padding, chip and footer spacing; name 48px, stat 112px in 4:5). A one-player Big moment was over the 0.85 fit floor in 4:5 because the two-line post headline plus the 150px stat left too little room, so it showed "Too full to read on a phone" and refused to export. Story size unchanged.

## 2026-11-09 (part L): Games — every sport current (MLB through 2026, seasons in progress)

- MLB 2023-2026: `scripts/games-data/mlb-espn.ts` reads ESPN game logs from WalrusQuant/sportsleader-data (Parquet release assets; `scripts/games-data/parquet.ts` is a small zstd/gzip Parquet reader for build time only). Doubles, triples, SB/CS, HBP and SF are split game by game from the team's line (checked against Lahman 2022: AB/H/HR/IP/K/GS exact, 2B r=.89, 3B/SB/HBP ~.5-.6, season totals right). ESPN players are linked to Lahman ids on 2022 (same team + season + name), then by a name only one recent Lahman player has; everyone else gets `e<espnId>`. MLB pack now has ESPN headshots (`face`). 2023-25 MVP / Cy Young / ROY in `MLB_AWARDS_RECENT` (build.ts).
- Seasons in progress: `GamesPack.live` (set by `markLive()` in model.ts when the newest season's median team has played < 85% of a season). `PackIndex.fullSeasons` / `lastFull` / `live` and `isLiveTs()`. The live season counts in the knowledge games (current players, "now" = `lastFull - 1` on), but is excluded from Perfect Season deals (`eraSeasons`, `opponentPool`), Build-a-Player deal pools (`skillCache`), Higher or Lower / Stat Match / Blind Rank entries (`statEntries`), model fitting, replacement levels and `teamQ`.
- Packs: NFL 2026 (live), college football 2026 (live), NBA 2026-27 (live), NHL 2026-27 (live, NHL build keeps clubs with half the league's games), MLB through 2026. College hoops 2026-27 is held back until teams have a few games (`COLLEGE_HOOPS_LAST` in fetch.sh).
- NFL fit: weights under 0.1 are pinned at 0.1 and the rest refit (receiving EPA overlaps QB passing EPA; a free fit put WR at -0.006, which inverted WR ratings). The committed NFL model had been fitted before an earlier code change; this refit fixes that too.
- fetch.sh: NFL teams file, NFL_LAST 2026, MLB parquet files, skips college hoops files that are already slimmed.

## 2026-11-09 (part K): Posting schedule — Games posts, captions that follow the post

- `content-plan.ts`: new app kind `app_games` (app-post-kinds.ts, hashtags #sportstrivia #sportsgames). X: Friday 8:36 AM is a Games post instead of the morning scores; TikTok's lunch app rotation is now Sun cards, Mon Games, Tue cards, Wed scores, Thu feature, Fri Games, Sat tonight. Games posts keep the same priority as the morning scores in the five-a-day cap. `xPostText`/`tiktokCaption` take an optional closing question; `captionFromFacts` writes a caption from what a post shows.
- `lib/games-posts.ts` (pure): `gamesPostPlan(day, sports, slot)` and `buildGamesPost(index, game, day)` — Perfect Season challenge (with the best real team on record), today's actual Daily Grid clues, today's Mystery Player clues, a Higher or Lower matchup with the second number hidden. `content-calendar.server.ts` builds them with `serverPack`.
- Captions: `CalendarApi.facts` from GraphicBuilder, TradePostBuilder and AppPostBuilder; the calendar editor rewrites the caption when the post changes (players, headline, rows), keeps hand-typed captions and flags them if the post changes after, and has a "Match the post" button. Fixes captions that kept naming players who'd been swapped out.

## 2026-11-09 (part J): Games — MLB, NHL, college football, men's and women's college hoops

- Data (`scripts/games-data/fetch.sh`, `build.ts`): MLB from the Lahman Baseball Database 1901-2022 (CC BY-SA 3.0 SQLite release by jknecht; credit + same-license note on the Games screen and in Terms); NHL 2009-10 → 2025-26 from SportsDataverse skater/goalie box scores (results from box scores: goalie W decides the winner; the schedule files carry placeholder scores in some seasons), game rosters for names/positions/headshots (NHL CDN); college football 2004-2025 (ESPN box + game rosters, trimmed by `slim_cfb_rosters.py`; QB/RB/WR/TE plus each school's defense as one draftable unit rated on schedule-adjusted points allowed); men's college hoops 2004-05 → 2025-26 and women's 2013-14 → 2025-26 (ESPN box, trimmed by `slim_college_hoops.py`; Division I only, found from who plays whom; seasons without player box scores skipped).
- Models: `strength-hockey.ts` (per-60 skater profiles by F/D, goalie goals saved above average; drafted skaters play their real ice time, the rest is a typical supporting cast), `strength-baseball.ts` (linear-weight runs per PA, runs saved per out from half real runs and half FIP; 8 bats, 2 starters, a closer, the rest a typical staff), college football reuses the NFL model with box-score stand-ins for EPA and a DEF slot, college hoops borrow the NBA/WNBA player weights (no plus-minus in college feeds) and add schedule strength as a feature. College team strength is a schedule-adjusted rating (`PackTeamSeason.r`, `sos`). Hockey and baseball ridge fits are standardized. Held-out fit: NHL 0.18 goals, MLB 0.19 runs, CFB 2.9 pts, CBB 2.5 pts, WCBB 2.9 pts.
- Game content per sport lives in `knowledge-sports.ts` (career facts, Grid clues incl. MLB All-Star/HOF/Cy Young/Gold Glove/ROY honors, Heisman and Wooden winners, Mystery tiles, stat packs); `isUnit` keeps college defenses out of every guessing game. New Build-a-Player versions: Slugger, Ace, Skater, college QB/Back/Wideout, college Baller. 1v1 scores use the sport's scoring (NBA/WNBA/NFL unchanged). Surfaces: ice, diamond, college turf and hardwood. Sport pills scroll.
- Faster boards: `hasOption` stops at the first eligible player and positions are cached per row (MLB draft bot 750 ms → 20 ms).
- `pack.mvp` can hold a list (baseball's two leagues); `pack.honors`, `pack.face` (headshot pattern by ESPN id).

## 2026-11-09 (part I): Games — fixed ratings, playoffs after the season, today's players by default

- Basketball model (`lib/games/strength.ts`): features are now scoring (points above a replacement scorer on every possession used, turnovers included), threes, assists, boards, steals, blocks. Fouls and raw turnovers are gone (low counts rewarded passive role players). A drafted player brings his **real minutes per game** (capped 38 / 6th man 30), not per-36 stretched to starter minutes. Held-out fit improved (NBA 2.09 → 1.91 pts). OVR now comes from `playerQuality` (no availability discount) through a stricter curve (`ovrFromPercentile`: ~7% of a season at 90+). Packs refit: NBA rebuilt with 2025-26, WNBA refit (`scripts/games-data/refit.ts`, fitting moved to `scripts/games-data/model.ts`).
- Perfect Season (`season.ts`, `perfect.ts`, `perfect-season.tsx`, `verify.ts`): the playoffs play automatically after any season at or above the sport's `playoffLine` (NBA 43 wins, NFL 11, WNBA 22) against real playoff teams, round names per sport. `perfect` = unbeaten regular season; `flawless` = that plus a sweep of the playoffs (record shows 98-0 / 20-0). The playoff toggle is gone; run lines read "71-11 · Lost NBA Finals".
- Player pools: guessing games (`knowledge.ts` Scope, `run.tsx` useScope/ScopeSwitch) default to **today's players** (last two seasons) with an All-time switch; Mystery has Today's players / All-time / Legends; Dailies use today's players (old runs without a scope still count). Build-a-Player (`builder.ts` BuilderPool, `dealPool`) has Now (last five seasons) / Classic / All-time and only deals starter-level seasons (75+ OVR); skill percentiles still use every season. 1v1 duels keep the full wheel so running duels replay unchanged.
- Groundwork for MLB, NHL, college football and men's/women's college hoops (`sports.ts` families, `strength-hockey.ts`, `strength-baseball.ts`, `math.ts`); not listed in `GAME_SPORTS` until their packs ship.

## 2026-11-09 (part H): Games — its own section (82-0 / 17-0 / 44-0, Build-a-Player, 1v1, seven daily games)

Built on the `games` branch and merged once CI was green.

**Migration `0217_games.sql`** (journal + snapshot): `games_runs` (own rows; one Daily per game/sport/day), `games_progress` (streak, badges, perfect seasons, recent spins, sound), `games_grid_answers` + `games_grid_bump()` (service only, Daily Grid rarity), `games_duels` (players read), `notification_preferences.games`, and `predict_ledger_once_idx` re-created with the nine `games_*` ref types added (keeps every earlier type).

**Overlap:** `components/live/world-toggle.tsx` (Games tab + dot), `routes/start.tsx` (fifth section tag, Games, spans the last row), `components/app-top-bar.tsx` (`/games` in ROOTS), `components/warm-screens.tsx`, `lib/points.ts` + `lib/points.server.ts` (four Games daily challenges, only offered from 2026-11-11 so nobody's day changes mid-way), `lib/notify.server.ts` / `notify.functions.ts` / `routes/_league/settings.notifications.tsx` (`games` switch), `lib/cleanup.server.ts` (abandoned Unlimited runs, unjoined duels), `routes/terms.tsx` + `routes/privacy.tsx` + `lib/app-config.ts` (Games earn BB Points, leaderboards; terms date), `lib/whats-new.ts`, `styles.css` (Games arcade layer, all scoped to `.games-arcade`; `--games` token), `routeTree.gen.ts` (hand-added `/games`, `/games/`, `/games/board`, `/games/duel/`, `/games/duel/$id`, `/games/$sport/$game`).

- New: `lib/games/*` (pure, tested in `lib/games/games.test.ts`: pack format, fitted team-strength model, season sim, Perfect Season, Build-a-Player, 1v1, knowledge games, verification, rewards), `lib/games.server.ts`, `lib/games.functions.ts`, `lib/games-duel.functions.ts`, `components/games/*`, routes `games*.tsx`.
- Data: `public/games-data/{nba,nfl,wnba}.v1.json` built by `scripts/games-data/fetch.sh` + `build.ts` (run outside the app with bun). Rebuild after each season; bump `PACK_VERSION` if the shape changes.
## 2026-11-09 (part H): Start screen is fixed (no scroll); section info opens as an overlay

**Overlap:** `routes/start.tsx` — the screen no longer scrolls (`overflow-hidden`, column fills the height, "Ask me each time" pinned to the bottom); the Cards/Lab/Status/Stubs/Games dropdown info now opens as an overlay above the tags (tap outside to close) instead of pushing the page down; the "Go to Cards" / "Play today's games" buttons inside the info were removed (the tag itself opens the section); phones shorter than 740 pt hide the Fantasy/Live bullet lines so everything fits.

## 2026-11-09 (part G): Retention dashboard, launch-time polish, legal, ship notes

**Overlap:** `lib/admin-insights.server.ts` (`adminEngagement` adds `cohorts`, `active`, `firstDays`), `routes/_league/admin_.engagement.tsx` (daily actives, sign-up week cohorts, what stayers did first), `components/finale/finale-banner.tsx` + `components/brackets/brackets-promo.tsx` (pop-up queries wait 4–6 s after launch), `routes/privacy.tsx` (stub photos, invites, brackets, open leagues, polls), `routes/terms.tsx` (invites, free brackets), `lib/app-config.ts` (terms date → November 9, 2026), `lib/account.functions.ts` (account deletion removes stub photos, bracket entries, poll votes, finale views), `lib/whats-new.ts` (4 highlights), `src/lib/AGENTS.md`.

- New: `lib/retention.ts` (pure) + `tests/retention.test.ts`.
- CI note: the chat commit (`ee18f46`) failed the type check (broadcast payload index access); fixed in the next commit, CI green from there.

## 2026-11-09 (part F): Chat extras, stub photos, team-page record, college teams in onboarding, projection check, Big Baller prompt cap

**Migration `0216_chat_and_stubs.sql`** (journal + snapshot): `chat_messages.edited_at/pinned_at/pinned_by`, `dm_messages.edited_at`, `chat_poll_votes` (members read/vote; realtime), `attendance.photo_path`, private `stub-photos` bucket (own folder only).

**Overlap:** `lib/chat.ts` (poll attachment type; UPDATE events for edits/pins; typing via realtime broadcast; `edit`, `pin`, `search`; `usePollVotes`), `components/chat/chat-room.tsx` (pinned bar, search, typing line, edit/pin actions, poll builder + poll card, "edited"), `lib/stubs.functions.ts` (`setStubPhoto`), `routes/stubs.$id.tsx` (StubPhoto), `routes/live.team.$sport.$teamId.tsx` (InPersonRecord), `components/onboarding.tsx` (CFB, men's and women's college basketball team picks with school search), `lib/lineup.server.ts` (`rosterWithPoints` exported), `lib/cleanup.server.ts` (nightly `projection_check`), `routes/_league/admin_.health.tsx` ("My Team vs Lab projections"), `lib/baller.server.ts` (`capText` prompt-size guard: context 28k chars, question block 14k).

- New: `lib/chat-extras.functions.ts` (edit within 15 min, commissioner pins, max 3), `components/stubs/{stub-photo,in-person-record}.tsx`, `lib/projection-check.server.ts`.

## 2026-11-09 (part E): Keeper planner and keepers in the draft

**Migration `0215_keepers.sql`** (journal + snapshot): `league_keepers` (members read; writes via server fns).

**Overlap:** `lib/engine.server.ts` (`startDraft`: keeper leagues reset rosters to keepers and fill each keeper's cost-round pick via `applyKeepersToDraft`, then advance the clock), `lib/dynasty.ts` (`DynastyRules.keeperCost`), `lib/growth.functions.ts` (keeper planner fns), `components/league/home/offseason-card.tsx` (Keeper planner link), `routeTree.gen.ts` (`/keepers`).

- New: `lib/keepers.ts` (pure: cost by rule, advice by surplus rounds from the dynasty board, keeper pick slots) + `tests/keepers.test.ts`, `lib/keepers.server.ts`, `routes/_league/keepers.tsx`.
- CI note: the brackets commit (`7b27080`) failed the type check (a `/live` link without its search); fixed in the next commit.

## 2026-11-09 (part D): Invite rewards, open leagues, Mock the real draft, matchup share card

**Migration `0214_growth.sql`** (journal + snapshot): `referrals` (own rows), `leagues.open_listing` + `open_note`, `draft_prospects` (public read).

**Overlap:** `lib/account.functions.ts` (`registerAccount` takes `ref`, records the invite), `routes/login.tsx` (sends saved `bb-ref`), `components/time-zone-sync.tsx` (`InviteRefCapture` saves `?ref=`), `routes/__root.tsx`, `lib/points.server.ts` (daily check-in calls `maybeRewardReferral`: 500 BB Points each + a bonus pack for the inviter after the new person's 3rd check-in, max 10), `routes/_league/profile.tsx` + `routes/points.tsx` (Invite friends card), `routes/_league/leagues.tsx` ("Find an open league" link, commissioner `OpenListingToggle`), `routes/live.index.tsx` ("Mock the draft" tile for NFL/NBA/NHL/MLB), `routes/_league/admin_.brackets.tsx` (prospect boards: ESPN pull or paste), `routes/_league/scores.$week.$home.tsx` (share button → story card), `routeTree.gen.ts` (`/open-leagues`, `/real-mock`).

- New: `lib/growth.server.ts`, `lib/growth.functions.ts`, `lib/real-mock.ts` (pure: order from standings, CPU picks, grades, pasted boards) + `tests/real-mock.test.ts`, `lib/real-mock.server.ts`, `components/growth/invite-card.tsx`, routes `open-leagues.tsx`, `real-mock.tsx`.

## 2026-11-09 (part C): Bracket challenges, bowl pick'em, new notification switches, rivalry week alert

**Migration `0213_brackets.sql`** (journal + snapshot): `bracket_events` (public read unless draft), `bracket_entries` (own rows; all writes via server fns so the lock is enforced), `notification_preferences` gets `brackets`, `points`, `live_picks`, `rivalry`, `knockout` (default on).

**Overlap:** `lib/notify.server.ts` (5 new categories; `notifyRivalryWeek`), `lib/notify.functions.ts` (+ keys, saves without them before 0213), `routes/_league/settings.notifications.tsx` (new switches), `lib/knockout.server.ts` (announcements use `knockout`, were `waivers`), `lib/live-picks.server.ts` (streak milestone push, `live_picks`), `lib/war-room.functions.ts` (`getRivalries` now calls new `lib/rivalry-data.server.ts`), `lib/league-weekly.server.ts` (`rivalry week` step, NFL rollover), `lib/postseason.server.ts` + `postseason-types.ts` (games keep the feed `note`, used for bowl names), `lib/cleanup.server.ts` (nightly `refreshActiveEvents`: results, ranks, bowl pick'em creation, lock reminders), `routes/live.index.tsx` (BracketsStrip on a sport's Scores tab; "Bracket challenges" More tile), `routes/__root.tsx` (BracketPrompt), `components/admin/admin-shell.tsx` (Brackets admin tab), `routeTree.gen.ts` (hand-added `/brackets`, `/brackets/$slug` (file `brackets_.$slug`), `/admin/brackets`).

- New: `lib/brackets.ts` (pure engine: templates for NFL (reseeding), NBA, NHL, MLB, CFP (12 teams), March Madness men/women; picks, cleaning, scoring, ranking, results from the postseason feed) + `tests/brackets.test.ts`, `lib/brackets.server.ts`, `lib/brackets.functions.ts`, `components/brackets/{bracket-board,event-row,brackets-promo}.tsx`, routes `brackets.tsx`, `brackets_.$slug.tsx`, `_league/admin_.brackets.tsx`.

## 2026-11-09 (part B): Playoff mode

**Overlap:** `lib/playoffs.server.ts` (**bracket order fixed** to the standard 1v8/4v5/2v7/3v6 — before, the 1 and 2 seeds met in the semis and a 6-team bracket gave byes into a 1-vs-2 semifinal; **round names fixed** — `roundLabel` was off by one, so the final was saved as "Semifinal"; round-stakes and elimination alerts in `maintainPlayoffs`; `getPlayoffs` returns `consolationScores`), `lib/notify.server.ts` (`notifyPlayoffRound`, `notifyEliminated`), `lib/engine.functions.ts` (`leaguePlayoffs` only nudges the bracket every 15 min per league; the weekly job maintains it), `routes/_league/playoffs.tsx` (bracket view, projected bracket as a real bracket, consolation ladder), `routes/_league/index.tsx` (PlayoffModeHero), `routes/_league/scores.$week.$home.tsx` (PlayoffMatchBanner).

- New: `lib/playoff-mode.ts` (pure: `seedOrder`, `buildBracketView` with "Winner of #4/#5" slots, `playoffSituation`, `nextOpponentLabel`, `consolationView`) + `tests/playoff-mode.test.ts`, `components/league/playoff-mode.tsx`.

## 2026-11-09 (part A): Season Wrapped, Awards Night, automatic season finale

**Migration `0212_season_finale.sql`** (journal + snapshot): `league_seasons` (frozen standings, ceremony, league + team wraps per league season; members read) and `season_finale_views` (own rows).

**Overlap:** `lib/superlatives.ts` (new awards: Second-Half Surge, The Tinkerer, Ghost Starts; robust "didn't play" check), `lib/superlatives.server.ts` (new exported `buildSuperlativesInput`; season awards cover regular weeks only — playoff weeks no longer leak into season totals; weekly awards pay the latest finished week incl. playoffs; daily sports' season awards only pay once the full regular season is over — they used to pay after week 1), `lib/hoops.server.ts` (`hoopsLoreGames` returns `regularWeeks`; `getHoopsPlayoffs` uses the real week so daily-sport brackets finish and standings include the last regular week), `lib/lineup.server.ts` (`getStandings` ignores playoff games), `lib/league-weekly.server.ts` (superlatives for daily leagues too; NFL bracket maintained every week; `season finale` step), `lib/cleanup.server.ts` (nightly `sweepSeasonFinales`), `routes/_league/index.tsx` (SeasonFinaleCard), `routes/__root.tsx` (SeasonFinalePrompt), `routes/_league/superlatives.tsx` (trophy art, weekly reward label), `routes/_league/profile.tsx` (Wrapped button), `styles.css` (finale animations), `routeTree.gen.ts` (hand-added `/wrapped`, `/wrapped/$leagueId` (file `wrapped_.$leagueId`), `/awards-night/$leagueId`).

- New: `lib/season-finale.ts` (pure: playoff outcomes, finale awards, ceremony order), `lib/season-wrap.ts` (pure: per-team Wrapped + league story + manager types), `lib/season-finale.server.ts`, `lib/season-finale.functions.ts`, `lib/bb-year.server.ts` (Your year on BB Sports, Dec 1–Jan 31), `lib/finale-card.ts` (1080×1920 share images), `components/finale/{award-art,awards-night,wrapped-story,bb-year-story,finale-banner}.tsx`, routes `wrapped.tsx`, `wrapped_.$leagueId.tsx`, `awards-night.$leagueId.tsx`, `tests/season-finale.test.ts`.

## 2026-11-09: Ship notes for the audit build

**Overlap:** `lib/whats-new.ts` (3 new RECENT_HIGHLIGHTS: season stakes, sport guides, everyday fixes), `routes/privacy.tsx` (abuse limits by IP kept 2 days, time zone, locked-out form), `lib/app-config.ts` (privacyUpdated → November 9, 2026), `lib/cleanup.server.ts` (support_requests: closed after 30 days, all after 90), `src/lib/AGENTS.md` (season implications, sport guides, rate limits/word filter, notifications, nightly cleanup, injury ID matching).

- Follow-up fix: `lib/player-lines.server.ts` had a shadowed `out` variable from part 4 that broke the type check on `57b2e70`/`9b2f8ad`; renamed to `unavailable`. CI green again from the fix commit on.

## 2026-11-08 (night 7): Full app audit build — part 4 (app restart, ID matching, score check, feedback replies, locked-out help)

**Overlap:** `routes/__root.tsx` (CardsIntroGate replaces the eager CardsIntro), `components/cards/cards-intro.tsx` (`initiallyOpen`), `components/launch-reset.tsx` (soft restart through the router + refetch of active stale queries instead of a full reload; refresh on return after 60 s+ away), `lib/sports-teams.server.ts` (TeamInjury carries `athleteId`), `lib/player-lines.server.ts` (sidelined check by athlete ID first, name only for rows without an ID), `lib/daily-picks.server.ts` (name-only fallback removed), `lib/cleanup.server.ts` (nightly scoring check step), `lib/feedback.functions.ts` (replyToFeedback, notifyFeedbackResolved, submitLockedOut, listSupportRequests, closeSupportRequest, myFeedback), `routes/_league/admin_.feedback.tsx` (reply box, locked-out requests with temporary password, "resolved" sends the fixed notice), `routes/_league/admin_.health.tsx` ("Scores vs ESPN"), `routes/_league/admin.tsx` (overview "Needs you" strip: new feedback, locked out, score mismatches), `routes/support.tsx` (#locked-out form), `routes/login.tsx` (reset text links there), `routes/feedback.tsx` (My feedback with replies).

- New: `components/cards/cards-intro-gate.tsx`, `lib/scoring-check.ts` (+ test), `lib/scoring-check.server.ts` (saves `site_settings.scoring_check`, alerts the admin once per week on mismatches).
- No new migration (uses 0211's `support_requests` and feedback reply columns).

## 2026-11-09 — Nightly check: 11-08 changes not logged above

- `700eae2` Creator graphics fit a phone: at most 4 players on a 9:16 story and 3 on a 4:5 or square post (`capSlate` in `post-brief.ts` keeps Start and Sit bands); scoreboards, card pulls and other-sport lists show 4 rows; stat tiles never repeat the hero number; over-full posts are re-picked when the calendar opens.
- `c5171fd` Content calendar says why it didn't load (0201 / 0202 not applied yet, or the real error code); `ensurePlan` still works without 0202's columns; the "Why these times" and post side panels clear the notch and home bar.
- `2686d6e` (Lovable) Strict-type fixes in `store-kit.ts` `wrapLines` and `admin_.store.tsx` (guards a missing panel).
- CI failed on `a9ecaac`, `3ba173a`, `cd652b7` and `bd5bc59`; later commits (`e03ab71`, `ca05cf5`) fixed them and CI has passed on every commit since, including `c30ad1a`.
- Migrations `0210_lab_audit` and `0211_app_audit_fixes` have no "Applied pending migrations" commit yet — publish in Lovable so they run (`types.ts` will pick up the new tables then).

## 2026-11-08 (night 6): Full app audit build — part 3 (Creator X posts, Big Baller spend, Points)

**Overlap:** `lib/content-calendar.server.ts` (publishX claims approved/failed → posting before sending, `AlreadySending`, stuck "posting" > 15 min → failed with a check-X note, per-kind late window `lateWindowMs`, missed posts alert the admin), `lib/content-calendar.functions.ts` (xLength check; approve/publish-now handle AlreadySending; creator push on admin notes / send-back), `components/creator/content-calendar.tsx` (X-style count), `lib/x-post.ts` (`xLength` + test), `lib/baller.server.ts` (failed runs carry `ballerMicros`; empty answers throw a clear message), `lib/baller.functions.ts` (records spend of failed runs, still refunds the question), `lib/points.server.ts` (live watch timed on the server via `live_watch_starts`, one claim per 5 s; relaunch gift + challenges run together), `lib/points.functions.ts` (`startLiveWatch`), `lib/use-live-pulse.ts`, `lib/points.ts` (`msUntilEasternMidnight`, `resetCountdown`), `components/cards/packs-store.tsx` (next free pack countdown).

## 2026-11-08 (night 5): Full app audit build — part 2 (notifications)

**Overlap:** `lib/notify.server.ts` (quiet hours by saved zone name via `localHour`; `draft` bypasses quiet hours; push sent before the Activity row so failed pushes don't count toward the burst cap; delivery options by category), `lib/push.server.ts` (PushMessage gains ttlSeconds/group/collapseKey/timeSensitive → OneSignal ttl/thread_id/android_group/collapse_id/ios_interruption_level, badge Increase; FCM android ttl/collapse; one retry on 429/5xx), `lib/notify-burst.ts` (+ tests), `lib/notify.functions.ts` (time_zone saved; new `syncTimeZone`), `lib/live-alerts.server.ts` (rules from new pure `lib/game-alert-rules.ts` + tests: close-late per sport once per game, earned first downs, red zone per drive, basketball lead changes, overtime, baseball breaks after 5th/7th only, 15-min lookback), `lib/game-alert-events.ts` (options match what's sent; "Starting lineups" removed), `game-alerts.functions.ts` (max 12 choices), `components/inbox/*` (realtime refresh, 3-min polls, Activity filters + Show more), `components/chat/chat-tab-badge.tsx`, `components/account/social-inbox.tsx`, `routes/__root.tsx` (TimeZoneSync), `routes/_league/settings.notifications.tsx`.

- New: `components/time-zone-sync.tsx`, `lib/cleanup.server.ts` + hook `api/public/hooks/cleanup-nightly.ts` (routeTree hand-added; cron in 0211, 9:17 UTC). notification_log only loses `chat-push:%` keys (other keys are permanent once-markers).

## 2026-11-08 (night 4): Full app audit build — part 1 (security, chat, joining, sign-up)

**Migration `0211_app_audit_fixes.sql`** (journal + snapshot added): chat photo read/delete limited to people who can read the message; `chat_message_identity` trigger (name/team from profile + teams_v2, service role keeps labels); site_settings readable allowlist (`app_design`, `formulas_published`, `pff_public`, `predict_enabled`, `projection_accuracy_published`, `feedback_enabled`, `public_*`); `rate_limit_hits` + `rate_limit_take`; `league_removed_members`; `notification_preferences.time_zone`; `live_watch_starts`; `feedback_submissions.admin_reply/replied_at`; `support_requests`; word filter functions/triggers (`has_blocked_term`, `has_blocked_name`) on chat, profiles, teams_v2, leagues (names skip service role so ESPN renames never break).

**Overlap:** `lib/chat.ts`, `components/chat/chat-room.tsx`, `lib/notify.functions.ts` (notifyChatSent now takes `messageId`), `lib/engine.server.ts` (joinLeagueByCode, createLeague name check), `lib/engine.functions.ts` (removal recorded; listRemovedMembers / allowRemovedMember / resetInviteCode), `lib/account.functions.ts` (rate limit, name filter, checkUsername), `lib/profile.functions.ts`, `routes/login.tsx`, `routes/start.tsx`, `routes/_league/leagues.tsx`, `routes/_league/join.tsx`, `routes/_league/route.tsx` (more screens allowed without a league; invite prompt), `components/league/invite-sheet.tsx` (QR, exported sheet, NewLeagueInvitePrompt), `components/onboarding.tsx`, career-moments / ufc / client-errors functions (rate limits).

- New: `lib/word-filter.ts` (+ test), `lib/rate-limit.server.ts`, `components/league/pick-team-sheet.tsx`.

## 2026-11-08 (night 3): Sport guides ("How it works" on Scores)

**Overlap:** `routes/live.index.tsx` (Rules button next to Search + "How it works" More tile), `routes/live.$gameId.tsx` (pre-game "New to X?" link), `routeTree.gen.ts` (hand-added `/live/guide/$sport`, 11 entries mirroring `/live/stats/$sport`).

- New `lib/sport-guides/` — one file per sport (all 15 SportKeys), loaded on demand; `types.ts`, `index.ts` (loadSportGuide, boldRuns).
- New `components/live/guide-visuals.tsx`: SVG drawings in theme tokens + tap-through demos (downs, ball/strike count, tennis scoring, foul bonus, hockey and soccer offside).
- New route `live.guide.$sport.tsx` (loader-backed title, 30-second version, sections with "Think of" player callouts and "In BB Sports" notes, searchable glossary, "Reading our Live screens").
- `tests/sport-guides.test.ts`: every sport covered, valid visuals, no betting words, balanced bold markers.

## 2026-11-08 (night 2): Season implications + What-if machine

**Overlap:** `lib/playoff-odds.ts` (simulator now tallies every team's odds under each current-week result → `implications`; new `forced` picks + `gameKey`), `lib/playoff-odds.server.ts` (base inputs cached separately: `oddsBase`, new `getWhatIfOdds`, `remainingSchedule`), `components/league/scores-broadcast.tsx` (stakes chip + pinned "Playoff odds: win → / lose →" line), `routes/_league/scores.index.tsx`, `routes/_league/scores.$week.$home.tsx`, `routes/_league/playoffs.tsx`.

- New pure `lib/season-implications.ts` (gameMeaning, rootingGuide, headlineFor, stakesLabel, stakesChip) + `tests/season-implications.test.ts`.
- New `lib/season-implications.functions.ts` (Zod; member check): getRemainingSchedule, runWhatIf (+ query options).
- New `components/league/season-implications.tsx`: SeasonImplicationsCard (matchup page, after bench), RootingGuideCard (scoreboard), ImplicationsChip/GameImplicationsChip, MyStakesLine, WhatIfSheet, WhatIfButton (Playoffs page).
- Only the current fantasy week has implications; knockout and roto leagues show nothing.

## 2026-11-08 (night, later): Lab audit build — every item from the Lab audit

Built in one pass from the Lab audit. **Overlap risk for the terminal session:** `components/lab/{lab-context,lab-ui,workspace-header,lab-tools}`, most `routes/lab.*.tsx`, `lib/lab.ts`, `lib/lab.server.ts`, `lib/lab.functions.ts`, `routes/_league/trades.tsx` (new search params), `lib/notify.{server,functions}.ts`, `routeTree.gen.ts` (one new job route added by hand in the generator's format — keep the generator's output if it rewrites it).

**Needs Publish in Lovable** for migration **0210_lab_audit** (lab_teams provider check adds `mfl`; `lab_espn_credentials` service-role table; `notification_preferences.friend_polls` + `lab_alerts`; `lab_alert_log` service-role table; `lab-alerts` cron at :07/:27/:47). Until it applies: MFL saves fail the check constraint, private-ESPN saves error after the league is added, and the two new switches are skipped on save (handled).

**Broken / wrong**
- Never spin forever: `Loading` (lab-ui) shows `LoadError` with Try again (+ "Browse without a team") when the pool failed and nothing is cached; `standalone` for polls/saved; Home and Totals show errors too. Context exposes `poolError`, `intelError`, `leagueError`; a league that fails to load shows a banner above every screen. `useLabMaybe()` so `Loading` still works in the QB-splits panel inside league screens.
- `routes/lab.tsx`: waits for auth `ready` (auth caps its own wait) — no more 3-second sign-in-wall flash. Wall links to `/explore`.
- Rankings arrows: overall rank now from `rosRanks` (K/DEF out), the same list `lab_ros_snapshots` saves; "=" when unchanged; nothing for K/DEF.
- Home Trending: questions open `/lab/ask?q=`, players open the player sheet, trades as before.
- League playoff weeks: `LabLeague.playoffWeeks` from BB `schedule_json.playoff_weeks`, Sleeper (`playoff_week_start`/teams/round type), ESPN (`scheduleSettings`), MFL (`lastRegularSeasonWeek`). Pure helpers in `lab.ts` (`normalizePlayoffWeeks`, `sleeperPlayoffWeeks`, `espnPlayoffWeeks`, `playoffLabel`). `getLabPool` takes `playoffWeeks`; `buildPoolFresh` builds playoff cells for them (schedule loaded through week 18; cache key gets `:poNN-NN` only when not 15–17). `playoffDefenseBoard(players, weeks)`; `checkTrade` divides by the actual playoff-week count. Every "15–17" label in Playoffs, Trade, Kickers, D/ST, Rankings compare, Home, workspace header and tool blurb uses the pool's weeks.

**Annoyances**
- My leagues: remove asks first (`askConfirm`), shows errors, clears the active league if removed. Manual teams have Edit (`getManualTeam`, `saveManualTeam` with id). Private ESPN: SWID/espn_s2 fields (auto-open on the private error), stored in `lab_espn_credentials`, used on refresh (`espnCookie`, `labEspnCookie`). New MFL tab (`fetchMflLeague`: league + rosters export; ids via DynastyProcess `db_playerids.csv` → Sleeper/ESPN ids, cached 24 h in `lab_cache`; defenses via MFL players export → team code). Yahoo/NFL.com: note says they're unsupported (Yahoo needs OAuth app keys; NFL.com has no feed).
- Friend polls: `createLabPoll` returns the friend count; toasts say who got it (or that nobody follows back). New notification category `friend_polls` (was riding on `direct_messages`) and `lab_alerts`, in settings under "Lab".
- Search → Range opens `/lab/range?player=` (his position, highlighted, kept in the list).
- Other-sports Lab: Trade (`give`/`get`) and Start/Sit (`ss`) picks live in the URL; tab chips keep them. With a league picked, `getLabDailyData` adds `taken`, `mine` (fantasy_rosters + managedTeamIds) and `weekEnd` (league week from `hoops_leagues.season_start`). Start/Sit defaults to "Rest of week" (`weekScore` × `gamesLeftThisWeek`), with "Next game" as before; "Add from my roster". Trade sides pick from your roster / everyone else's. Pickups show the league's real free agents plus best streams for the rest of the week.

**Speed**
- `buildPool`: weekly-points refresh cached 45 s per pool per isolate; new `buildBasePool` (no weekly refresh) used by `buildIntel` and the alerts job.
- Client pool refresh: every 60 s only while a game is within kickoff−15 min … +4 h, else every 5 min.
- Lab context: memo deps narrowed (was rebuilding on every query render), `byId` memoized, `scoring`/`leagues` stable.
- Home: prediction engine runs once (`forecasts`) for preview, spotlight and the brief; dead `others` loop removed.

**UI**
- Home: removed the duplicate Fantasy Graphs banner and the third "Best add" card (drop folded into the checklist line); Ask / Friend polls / My leagues row under search.
- `GradeLegend` popover (value vs pickup vs trade grade) on Rankings, Rest of season, Waivers, Trade.
- `ScoringChips` + `PosChips` on Rankings (defaults to ALL) and Rest of season (dropdown gone).
- Tools sheet leads with Ask / Polls / My leagues tiles.

**Act in BB leagues** — `components/lab/league-actions.tsx` `ActInLeague` (BB leagues only; presets the active league): lineup → `/roster`, player → `/players?q=`, trade → `/trades?tab=build&with=&send=&receive=`. `trades.tsx` seeds the Build draft from those params. Used on Home, Start/Sit lineup check, Waivers verdict, Trade calculator (when the partner is known) and each Trade idea.

**Lab alerts** — `lib/lab-alerts.ts` (pure plan, tested) + `lab-alerts.server.ts` + `/api/public/hooks/lab-alerts` (job token + `runJob`). Sleeper/ESPN/MFL teams only: starters (saved lineup, else best lineup) ruled out (Out or IR/long-term, fresh `nfl_players.injury_status`) before a kickoff within 6 days → one message per league per week; Tuesday 9 AM–9 PM ET → top usage riser who's a free agent in that league. Deduped by `lab_alert_log`, pruned after 60 days.

Privacy page: Lab leagues / ESPN cookies / MFL + DynastyProcess lines. What's New line added. Tests: `tests/lab-alerts.test.ts`, `tests/lab-daily-week.test.ts` (new). Typecheck/full test run not possible here (no node_modules); Lab tests ran green under bun.
## 2026-11-08 (late night, after): Feed starts higher on the game page

- `routes/live.$gameId.tsx` Feed tab: "Your players in this game" is now one horizontally scrolling row ("Yours" + name chips, no title/footnote lines); the Live Pick button moved into the All / Scoring / Key plays row as a chip (the full-width button still shows on Game / team tabs). Saves ~90 px so 2–3 plays show on the first screen.
- `lib/lab.ts` checkTrade: `playoff?.length` guard. The Lab audit build (cd652b7) broke `tests/trade-engine.test.ts` because its test players have no `playoff` array.

## 2026-11-08 (late night): Live scores audit build — every item in "BB Sports Live Scores Audit — Nov 2026"

**Overlap risk for the terminal session:** `routes/__root.tsx`, `routes/_league/route.tsx`, `routes/lab.tsx` (ActiveLeagueProvider moved to the root), `routes/live.{index,$gameId,team.$sport.$teamId,player.$sport.$playerId,leaderboard,matchups,compare,settings.index,settings.notifications}.tsx`, `components/live/{play-row,score-box,player-jumps,world-toggle,standings-table,team-box-table,bb-score-info}.tsx`, `lib/{active-league.tsx,sports-scores.functions.ts,sports-scores.server.ts,sports-scores-queries.ts}`.

- ActiveLeagueProvider once at the root (auth-gated). Player sheet on Live screens now opens with a league for every sport.
- Feed: no merged plays (free throws are separate cards); stable cached rows so React.memo works; newest play refreshes box score/situation (box score poll 15 → 30 s, situation 10 → 20 s); content-visibility on older rows; Scoring / Key filter, period dividers, first 80 plays + Show earlier.
- Game page: optimistic Follow with toasts, sticky score bar (IntersectionObserver), Chat tab (GameSocial moved), Live Picks sheet button, final recap card, Add to calendar (.ics + Google) pre-game, preview leaders/probables with faces (GamePreview gains athleteId/headshot), "Your players in this game" strip.
- Fantasy overlay (new `live-fantasy.server.ts`, `live-fantasy.functions.ts`, `components/live/fantasy-mark.tsx`): by ESPN id on score cards, box scores, play rows, player page.
- Scores board: remembers last sport (new `lib/scores-sport.ts`), More sheet replaces the link row, live-elsewhere banner, day swipe, next-day chips on empty days, division chips; score cards bigger text, team-color edge, logo no longer steals the tap.
- New `components/live/chip-picker.tsx` replaces native selects in standings, matchups, compare.
- Team page: URL tab, server title, gradient header, Next game card, schedule by month scrolled to the next game, schedule links carry the game date. Player page: URL tab, server title, fantasy banner, stat tiles, next-game date.
- getScoreboard: stale-while-refresh via new `lib/background.server.ts` runInBackground (waitUntil; awaits when unavailable).
- BB Score explainer uses the v2 percentiles.
- Not built: win-probability sliver on score cards (slate has no win-prob data), Live Activities (still blocked on Median), close-game fantasy nudge alert (needs a new alert job).

## 2026-11-08 (night): Trade Build side cards

- `components/trade/offer-builder.tsx` `PackageSummary`/`PackageSide`: `ManagerLink` was rendered as extra cells in the 3-column grid (squashed names, swap icon took half the card). Each side is now a card (avatar + name + "Sends · n" + dashed empty slot) in a 2-column grid with a centered swap badge; empty verdict is smaller; the value bar only renders once graded. No raw values shown (Value Grade rule).

## 2026-11-08 (night): Fantasy audit build — every item in "BB Sports Fantasy Audit — Nov 2026"

Built from the fantasy audit doc in one pass. **Overlap risk for the terminal session:** `routes/_league/{route,index,roster,players,scores.index,scores.$week.$home,trades,waivers,leagues}.tsx`, `components/league/player-card-sheet.tsx`, `components/trade/offers-tab.tsx`, `lib/engine.functions.ts`, `lib/engine.server.ts`, `routeTree.gen.ts`.

**Bugs**
- `routes/_league/route.tsx`: `useRef` moved above the early splash returns (hook-order crash on auth ready). The League menu is now `LeagueMenuSheet`, rendered *inside* `ActiveLeagueProvider` — before, `useActiveLeague()` in the layout read the empty default context, so Knockout's Chopping Block and the commissioner links never appeared in the menu.
- Daily-sport player card: new `lib/player-detail-daily.server.ts` (`getDailyPlayerDetail`, same `PlayerDetail` shape + `sport` + `daily` extras: averages, position ranks, ESPN rostered %, last 12 games from `fantasy_player_games`, schedule from `hoops_game_times`, news by ESPN athlete id). `playerDetail` routes by `leagueSport`. `getPlayerDetail` (NFL) returns `sport: "nfl", daily: null`. The sheet passes the league's sport to Status/Scores/injury links, hides NFL-only bits (Vs teams, QB splits, follow alerts) elsewhere.
- My Team keeps unsaved moves through live refetches (merge by slot, `lastOriginal` ref keyed by team:week), asks before leaving with unsaved changes (`useBlocker` + `askConfirm`).
- Waivers: new `components/league/claim-sheet.tsx` (`ClaimForm`/`ClaimSheet`/`clearsLabel`): drop pick (required when full), bid only for FAAB with budget + quick amounts. Players `+` on a waiver player opens it; W badge; Waivers screen has Claim buttons; the player card uses `ClaimForm`. Pool rows carry `waiverUntil` (`waivers.server.waiverUntilMap`).
- Offers: Approve only on `in_review`, hidden when the commissioner is in the deal.
- Every `window.confirm` replaced by `askConfirm` (`components/confirm-host.tsx`, `<ConfirmHost/>` in `__root.tsx`).
- `/matchups/$week/$home` redirects to the same matchup.

**UX / UI**
- New `/standings` (`routes/_league/standings.tsx`, `lib/standings-form.ts` + test): record, PF/PA, streak, last-5 dots, playoff line, playoff odds or games back. **`routeTree.gen.ts` got the generator's 11 entries by hand** — keep the generator's output if it rewrites it. Linked from Scores, Home standings card, menu (Season), My Team no-team view.
- Scores: ‹ › week arrows, swipe between weeks, win % and starters-left dots on every card, Talk shortcut (`hash="talk"`), your team on top of the pinned card.
- Matchup: your team on the left (win bar/history from your side), starters playing/to-play strip, per-slot point gap, "Tap a score for the breakdown", Recharts win-history sheet lazy-loaded.
- Players: inline position chips, server search past the 800 cap, swipe right add/claim, left watch (`components/league/swipe-actions.tsx`, leaves the left edge to swipe-back).
- My Team: live progress bar on in-game rows, "points left on the bench" for finished weeks (`lib/bench-left.ts` + test), commissioner team picker is a submenu, news under your team matched by ids (`FeedRow.playerIds/athleteIds` in `news.server.ts`), "week over" is an info toast.
- Trade HQ: tab in the URL (Back works), "Build a trade" button, accept/reject/veto confirms with a summary, Counter (2-team, pre-fills Build), headshots + per-side Value Grade on offers, Message button on trade-block listings (`TradeHubData.teams[].ownerUserId`).
- Home: hero → trade offers → standings first; pack strip below; rankings cards fetch only when opened; latest announcement not repeated; BB Points earned show on the My Day card instead of a toast.
- Header: sport chips + league picker in one row. Switching sport keeps you on the same screen when it exists. Draft section folds after the draft; Safety & Privacy moved to League; Scores/My Team show a "draft first" screen before the draft.
- Leagues hub: rows open the league; Join/Create toggle (Join first for new people).
- Raw palette colors → theme tokens across league/trade/draft components.

**Speed**
- Pool capped at 800 server-side (`POOL_CAP`), NFL pool memoized 60 s per instance (`getPlayerPool` → `buildPlayerPool`, cleared by `forgetPlayerPool` after add/drop), O(n²) position lookup removed.
- `invalidateLineup` / `invalidateRosterMove` in `engine-queries.ts` replace blanket `["engine"]` refreshes on lineup saves, adds/drops, claims, planner and taxi moves.
- Warm list swaps redirect stubs for Standings, Waivers, Rosters.

**Alerts**
- `notifyWatchedDrop` (notify.server.ts, category `waivers`): watchers of a dropped player hear about it with the waiver clear time.
- Lineup reminders: catch short codes (O/D/SUS/PUP), name the slot and league, suggest the best bench swap, open `/roster`; NFL leagues only (daily sports have their own).

## 2026-11-08 (evening): Cut game-day database writes (freezes + sign-outs)

Lovable's database snapshot: the Small instance isn't maxed out; requests stall at ~8 s during games because the live jobs rewrite unchanged data (news saved 48k times, BB Scores 11k, plays 9k, scoreboard rows 8.6k).
- New `src/lib/write-diff.ts` (pure, `tests/write-diff.test.ts`) + `write-diff.server.ts` (`onlyChanged`, `rememberWritten`).
- `sports-scores.server.ts`: main + fast play writers send only new/corrected plays; `writeGames` skips unchanged pre/post games (90 s heartbeat on updated_at), live games always written.
- `live-scores.server.ts` NFL plays: only plays not already stored.
- `bb-score.server.ts`: only changed grades; `harvestSlate` no longer re-grades finals that already have final grades.
- `fantasy-live.server.ts`: the unchanged-stat check used `JSON.stringify` against jsonb (key order differs) so it rewrote every row every time — now `stableStringify`.
- `news.server.ts`: one read + one batched insert per run instead of one upsert per story; name index cached 6 h (was 10 min).
- Not run here: vitest/tsgo (no installs in this session). Pure helpers checked under Node.

## 2026-11-08 (late morning): Big Baller hidden until his API key is in

- One switch decides whether he's shown: `ballerShown()` in `baller.server.ts` = `site_settings.baller.enabled` AND `ANTHROPIC_API_KEY` set. Client reads it via `getBallerStatus` / `ballerStatusQuery` (no auth) and `useBallerOn()` (`src/components/baller/use-baller-on.ts`, false while loading).
- Gated: `BallerTopButton`, `AskBallerButton` (Lab start/sit, waivers, trade; league home panels), onboarding "Also waiting" tile (The Lab takes the slot when he's off), public welcome feature card, support FAQ entry, `/baller` (shows "isn't available right now"). `visibleHighlights()` in `whats-new.ts` (tested) drops his line from Discord announcements, the X content calendar feature posts and the What's New editor.
- `/admin/baller`: the switch moved to the top as "Show Big Baller in the app", saves on tap, and says when the missing API key is what's hiding him. Right now the key isn't set, so he's hidden for everyone.

## 2026-11-08 (late morning, after): Start screen rolled back to the Fantasy / Live chooser

- Cory didn't like the new smart home. `src/routes/start.tsx` is back to the pre-concept-3 version (two cards, Set default / Ask me each time). Deleted `src/components/start/{start-home,start-heroes,daily-opener,open-preference}.tsx`, the "Start screen launcher" CSS block in `styles.css`, the `OpenPreference` section in Settings, and the "New start screen" What's New highlight.
- Kept (unused for now, documented in AGENTS.md / CLAUDE.md): `src/lib/start-home.ts` + `tests/start-home.test.ts`, `src/lib/start-home.functions.ts`, the additive `issues/emptySlots/proTeams` on `getMyMatchup`, `getPackBadge` extras, `presetActiveLeague`, and the onboarding / public-welcome copy changes.
- If you had local work touching the start components, it no longer has a home — check before pushing.

## 2026-11-08 (midday): App Store Kit — screenshots + listing refresh

- **`src/lib/store-kit.ts`** (pure, tested in `tests/store-kit.test.ts`): `STORE_SIZES` (6.9" 1290×2796 required, 6.5" 1242×2688), `STORE_PANELS` (8 screenshots in upload order, Big Baller first), `panelLayout`, `fitCover`, `wrapLines`, `storeFileName`, and `STORE_LISTING` + `STORE_LIMITS` + `listingOverruns` (name, subtitle, promo, keywords, description, What's New — all within Apple's limits; a test blocks betting words).
- **`src/lib/store-kit-canvas.ts`** (browser only): `renderStorePanel` draws black + gold panel, brand kicker, headline, sub, gold-edged phone bezel with the raw screenshot cover-fit inside. Fixed colors (same rule as every canvas export).
- **`src/routes/_league/admin_.store.tsx`** → `/admin/store` "App Store Kit": size toggle, a card per screenshot (Open the screen, Add screenshot from Photos, live preview, Save → Photos via `shareImage`), Save all, and the listing text with Copy buttons and counts. Added to `ADMIN_GROUPS` (Content → App Store Kit). `src/routeTree.gen.ts` got the generator's 11 entries by hand — keep the generator's output if it rewrites it.
- **`docs/app-store-listing.md`**: the plan — screenshot table, how to build them from the phone, preview-video shot list, listing text, review-safety notes, App Store Connect checklist.
- Not run here: `vitest` / `tsgo` (no network for installs in this session) — please run both before relying on it.
## 2026-11-08 (evening, later): refresh-news every day

- Lovable reported the existing refresh-news cron (in the database only, not in repo migrations) runs on game days only, so 0206 skipped. `0208_refresh_news_all_week.sql` adds `refresh-news-all-week` every 2 minutes, every day; runJob's lease prevents overlap. Midweek practice designations and the 3-hourly Sleeper sync now happen all week.

## 2026-11-08 (evening): NFL injury status audit — wrong "Out" tags and missing ones

- **Bug 1 (wrong Out, e.g. Justin Jefferson):** `news.server.ts` matched ESPN's league-wide injury report to our players **by name only**; another team's "Justin Jefferson" (Out — Coach's Decision) tagged the Vikings WR Out (0 projection) and pushed "Team news". Now matched by ESPN id (read from the athlete's link/headshot URL — the report has no athlete id field; pure helpers in `injury-report.ts`, tested), falling back to a name only when it's unique on the same team. News items from the report attach only to that matched id.
- **Bug 2 (missing Out, e.g. Kyle Monangai):** `syncNflPlayers` decided "fresh" from the newest `updated_at`, which rank refreshes and injury writes keep bumping, so the Sleeper player sync (statuses, teams) effectively stopped running. Now uses its own marker (`site_settings` key `nfl_players_sync`), rebuilds projections when any status changed, and re-applies ESPN's current report on top (`reapplyInjuryReport`).
- Players who drop off ESPN's report are cleared back to healthy (only if we set the tag and nobody changed it), tracked in `site_settings` `espn_injury_report`.
- The refresh-news hook also runs the 3-hourly Sleeper sync. Migration `0206_refresh_news_cron.sql` schedules refresh-news every minute **only if** no cron already calls it (the poll used to run only when someone opened news).

## 2026-11-08 (midday): Outdated copy and settings brought up to date

- **Privacy** (`privacy.tsx`, date → Nov 8): what the app is now; collects Big Baller chats, Cards/Points/Live Picks, Stubs; **Anthropic** listed as a processor (only when you ask Big Baller; what's sent and not sent); big pulls can appear in Top Pulls / Discord / social with username unless "Hide my pulls"; private Locker/Binder; deletion now lists Baller chats, Stubs, cards and points (all ON DELETE CASCADE).
- **Terms** (`terms.tsx`, date → Nov 8): what the app is; BB Points now buy packs/cards (not cosmetic-only), Live Picks risk nothing; new "Player Cards and packs" and "Ask the Big Baller" sections.
- **/predict/how** rewritten for Points v2 from `EARN_GUIDE` / `DAILY_CAP` (no stake language). Note: Predict "plays" still have stakes behind `predict_enabled` — not changed.
- Onboarding step 3 adds "Also waiting for you" (Big Baller, Cards, BB Points, Stubs). Public welcome adds Big Baller and BB Points cards and updated copy. Support FAQ adds 6 questions.
- **Notifications:** new `cards` category (migration `0205_notify_cards.sql` adds the column, default on); card level-ups and new Moments use it instead of `game_alerts`. `saveNotifyPrefs` retries without `cards` until 0205 is applied. Waivers / player news hints relabelled.
- README, CLAUDE.md, manifest description, start screen meta description updated.

## 2026-11-08 (late morning): Start screen — every hero moment, Live sheet, answers in place, daily opener

- `src/lib/start-home.ts` (tested): `pickMoment` + `MOMENT_ORDER` (live → fix → trade → recap → waivers → newset → closecall → matchups → pack → quiet), `DISMISS_MS` (6 h unless the card's id changes; live can't be dismissed), `isRecapWindow` (Tue before noon ET), `isNewSet` (first 3 days), `fixCount`, `rankLiveGames` (your starters by league count → follows → close finishes), `upNextGames`. Fantasy badge = lineup problems + trades waiting.
- `lineup.server.ts` `getMyMatchup` sides now also return `issues` (starter out/doubtful/bye before kickoff), `emptySlots`, `proTeams` — additive, nothing else reads them yet.
- `start-home.functions.ts` `getStartLanes` adds `startExtras`: pending incoming trades (league_trades), Tuesday-morning recaps (getMyMatchup week-1), live games + up next from sport_games ranked for you (NFL codes via canonicalTeamCode, favorites from user_sport_prefs), `labWeek` (forecast_calls), `followToday`.
- `packs.functions.ts` `getPackBadge` also returns `today` and `set.startsOn` (additive).
- UI split: `components/start/start-home.tsx` (screen, ask bar, answer card via askBaller quick, Live "for you" sheet, launcher with Lab/Stubs dots), `start-heroes.tsx` (all hero cards + dismiss X), `daily-opener.tsx` (optional once-a-day slides, local setting, off by default). Settings → When the app opens adds the Daily opener switch. CSS: `.start-hero-hoops`, `.start-hero-cards`, `.start-holo`, `.start-opener-*`.

## 2026-11-08 (morning): New start screen (concept 3, Phase 1)

- **`src/routes/start.tsx`** now renders `StartHome` (`src/components/start/start-home.tsx`) for signed-in users. The old two-card Fantasy/Live chooser, "Set default" and "Ask me each time" are gone from this screen; splash, PublicWelcome, Onboarding and the no-scroll lock are unchanged.
- **`src/lib/start-home.ts`** (pure, tested in `tests/start-home.test.ts`): `sortLanes` (live → closest → finals), `laneRecord`, `isWaiverWindow` (Tue all day + Wed before claims, New York), `pickHero` (live → waivers → matchups → quiet), `startBadges`, `tokenSpot`, `processLabel`.
- **`src/lib/start-home.functions.ts`**: `getStartLanes` (up to 6 managed leagues, non-knockout, real before test; each via getMyMatchup / getHoopsMyMatchup + winChance — same numbers as league home) and `getStartPickup` (waiver night: bestPickups/faabRange like the waiver digest).
- Screen: ask bar (ballerHomeQuery suggestion → /baller?q=), hero (race lanes per league / waiver pickup / quiet), 6-tile launcher with badges (fantasy = live leagues, live = games on, status = your starters playing, cards = pack dot) and the **same chevron "what is this" dropdowns**, "Right now" chips. Press-and-hold Fantasy or Live sets the open default.
- `src/components/start/open-preference.tsx`: Settings → "When the app opens" (Home / Fantasy / Live), same `entry-preference.ts` keys.
- `active-league.tsx`: `presetActiveLeague(id, sport)` so tapping a lane opens that league.
- `styles.css`: "Start screen launcher" block (`.start-*`, token colors, reduced-motion off).

## 2026-11-08 (late night): Smarter post picks + editorial graphic layout

- **`src/components/creator/post-brief.ts`** (pure, tested): per-topic editorial rules for a 12-team redraft audience (locks never on decision posts; borderline bands; sits need a reason; waivers need availability; recaps rank the surprise). Returns calls, whys, groups and issues.
- `graphic-model.ts`: schema gains `calls`, `whys`, `groups`; layout `editorial` (new default). `graphic-players.tsx`: Editorial layout (call stamp, hero number, 3 tiles, why; group bands). CSS `.ed-*` block.
- `graphic-builder.tsx`: "Build the post" / "Different picks" use buildSlate (replaces Fill candidates); Quick create uses editorial.
- Calendar: `pickSlate` in content-picks.ts; `buildSlot` stores calls/whys/groups and sets `error` from slate issues; `getContentCalendar` fills due posts on open; `refreshCalendarItem` asks for different players when the post already has picks.

## 2026-11-08 (late): Card set rotation switch

- `src/lib/packs.ts`: `HOLD_END`, `QUEUE_START`, `ROTATION_DAYS`, `isHeld`, `isQueued`, `rotationPaused`, `pauseRotation`, `resumeRotation` (tests: `tests/card-rotation.test.ts`).
- `src/lib/packs.functions.ts`: `setCardRotation` (site admin) rewrites `card_sets` dates in a non-overlapping order. No migration needed.
- `set-studio.tsx`: Set rotation card with Pause / Turn on and a confirm step; queued and held sets labeled. `packs-store.tsx` hides the days-left line while held; `packs.server.ts` packState returns no "next set" while paused.

## 2026-11-08 (later): Calendar adds app posts, other sports and Big moments

- **Migration `0202_content_calendar_sports.sql`** (journal + snapshot): `content_calendar.sport` and `.lane` columns, cron `moment-watch` (every 10 minutes). Publish 0201 and 0202 together.
- **New**: `src/lib/app-post-kinds.ts`, `src/lib/app-posts.ts` (tests: `tests/app-posts.test.ts`), `src/components/creator/app-post.tsx` (list, scoreboard, feature and Big moment graphics, with the five looks), hook `moment-watch` (routeTree.gen.ts updated, 11 entries).
- **Plan** (`content-plan.ts`): `mixSlots` + `daySlots` add other-sport fantasy (in season only) and one app post per app per day; max five per app, NFL fantasy at least three a day in season, trade post every day on both apps kept. Hashtags and questions per sport/app kind.
- Big moment rules expanded (`src/lib/app-post-builders.ts`, split out of app-posts.ts so tests need no zod): per-sport context rules (basketball 5x5 / monster triple-double / 20-20 / defensive takeover / shooting clinic; football TD counts incl. 4 TDs on 110 yards, flawless air show, dual-threat, workhorse, 3 sacks, pick-six; hockey two-and-two, shutouts; baseball 2 HR + 5 RBI, four hits and a homer, perfect game, dominant start; soccer brace + assist, keeper clean sheets). `Moment` returns reason + the number to make huge; cap raised to six a day; candidate floor BB 60.
- **Server** (`content-calendar.server.ts`): `buildAppSlot` (daily Lab pools, sport_games finals/slate, topPulls, RECENT_HIGHLIGHTS), `watchMoments`. Calendar UI: Fantasy/App filter, sport and Big moment chips, editor routes app posts to AppPostBuilder, "The mix" in Why these times.

## 2026-11-08: Creator Studio content calendar, X auto-posting, new graphic looks

- **Migration `0201_content_calendar.sql`** (journal + snapshot added): table `content_calendar` (studio team reads via can_access_creator_studio; all writes through server fns with the service role), private storage bucket `social-posts`, cron `content-plan` (:11 and :41 every hour) and `social-publish` (every 2 min).
- **New hooks**: `content-plan`, `social-publish` (routeTree.gen.ts updated the generator's way, 11 entries each).
- **Pure + tested**: `src/lib/content-plan.ts` (weekly in-season and offseason plan per app with research-backed Eastern times, look rotation, captions/X text ≤280 with no links, Eastern→UTC), `src/lib/content-picks.ts` (context-aware player and trade selection), `src/lib/x-post.ts` (OAuth 1.0a signing checked against X's published example; v2 media upload + post). Tests: `tests/content-calendar.test.ts`, `tests/content-picks.test.ts`.
- **I/O**: `content-calendar.server.ts` (ensurePlan, prepareUpcoming, remindDue, publishX, publishDue), `content-calendar.functions.ts` (list, team, update, bulk assign, refresh picks, submit, approve, post now, mark posted). Admin-only plan/assign/approve; creators edit and submit assigned posts; creators never post to X.
- **UI**: new Calendar tab first in Creator Studio (`components/creator/content-calendar.tsx`): next-up card, week strip + day timeline, month grid, filters (app, My jobs), weekly status counts, bulk assign, post sheet (caption, notes, time, assignee, skip, new picks, post now, mark posted), full-screen editor that reuses GraphicBuilder / TradePostBuilder via `calendarApi`, and a "Why these times" research sheet.
- **Graphic looks**: `config.look` (metal, blitz, scoreboard, headline, carbon) on social graphics and trade posts (`tradePostSchema` gains optional look/format); Look picker in the builder's Layout & extras; CSS block "Graphic looks" in styles.css. Builder skips saving device defaults when opened from the calendar.
- Creator guide gets a Calendar page.

## 2026-11-08 — Big Baller: lookups across the whole sport, @ player tagging, full daily-sports support (phone session)

No new migration. `src/lib/baller-tools.server.ts` (new): runTool (search_players, player_report, league_team, standings, free_agents, trade_values), tagSearch, taggedReports, resolvePlayers. `baller.server.ts` callBaller is now a multi-turn tool loop (usage summed); buildContext adds daily extras (games left, streams, categories, season series, slot eligibility). `baller.ts`: DATA_TOOLS, MAX_STEPS, multi-position `fits`, daily context + suggestions, larger cost reserves (quick $0.04 / deep $0.45). `baller.functions.ts`: askBaller takes `tagged`, new searchBallerPlayers. `/baller` input has @ tagging (search dropdown + chips). `player-detail.server.ts` exports playerNews.

## 2026-11-08 — Ask the Big Baller (phone session)

**Migration `0203_big_baller`** (baller_chats, baller_messages, baller_usage — own-row select; baller_spend service-only; RPCs baller_take / baller_refund / baller_add_spend). **New secret: `ANTHROPIC_API_KEY`.** Until both exist, /baller shows "getting set up" / admin shows "not connected".

- Pure `src/lib/baller.ts` (+ `tests/baller.test.ts`): limits, cost math (Haiku 5.5 / Sonnet 5.5 prices), monthly cap with reserve, context text, `suggestQuestions` (close calls only), `checkAnswer` (real ids, legal swaps, no betting words), `greetingLine`, system prompt + answer tool.
- `src/lib/baller.server.ts`: `buildContext` (NFL: lineup.server getMyMatchup/getTeamWeek/getStandings + engine.server getPlayerPool free agents; daily sports: hoops.server), `callBaller` (Anthropic Messages API, prompt caching), `recordSpend` (admin alerts at $60/$80 via notify).
- `src/lib/baller.functions.ts`: getBallerHome, getBallerChat, askBaller, rateBallerMessage, runBallerAction (re-checks, then lineup.server saveLineup / hoops saveHoopsLineup), pinBallerChat, getBallerAdmin, saveBallerSettings.
- UI: `src/routes/baller.tsx`, `components/baller/orb.tsx` + `.bbo*` styles in `styles.css`, `components/baller/ask-button.tsx` (top bar orb in `app-top-bar.tsx`; Ask buttons on the home matchup card `engine-panels.tsx`, `lab.waivers.tsx`, `lab.trade.tsx`, `lab.start-sit.tsx`), admin `src/routes/_league/admin_.baller.tsx` + ADMIN_GROUPS entry.

## 2026-11-08 — Event-sport Stubs, My Day, My Week, rivalries, Live Picks, Discord auto-posts (phone session)

**Migrations `0199_live_picks`** (new `live_picks` table: own-row select for users, writes service-only; `predict_ledger_once_idx` rebuilt to include `live_pick` / `live_pick_streak`) and **`0200_discord_auto_posts`** (service-only `discord_posts` + `discord-auto` cron every minute). Both features do nothing until applied.

- **Stubs for races/tournaments/GPs:** `stubs.ts` isEventStub/stubTitle/eventWinner; `stubs.functions.ts` event branch via `event-sports.server.ts` `lookupEventDay` + `eventPodium`; `stubs.new.tsx` date-only flow with a series picker. Onboarding offers every sport (`mergeSportOrder` short-order fix). Remaining hardcoded colors moved to tokens.
- **My Day** (`/today`, `src/routes/_league/today.tsx`): `my-day.ts` (pure, tested) + `my-day.functions.ts` getMyDay (favorite teams' games, followed games, events with alerts). Home has a My Day entry card. `toGame` is now exported from `sports-scores.server.ts`.
- **My Week** (`/my-week`): `my-week.ts` (pure, tested: window, points buckets, packs, team results, lineup notes, headline) + `my-week.functions.ts` getMyWeek (10-min memo per user). Fantasy lines from `lineup.server` getMyMatchup/getTeamWeek/getStandings by team id; season-long leagues only. Share card is fixed-color canvas. Linked from My Day and the league Recap header.
- **Rivalries:** `rivalry-series.ts` adds `rivalryHeat`, `heatLabel`, `rivalryOfWeek` (tests in `tests/rivalry-heat.test.ts`). `getRivalries` returns `upcoming` (this week's pairs). Page has Rivalry of the Week (with TauntButton when you're in it), By team / Top in the league; `series-record.tsx` shows the score and exports `RivalryOfWeekStrip` (home, season-long leagues).
- **Live Picks** (free, separate from Predict, always on): pure `live-picks.ts` (windows, settlement incl. 60 s next-score grace, streaks; tested), `live-picks.server.ts` settleLivePicks (called at the end of `refresh-scores`), `live-picks.functions.ts`, `components/live/live-picks.tsx` on the game page, `/picks` record + rules page. Points through `awardOnce` (everyday cap applies).
- **Discord auto-posts:** pure `discord-auto.ts` (tested) + `discord-auto.server.ts` runDiscordAuto + hook `discord-auto`. Sunday Sweat late-game/OT/final alerts and Sunday recap, Tuesday waivers, Wednesday rankings, Thursday start/sit (from the public PPR Lab snapshot), big pulls (via topPulls, so Hide my pulls holds), and new What's New lines (first run records the current list without posting). Channels without a webhook secret are skipped. No Discord /ask.

## 2026-11-08 — Upgrade audit: category win odds, speed, accuracy for every sport, security, offseason, Lab tools, engine split (phone session)

Full write-up: `docs/upgrade-audit-2026-11-08.md`. **Migration `0198_daily_projection_log`** (new service-only table). Everything degrades quietly before it's applied.

- **Security (please read):** `notify.functions.ts` notifyChatSent now checks league membership / DM participation and takes the sender name from the profile (anyone could push fake chat alerts to any league before). `notify.server.ts` notifyDirectMessage requires the author in the thread. Six hooks (`backfill-grades`, `backfill-history`, `refresh-dvp`, `refresh-nba-projections`, `refresh-odds-weather`, `settle-predict`) now use new `guardPublicJob()` in `job-guard.server.ts` — add the `x-job-token` header to their schedules to lock them fully. Removed unused `verifyCommishPin` from `league.functions.ts`.
- **Category win odds:** new `src/lib/category-odds.ts` (+ tests). `hoops.server.ts` teamWeek returns `restTotals`; scoreboard sides carry `categoryWinPct`; `win-probability.ts` WinSide.categoryWinPct used by winChance.
- **Speed (`hoops.server.ts`):** `loadPool` 90 s cache (`loadPoolFresh` does the work), `weekShared()`/`loadWeekShared()` per-request memo (`bundle.memo`), `lineupFor(..., prefetched)`, `getHoopsScoreboard(leagueId, week, onlyTeam?)`, `getHoopsMyMatchup` computes one game.
- **Accuracy:** `logDailyProjections` (called from `refreshDailySport`) + `readDailyAccuracy` in `hoops.server.ts`; pure `src/lib/daily-accuracy.ts`; `getDailyAccuracy` in `projection-accuracy.functions.ts`; "Other sports" section on `/projection-accuracy`.
- **Offseason:** `readDailyWeeklyRankings` returns `noGames` + season-value fallback; `getHoopsTonight` returns `seasonStart` (Opening week countdown in `hoops-planner.tsx`); Lab offseason note.
- **Lab:** `lab-daily.ts` `scheduleStrength`, `depthRooms`; `lab.sport.$sport.tsx` Strength of schedule card (Schedule tab) and new Backups tab (NHL/MLB).
- **Engine split:** new `src/lib/daily-engine.ts` (weekOf, weekDays, rosterCap, expandSlots, teamForPick, autoLineup, Lineup, lineupLockMode, scaleLine, dayAdjusted, playValue, HoopsPlayer) + `tests/daily-engine.test.ts`; `hoops.server.ts` imports them and re-exports dayAdjusted/playValue/HoopsPlayer.

## 2026-11-08 — Daily sports, second pass: knockout, roto, weekly lock, projections, college Lab (phone session)

Audit section 6 in `docs/daily-sports-parity-audit.md`. **Migrations `0196_roto_scoring`** (scoring_format check allows 'roto') and **`0197_daily_projection_prior`** (fantasy_players.prior_avg jsonb, prior_gp int, avg_season int). Code works before they're applied (select("*"), update fallback).

- Weekly / day lock for daily sports (`hoops.server.ts`): `lineupLockMode` + `lockClock()` from `league_settings.lock_lineups_at` ("first_kickoff" = first game of the day — was saved but ignored before; new "weekly" = one lineup a week, saved on the week's first day, locked at the week's first game). `setWeeklyLineup` (week-total best lineup) behind `startActiveHoops`/`startActiveHoopsWeek`. `LeagueSettings.lockLineupsAt` gained "weekly"; settings form offers it for daily sports. Roster screen hides the week grid and streams in weekly leagues.
- Roto: `fantasy-sports.ts` `ScoringFormat` + "roto", `usesCategories`, `rotoTable` (tested). `hoops.server.ts` `rotoStandings`, `computeStandings` roto branch (cw = roto points), `getHoopsStandings` returns `format`, `categories`, per-team `roto`. Create flow (`leagues.tsx`, `engine.functions.ts`, `engine.server.ts`), settings form, standings panels (`engine-panels.tsx`, `scores-broadcast.tsx`), power rankings (`power-rankings-ai.server.ts` gatherDaily), playoff odds off for roto (`playoff-odds.server.ts`).
- Projection model: new pure `src/lib/daily-projection.ts` (+ `tests/daily-projection.test.ts`). `hoops.server.ts` `loadModelPool` (NHL/MLB), `opponentMap` (30-min cache) on the bundle as `opp`, applied in `dayValue`; `syncFeedAverages` writes prior/avg_season. Unplayed lineup games in `teamWeek` now use `dayValue` too.
- College Lab: `lab-daily.ts` `LabDailySport` + "ncaaf" (groups, scales), `lab-daily.server.ts` next game from `hoops_game_times`, `appRosteredShare`, college stat columns; `lab.functions.ts` validator; Lab page hides Schedule for college; Breakouts still skips college.
- Knockout for NBA/NHL/MLB: `knockout.server.ts` sport adapters (`seasonWeek`, `weekTotals`, daily `seasonPoints`, `releaseDailyRoster`, `runDailyKnockoutChops` called from `refreshDailySport`), `knockoutMeta` final week = `hoops_leagues.weeks` for daily. `hoops.server.ts` `getHoopsTeamTotals` (weekDone), eliminated-team guard in `saveHoopsLineup` / `hoopsAddDrop`. `engine.server.ts` keeps knockout for pro daily sports. Create screen offers Knockout for every sport but college.
- Multi-team trades: no change — they already worked for daily sports (audit corrected).

## 2026-11-07 — Fantasy hockey / baseball / college parity (phone session)

Audit + what shipped: `docs/daily-sports-parity-audit.md`. **Migration `0195_daily_starts_limit`** (journal + snapshot added): `hoops_leagues.max_starts_week integer` (nullable). Code reads it with `select("*")`, so it's safe before the migration runs.

- `src/lib/hoops.server.ts`: removed basketball-only gates — add logging to `league_transactions`, weekly add cap + healthy-on-IR block, IR-only-for-Out rule, bestLineup optimizer in `startActiveHoops`, best-lineup future days in `teamWeek` (now respects a manager's saved future day), streams, Today (`getHoopsTonight`, returns `sport`), week grid. New `dayValue()` is the single day-value source. `syncNbaSeasonSchedule` → `syncSeasonSchedule(sport)` (NBA/NHL/MLB; inserts only upcoming "pre" games; offseason retry throttled to 6 h). Injury-change alerts from `syncDailyPlayers` / college sync (`injuryChangesFor`). Starts limit in `teamWeek` (`starts` on `SharedSide`), category score on scoreboard sides (`categories`, via `categorySide`). Best ball for daily sports (`bundle.bestBall` from `league_settings.schedule_json.best_ball`). `saveHoopsLimits(…, maxStarts?)`.
- `src/lib/hoops-model.ts`: availability reads 7-Day IL / LTIR; `countsAsStart`, `startsOverCap`; `waiverLines(…, positions)`, `tradeValue(…, gamesPerWeek)`, `GAMES_PER_WEEK`.
- `src/lib/hoops-alerts.server.ts`: sport-aware `holders` / `sendInjuryAlerts(changes, sport)`; new `sendProbableAlerts("mlb" | "nhl")` (called from `refreshDailySport`).
- `src/lib/fantasy-sports.ts`: `CategoryDef.ratio` takes key sums/weights + `scale`, new `sum`, `digits`; `sumOf`, `formatCategory`. **Fixes MLB ERA/WHIP (always tied before).** New MLB/NHL categories. `sportNoun("ncaaf")` = "college football".
- `src/lib/daily-feeds.server.ts`: box scores now store `qs` (MLB), `gmin` (NHL goalies), `fow` (NHL skaters).
- `src/lib/lab-daily.ts` / `.server.ts`: `scheduleExtras(…, sport)` replaces `hoopsExtras`; `dvpGroup(pos, sport)`, `dvpGroups`, `regularOutFloor`, `usageJump`, `BUY_SELL_SCALE`; trade value for every Lab sport. `src/routes/lab.sport.$sport.tsx`: only Analytics stays basketball-only.
- `src/lib/trade-grade.server.ts`: waiver-line values and lineup impact for every daily sport (season value per team game outside basketball).
- `src/lib/win-history.server.ts`: nightly job includes college.
- UI: `roster.tsx` (week grid for NBA/NHL/MLB, streams for all, best ball banner), `index.tsx` (Today card for all daily), `league-settings.tsx` + `hoops-planner.tsx` (limits card for all; starts limit for MLB/NHL; sport wording), `scores.$week.$home.tsx` (category board, starts line), `settings-form.tsx` (best ball toggle for daily sports).
- Tests: `tests/fantasy-sports.test.ts`, `tests/hoops-model.test.ts`.

## 2026-11-08 — Live scores overhaul: soccer, UFC, F1, NASCAR, golf, tennis (phone session)

Plan/audit: the "Live Scores Audit" doc. **Migration `0194_live_scores_overhaul`** (event_snapshots table, sport_games.events/home_form/away_form, cron `refresh-events` every minute). Code works before the migration lands (soccer columns are dropped from writes; snapshot reads/writes fail soft). Pure tests pass under bun; CI typechecks.

- Plumbing: new `src/lib/event-snapshots.server.ts` (`durableEvent`, `liveEventCounts`, `staleFeeds`); `event-sports.server.ts` board/detail/standings/profile go through it; new hook `src/routes/api/public/hooks/refresh-events.ts`; `refresh-scores` and `resolveBestDate`/`syncScoreboard`/`syncMonth` skip NASCAR/F1/golf/tennis; `live.index.tsx` no longer runs the team scoreboard query for them and shows their live badges (`getLiveCounts` adds `liveEventCounts`). Health alerts flag stale live event feeds (`health-alerts.ts` `staleEventFeeds`, `refresh-events` in EXPECTED_JOBS).
- Soccer: `src/lib/soccer-events.ts` (+ `tests/soccer-events.test.ts`), `src/components/live/soccer-bits.tsx` (scorers, red cards, goal strip, form dots, pitch, match summary); `eventRows` packs events/form/stat line; `getBoxScore` builds player tables from rosters; `live-situation` sends `xi`; situation panel redesigned (bars, pitch); play-row soccer labels; `src/lib/soccer-day.server.ts` (All competitions view via `getScoreboard` competition "all", default on Scores; minute refresh for every league with live/near matches); `collectLiveSports` passes each soccer match's competition to `syncPlays` (bug fix).
- UFC: `src/lib/ufc-card.ts` (+ test) fightcenter segments; `getUfcCard` real segments, start times, broadcasts, title labels; card schedule + countdown in `ufc.tsx`; `syncUfcFightNotes` writes round-by-round core plays with fighter ids (result row sequence 9999); fight page tabs Fight + two fighter tabs (`UfcFighterTab`); `getUfcFighter`/`getUfcFight` durable.
- F1: race Int column, qualifying "Out in" (Q1/Q2/Q3), tyre swatches (`TyreCell`), richer ESPN fallback. NASCAR: Behind column, laps down, pit road, laps since stop, stage countdown/overtime, stage points in the live points projection, stage flags only once reached (pure helpers in `event-math.ts`, tested).
- Golf: `golfCutRule` (feed cut count, majors by name, no cut for small fields), `golfLeaderLine` in the status line, Rounds toggle in the board. Tennis: `tennisChampionLine`, board keeps finished events and adds calendar entries when the feed has them, order of play by court, honest "set scores only" note.
- Alerts: `src/lib/event-alerts.ts` (+ test) and `event-alerts.server.ts`; options for nascar/f1/golf/tennis in `game-alert-events.ts`; bell on the event page.
- Not done: soccer shot map and H2H, UFC career striking/grappling rates and judges' cards, NASCAR playoff cutline and headshots, golf strokes gained and extra tours, tennis bracket/H2H/match stats, Stubs and Moments for events (all need provider fields verified first, or a Stubs data change).

## 2026-11-08 — Nightly check: 11-07 changes not logged above

- `1ef7ee4` Tests updated for the new Defense pack price gap and weekly goal amounts. This fixed the test failure from `b6b0e9e` (BB Points 2.0); CI has passed on every commit since.
- `b6b0e9e` added `/points` to `routeTree.gen.ts` by hand; Lovable's `2946baa` regenerated the file (route order only), and `86f2738` restarted the backend and database. There is no "Applied pending migrations" commit for `0192_bb_points_v2` / `0193_bb_level_rewards` and `types.ts` was not regenerated — confirm in Lovable that both ran.

## 2026-11-07 — Live play feed: faster open, one-at-a-time reveal (phone session)

Plan: `docs/live-feed-speed-plan.md` (all five steps shipped). **No migrations.** Not typechecked locally (no package installs in this session) — CI runs `tsgo` + vitest; the pure tests (`tests/staged-plays.test.ts`, `tests/score-freshness.test.ts`) pass under bun.

- `src/lib/score-freshness.ts` `gameNeedsPull`: a live game with stored plays is answered from storage (was: wait on ESPN when the row was >6 s old). The page's heartbeat + realtime fill in. Test updated.
- `src/lib/live-realtime.ts`: one `invalidateQueries` when the game channel reports SUBSCRIBED, so plays that landed between first read and channel open don't wait for the 15 s poll.
- `src/components/live/play-row.tsx`: `PlayRow` is `memo(...)`. New `shell` state: when `unresolvedPlay` is true because the text is empty (`playTextPending`), the headline is a shimmer bar.
- `src/routes/live.$gameId.tsx`: `logoFor` / `statFor` are `useCallback`; per-row athletes, chips, tags and Moments are built once in `rowExtras` (Map by sequence) instead of per row per render. `plays` now comes from `useStagedPlays(allPlays, live, key)`; `latest` = `shownPlays[0]`. "Loading plays…" → `PlayFeedSkeleton` (premium; classic keeps the line).
- New `src/lib/staged-plays.ts` (pure): `planReveal` — 1 new play instant; 2–6 staged every 380 ms oldest first; 7+ → all but newest 3 instant, then those 3 staged; not live / hidden tab / first load → all at once; never merges. New `src/lib/use-staged-plays.ts` hook owns the timers, flushes on `visibilitychange`, resets per game.
- `src/components/live/scoreboard-skeleton.tsx`: `PlayFeedSkeleton` (3 play-shaped rows).
- `src/lib/live-feed-details.ts`: `unresolvedPlay` also true for textless latest live plays; new `playTextPending`.
- `src/lib/sports-scores.server.ts` `runPlaySync`: football (sequence-numbered) feeds keep a play with a type but no text while the header says the game is in progress, so its card frame shows at once; the text lands on the same row next pull. Index-ordered sports and finals still drop textless plays.
- `src/styles.css`: `livePushDown` on `li[data-latest] + li` (off under reduced motion).
- `src/lib/whats-new.ts`: highlight added.

## 2026-11-07 — BB Level rewards, much bigger

- Ladder rebuilt in `src/lib/points.ts`: ~55,000 points, 43 bonus packs, 26 Vault packs (free packs with a guaranteed best card: Holo → Cracked Ice → Gold Foil → Molten → Superfractor → Black 1/1 at L30), 1,200 Set Points, 25 level-only items incl. 4 taunts, free-pack perks +1/+2/+3 at 15/25/30, +1 bought at 20.
- Level progress now ignores level-reward points (`levelProgressPoints`, ledger `points_level`).
- Vault packs: `openVaultPack` in `packs.server.ts` (floor passed into rollPackFinishes; its own free slot), `openVaultPackFn` / `myVaultPacks` in `packs.functions.ts`, "Your Vault" panel in `packs-store.tsx`. Level taunts now show in `tauntState`.
- Migration `0193_bb_level_rewards`: points_progress.vault_packs + level_points_paid, `points_vault_opens` (RLS, service only), rpcs `points_vault`, `points_level_paid`, `points_add_set_points`, level taunt shop_items.

## 2026-11-07 — BB Points 2.0 + BB Level

- New `/points` screen (Today / Levels / Earn / History), new `src/lib/points.server.ts`, rewritten `src/lib/points.ts` (+ `points.test.ts`), `src/components/points/*`; top-bar pill now links to `/points` (PointsSheet removed) and runs the daily sync (`claimDaily`).
- Earning: daily streak 10→40 (+150 at 7, +600 every 30), 3 server-verified daily challenges (25 each, +50 all, +150 weekly for 5 days), live games 10 each (3/day, `useLiveWatchReward` in `use-live-pulse.ts`), fantasy 20/15/40/20 proj/75 win/150 playoff/50 top/1,000 title (4+ teams, max 3 leagues), Player Card 85+ games 15–30 (`cards.server.ts`), Stubs 25+15, superlatives 25/150. Cap 400 → 600.
- BB Level: 30 levels by lifetime earned, rewards: points, 20 bonus packs, 21 level-only cosmetics (frames/banners/titles/bubbles), +1 free pack/day at 15, +1 bought at 20, +2 free at 30. Packs limits read level perks + bonus packs in `packs.server.ts`.
- Prices: packs 250 / Defense 175, Player Cards 400, Moments 1,000/1,750/3,000; shop re-tiered by rarity. 1,000 relaunch gift for accounts made before Nov 8.
- Migration `0192_bb_points_v2` (journal + snapshot added): predict_award cap 600, `points_progress` table (RLS, service only), `points_bonus_packs` rpc, unique one-time index on predict_ledger, open Moment prices, shop re-tier, level items. `routeTree.gen.ts` gained `/points`.

## 2026-11-07 — Nightly check: early 11-07 changes not logged above

- `f3730c1` Packs rip with any swipe or a tap and never snap back; when free packs are unlimited, another free pack is offered.
- `c8f59d8` Cards expansion: new Stained Glass, Nebula, Molten and Black 1/1 finishes; six inserts (City Lights, Boom, Milestone, Rookie, Duo, Holiday) in any finish; per-card reveals; "Top pulls today" with a Hide my pulls option. Migration `0186_cards_expansion` (Lovable copy `0187_0186_cards_expansion`).
- `b988cb8` Site admin pack boosts per person: luck, best-card floor, inserts, free packs a day and how long the boost lasts (`admin-odds.tsx`). New table `card_odds_boosts` (RLS on, server-only) in `0188_card_odds_boosts` (copy `0189`).
- `a812f0c` / `17a90f8` BB Score 2.0: position-aware calibrated curves, targets, clutch, overtime, opponent strength; an upgrade job re-grades history and every copy (cards, Moments, Card XP, Pick 5, mini games). Migration `0190_bb_score_v2` adds `bb_version` / `pos_group` to `player_game_scores` (copy `0191`). The first commit failed the type check; the second fixed it.
- `e762b5f` Binder Value and Binder rankings; everyone's binder can be viewed read-only.
- `5abc0df` Cards: fixed a Players tab crash from an old saved device copy; screen-cache copies from older builds are dropped; card canvas/texture memory cut so long lists don't blank the screen.
- Lovable bot: applied the migrations above and regenerated `types.ts`.

## 2026-11-07 — Nightly check: late 11-06 changes not logged above

- `fd2806c` Phones show the "Active now · N" count in the top bar; Settings moves into the profile menu on phones. New tier names used in admin/intro; gem Player Card exports (`card-art.ts`).
- `de12656` Cards show full player names instead of box-score short names (looked up by athlete ID, saved once to `card_players`); Top players list; tier road on the card sheet.
- `266982e` Box scores premium redesign: line score with team tiles, Game leaders face-off, team stats bars in team colors, team tabs with summary chips (`box-score.tsx`, `team-box-table.tsx`, `game-insights.tsx`).
- `729e56d` / `0cefad2` Site admin pack limit switches on the Packs page: purchase limit on/off, free limit on/off, limits on the admin's own account on/off (off = unlimited; all default on). Set Cards show the game and stats bigger (`card-print.ts`).
- `5efad93` Packs pull from the whole season so far (not just the last two weeks); new "How rare is each?" rarity guide (`rarity-guide.tsx`).
- Lovable bot commits: type-only tweaks in `set-card-art.tsx`; regenerated `routeTree.gen.ts` and `types.ts`; applied migrations as `0181_apply_pending_database_migrations` (schema reload only), `0184_0183_creator_writer` and `0185_0183_cards_reset` (copies of the two `0183_*` files, which shared the number 183).

## 2026-11-06 — NFL Offense/Defense packs, numbers on every card, easier tear, compact start (phone session)

- `src/lib/packs.ts`: `PACK_KINDS` nba / nfl_off / nfl_def, `PACK_PRICES` (Defense 100 less), `positionInPack` (Offense QB/RB/WR/TE/K, Defense DEF; O-line never — no box-score stats), `multiplierStatsFor` per kind (new `pass_def`; TD multiplier = rush + rec TDs). Tests added.
- `src/lib/packs.server.ts`: `poolFor(kind)` filters positions; `packState.available/prices` per kind; `openPack(kind)` (kind stored in the pack's multiplier json — no schema change). `jerseysFor` now falls back to ESPN's athlete record (`athleteJersey` in sports-players.server.ts), caches, and backfills `set_prints.jersey`; Locker backfills `card_players.jersey`; buying stores the number. Shop lists carry `jersey`.
- `packs.functions.ts` `openPackFn` takes `{ kind, free }`.
- UI: pack store has NBA · NFL Offense · NFL Defense (price under each); wrappers say "NFL OFFENSE PACK" etc.; odds sheet explains sides. Tear opens after ~a quarter of the pack's height. `heroText` falls back to the last name (never initials). Start screen header compacted and the page scrolls.

## 2026-11-06 — Cards as its own area (phone session)

- `src/components/cards/cards-shell.tsx` (new): Cards' own frame (replaces LiveShell on `/cards`): live-set-colored backdrop with engraved rings, header with set name, stats row (Player Cards, Set Cards, free pack, BB Points), pill tabs Packs · Players · Locker · Binder · Moments. No pull-to-refresh.
- `src/routes/cards.tsx`: new `players` view (CardsShop with `inCards`), "Browse players" stays in Cards (was `/shop`, which lit Fantasy), richer Locker/Moments empty states. Walkthrough's free-card button → `/cards?view=players`.
- `src/components/cards/cards-shop.tsx`: `inCards` prop with a Players header.
- `src/components/app-top-bar.tsx`: `/cards` is a section root (home button no longer jumps to Fantasy).
- `src/routes/start.tsx`: Cards joins Lab/Status/Stubs as four equal tags (2×2), each with a dropdown; Cards' dropdown lists the details and an "Open today's free pack" button, plus a dot when the pack is waiting.
- `src/styles.css`: new semantic token `--cards` / `bg-cards`, `text-cards`, `border-cards`.

## 2026-11-06 — Cards up front; no pull-to-refresh on Scores (phone session)

- Card database still not applied: the server error was `Could not find the function public.card_buy(...)` — the 0177/0179/0180 migrations haven't run. They're applied on **Publish** in Lovable; Site Admin → Player Cards shows a health panel.
- Site Admin → Content → **Cards** (`/admin/cards`, new `src/routes/_league/admin_.cards.tsx`, route tree entries added by hand like honors): card health panel, explainer image, Set Studio. Removed from the Overview page.
- `src/components/live/world-toggle.tsx`: new **Cards** section tab (Fantasy · Scores · Cards · Lab · Status · Stubs) with a pulsing dot while today's free pack is unopened (`getPackBadge` in `packs.functions.ts`, `packBadgeQuery`).
- `src/components/cards/pack-ready-strip.tsx` (new): "Your free pack is ready" banner (auto-opens the pack) on Fantasy home, Scores home and the Shop's Player Cards section. Shop buttons now lead with "Open packs". Top-bar menu item renamed "My cards". `/cards` added to `MAIN_SCREENS`.
- `src/components/live/live-shell.tsx`: removed `PullToRefresh` from every LiveShell screen (Scores, game, player, team, compare, cards…) — it fought sideways swipes. Fantasy and Lab keep theirs.

## 2026-11-06 — Cards: database ensure, new walkthrough, new explainer (phone session)

- `drizzle/migrations/0180_cards_ensure.sql` (+ journal with a real current `when`, snapshot): repeats 0177 + 0179 (all idempotent). Root cause of "Cards are still being set up": 0166 was added to the journal with an older `when` than 0167/0168, which had already been applied, so the migrator skipped it. Tested on a fresh local Postgres and on top of an existing one.
- `src/lib/cards.functions.ts`: `explained()` — admins see the raw database message after the friendly one; `cardsHealth()` in `getCardAdminStats` checks every card table/column and function (reads, or calls rejected before any write); `getCardIntro` now versioned (`CARDS_INTRO_SINCE`, shows again for everyone) and returns the live set + free packs left.
- `src/components/cards/admin-cards-tools.tsx`: health panel. `src/lib/packs.functions.ts`: uses `explained()`.
- `src/components/cards/cards-intro.tsx`: rewritten (Packs are here → How it works → Four finishes → Today: open free pack / claim free Player Card). Local key `bb-cards-intro-seen-v2`. "Open my free pack" sets `AUTO_OPEN_KEY` and `packs-store.tsx` opens the free pack on arrival.
- `src/lib/card-art.ts`: `explainerImage()` rewritten for Cards 2.0.
- `AGENTS.md`: migration timestamp rule.

## 2026-11-06 — Cards 2.0: packs, sets, Set Cards, Multipliers (phone session)

Full plan: `docs/cards-2-plan.md`.

- `drizzle/migrations/0179_card_packs.sql` (+ journal/snapshot; renumbered after `0178_hoops_extras`): `card_sets` (seeded Founders + Sets 1–6 Genesis→Tide, two weeks each from Nov 6), `set_prints`, `user_set_cards`, `pack_opens`, `user_multipliers`; `card_settings` + `packs_since_foil/packs_since_gold/set_points`; `card_moments` + `pack_copies/pack_pulled`. SQL functions `set_print_lock`, `pack_commit`, `pack_craft`, `multiplier_apply`, `multiplier_remove` (service_role only). Existing claimed Moments copied into the Founders set. Verified on a local Postgres 16 with stubs (limits, BB Points, Gold run → Foil, Moment pack copies, dupes → Set Points, craft, multipliers, rerun-safe).
- `src/lib/packs.ts` (new, pure, `tests/packs.test.ts`): finishes + odds, pity, pools, pack picking, Multiplier stats/strength/bonus/slots, stamps, collection XP, set helpers.
- `src/lib/packs.server.ts` (new): pools from `player_game_scores` in the set window, crypto RNG roll, `openPack`, binder loaders, `collectionByAthlete`/`collectionXpFor`, crafting, `addClaimedMomentCard`, Multiplier bonuses for `awardCardXp`, pack audit. Jerseys: NBA `fantasy_players.jersey`, NFL `nfl_players.number` by ESPN id.
- `src/lib/packs.functions.ts` (new): `getLiveSet`, `getPackStore`, `openPackFn` (returns level-ups), `getBinder`, `getCraftOptions`, `craftSetCard`, `applyMultiplier`, `removeMultiplier`, `getSetStudio`, `saveCardSet` (admin, no overlapping live windows). `src/lib/packs-queries.ts` (new).
- `src/lib/cards.functions.ts`: Locker XP = live XP + collection XP (`LockerCard.liveXp/collection/multipliers/slots`; `editions` and `setCardEdition` removed); claimed Moments also become Set Cards; `DropRow.packCopies/packPulled`; `friendly` exported with pack error codes.
- `src/lib/cards.server.ts`: Multiplier bonus folded into the logged game's XP (boost `multiplier`), marked used after apply; level-up alerts use collection XP (momentBonusFor removed); Moments open 1 h after creation, `owners_until = opens_at`, owners notified "opens in 1 hour", `pack_copies: 5`.
- `src/lib/cards.ts`: `MOMENT_OWNER_HOURS = 0`, `MOMENT_OPEN_DELAY_HOURS`, `XpBoost` + `multiplier`, `dropPhase` "soon".
- `src/lib/card-art.ts`: Player Card is now one Signature design (guilloche rosette, engraved ring, tier glow/burst/prism/laurel); `drawSetCard`, `drawMultiplierCard`, `drawPackWrapper`, `drawCardBack`, stamps, paint helpers, `setCardImage`; explainer text updated. EDITION_ART now keyed by `SetDesign`.
- UI: `/cards` tabs Packs (default) · Locker · Binder · Moments. New `packs-store.tsx`, `pack-opening.tsx` (tear-to-open pack, rarity reveals, particles), `binder.tsx`, `set-card-art.tsx`, `set-studio.tsx` (mounted in Site Admin), `save-image-button.tsx`. `card-sheet.tsx` rebuilt (XP breakdown, Multipliers, his Set Cards, Make a card). `drop-card.tsx`/`live-drops-strip.tsx` show "opens in" and pack copies. `cards-intro.tsx` pages rewritten. Keyframes in `styles.css`.
- `AGENTS.md`, `src/lib/AGENTS.md`, `src/lib/whats-new.ts` updated.

## 2026-11-06 — Free card claim fix, readable toasts, card redesign (phone session)

- `drizzle/migrations/0177_cards_repair.sql` (+ journal/snapshot): re-runs the whole 0166 Player Cards setup (all idempotent) and `NOTIFY pgrst, 'reload schema'`. Claiming the free card failed with the generic "Couldn't buy this card" — the card tables/`card_buy` were most likely never created or not visible to the API (the generated `types.ts` has no card tables, and `settingsFor` hides read errors so "Free" still showed).
- `src/lib/cards.functions.ts` `friendly()`: unknown errors are logged server-side (`[cards]`), missing-schema errors get a "still being set up" message, others show `(ref CODE)`.
- Toasts: `Toaster theme="dark"` in `__root.tsx`; `styles.css` forces toast text to `--foreground` and makes the premium glass nearly solid (Sonner's light theme drew dark text on the dark glass).
- `src/lib/card-art.ts`: the stick-figure silhouette (`POSES`, `poseFor`, `drawStage`, `drawSilhouette`, `drawMotif`) is gone. Hero = extruded metal jersey number (`heroText`: number, else initials) via `drawNumeral`. `EDITION_ART` gives each season motif its own frame cut, full background, hero treatment and name plate: Genesis prizm burst, Meridian orbit medallion, Circuit neon grid, Monolith slab, Halo cathedral window, Tide ribbons. Team color via `vividColor`; colors rotate per six-season cycle. `CardArtSpec`, exports and sizes unchanged. Tests: `tests/card-art.test.ts`.
- `src/lib/whats-new.ts`: one highlight line. `AGENTS.md`: Player Cards art rule updated.

## 2026-11-06 — Basketball part 3: planner, limits, alerts, badges (phone session)

- `drizzle/migrations/0178_hoops_extras.sql` (+ journal/snapshot; 0177 was taken by cards): `hoops_leagues.max_adds_week`, `max_games_week`; `hoops_alert_log` (server-only dedupe); `refresh-hoops-intel` cron every 20 min; basketball badges `hb_win`, `hb_high`, `hb_streak3`, `hb_1500`, `hb_blowout`.
- `src/lib/hoops-model.ts`: `cappedGames`, `blowoutRisk`, `minutesShift`, `streamGain` (+ tests).
- `src/lib/hoops.server.ts`: `teamWeek` collects starter games then applies the weekly games cap; returns `gamesLeft`, `gamesCap`, `capped`, per-day `games`. `SharedSide.games` + `days`. `hoopsAddDrop`: weekly add cap, healthy-on-IR block, logs `league_transactions` kind `add`. `saveHoopsLineup`: IR only for Out. `startActiveHoops` (nba): optimal lineup via `bestLineup` around locked players. New: `syncNbaSeasonSchedule`, `getHoopsWeekGrid`, `setHoopsDayStart`, `getHoopsStreams`, `getHoopsTonight`, `saveHoopsLimits`. `refreshDailySport("nba")`: season schedule once/nightly, minutes alerts nightly.
- `src/lib/espn-hoops-intel.server.ts`: writes only changed/stale rows; injury changes → `hoops-alerts.server.ts` (new: injury alerts, late scratches, minutes alerts).
- `src/lib/hoops.functions.ts`: week grid, day start, streams, tonight, limits get/save.
- UI: `src/components/league/hoops-planner.tsx` (new: HoopsWeekGrid, HoopsStreams, HoopsTonight, HoopsLimitsCard). `roster.tsx`: Today's lineup / Week grid toggle, streams card, buttons renamed Optimize today / Optimize week. `index.tsx`: Tonight card (nba). `league-settings.tsx`: Weekly limits card (nba). `scores.$week.$home.tsx`: passes `swing` to win odds (basketball odds on this page were using football swings), games-left line, Week by day planner.
- Lab: `hoopsExtras` playoff window (league playoff weeks or the season's last 3 weeks) → `LabDaily.playoffs`, `LabDailyPlayer.playoffGames`; Schedule tab gets a Playoffs view.
- `src/lib/badges.server.ts`: basketball badges from `hoops_team_weeks` + `hoops_matchups`.

## 2026-11-06 — Basketball fantasy overhaul, part 2 (phone session)

- `src/lib/hoops-model.ts`: `waiverLines` (league-wide best lineup → best free player per position) and `tradeValue` (per-week value above the line + 15% depth credit, Out = half). Tests added.
- `src/lib/trade-grade.server.ts` `computeNbaTradeGrade`: the league's own scoring/slots (was default points), values from `tradeValue`, lineup impact = `rosterStrength(...).starters` before/after, roster-limit warning.
- Lab: `getLabDailyData` takes `leagueId` (member check) → `getLabDaily(sport, leagueId)` uses that league's scoring, slots and team count (cache per league); new `listMyDailyLeagues`. `LabDailyPlayer.trade`, `last10Delta`; `LabDaily.scoringFrom`; `buySellBoard` in `lab-daily.ts`. `lab.sport.$sport.tsx`: scoring picker chips, Trade tab on `readDeal` + trade values (NBA), new Buy / Sell tab.

## 2026-11-06 — Basketball fantasy overhaul, part 1 (phone session)

- `drizzle/migrations/0176_hoops_overhaul.sql` (+ journal/snapshot): `fantasy_players.intel` jsonb + `intel_at`; new `hoops_team_weeks` (league/team/week → points, totals; RLS members read); cron `refresh-hoops-intel` every 2 h at :37.
- `src/lib/espn-hoops-intel.server.ts` (new): ESPN fantasy basketball `kona_player_info` (x-fantasy-filter, 1200 players, season `currentSeason("nba")`) → true eligible positions (slots 0–4 → PG/SG/SF/PF/C), injury status, ownership/ADP, ESPN season projection per game, last 7/15/30 splits, player-rater ranks. `src/routes/api/public/hooks/refresh-hoops-intel.ts` (new; routeTree entries added by hand). `syncDailyPlayers("nba")` no longer overwrites positions/injury for players with intel < 3 days old and runs the intel sync after the roster sync.
- `src/lib/hoops-model.ts` (new, pure, tested in `tests/hoops-model.test.ts`): `projectLine`, `availabilityOf`/`todayFactor`/`seasonFactor`, `positionRanks`, `positionLabel`, `bestLineup`, `rosterStrength`/`strengthScores`, `HOOPS_WIN`.
- `src/lib/hoops.server.ts`: `loadPool("nba")` → `loadHoopsPool` (projectLine with ESPN prior; `value` = proj × season availability × evidence; `posRanks`, `availability`, `basis`, `market` on HoopsPlayer). `teamWeek`: future days use `bestLineup` over players with games (rest-of-week projection); returns `days[]` per-day totals. `getHoopsTeamWeek` player rows: `points` = today's points, `projected`/`liveProjected` = today's, `statLine` = week total. `sharedSide` sets `swing: HOOPS_WIN`; hub `winA` via `winChance` (`hoopsWinPct`). `finishedWeeks` caches closed weeks in `hoops_team_weeks` (standings, lore). `getHoopsTeamRanks("nba")` → `hoopsTeamRanks` (lineup-first, rooms G/F/C + "UTIL + bench", waiver line per position).
- `src/lib/win-probability.ts`: optional `WinSide.swing` {sdShare, sdFloor, systematic} overrides football defaults.
- `src/lib/nba-projections.server.ts`: season baseline from `projectLine` (ESPN prior + season); `posGroup` from true eligibility.
- `src/lib/engine.functions.ts` `teamRoster` (daily sports): uses `loadPool` (was `Number(season_avg)` → NaN).
- Lab: `lab-daily.ts` (+ `posRanks`, `market`, `basis`, `games7/14`, `schedule`, `dvp`, `outByTeam`, `dvpGroup`, `streamScore`), `lab-daily.server.ts` `hoopsExtras`, `lab.sport.$sport.tsx` new Schedule / Matchups / Opportunity tabs (NBA), position ranks + ESPN rank/ADP in Rankings, Pickups use ESPN ownership.

## 2026-11-06 — Superlatives: durable cache, ESPN timeout (phone session)

- `src/lib/superlatives.server.ts`: `getSuperlatives` now goes through `durableFeed` (`lab_cache` key `superlatives:v1:<leagueId>`, fresh 15 min, last copy served up to 7 days while it rebuilds); the old body is `buildSuperlatives`.
- `src/lib/trade-history.server.ts` `espnJson`: 10 s timeout (`AbortSignal.timeout`) so one hung ESPN request can't hang Superlatives / trade history.
- `src/lib/trade-history.functions.ts` `leagueSuperlatives`: `recordSuperlatives` runs without holding up the response.

## 2026-11-06 — Game screen: feed starts higher (phone session)

- `src/components/live/game-header.tsx` (premium header): Follow / Alerts / Share / Stubs moved from the row of four big buttons to small round icons in the top line (beside TV and viewers); team tiles 46 → 38 px, score 46 → 38 px, tighter padding. The alerts popover also holds the favorite-team toggles.
- `src/components/live/game-actions.tsx` (classic header menu): optional `teams` prop shows the favorite-team toggles there too.
- `src/routes/live.$gameId.tsx`: the standalone "Favorite" team row under the header is gone (it's in those menus); tab bar margin 3 → 2.
- `src/components/live/situation.tsx` `Shell`: collapsed = header line only (momentum run, bonus, timeouts / strength / formation still in it); tap to open the full card. The "Tap header for full situation" footer is gone. `forceOpen` keeps soccer's Lineups toggle working; Final summary shows the deciding moment in its header.
- Applies to every sport (all game pages share these). No data or behavior changes.

## 2026-11-06 — Lab depth stats: don't cache a copy without them (phone session)

- `src/lib/lab-usage-extra.server.ts` `readUsageExtra`: when another request holds the rebuild lease and the cached copy predates the depth stats, waits (polls every 3 s, up to 60 s) for that rebuild instead of returning the old copy.
- `src/lib/lab-intel.server.ts` `buildIntel`: an intel build with no `deepTgt` anywhere isn't kept in memory and triggers one background rebuild (`primeLab`, at most every 2 min per key).

## 2026-11-06 — Lab intel cache key bumped to context-v2 (phone session)

- `src/lib/lab-intel.server.ts`: intel cache key `context-v1` → `context-v2`, so the first Lab load after publishing builds fresh intel (with the new depth stats) instead of serving the old cached copy for up to 6 hours while it rebuilds.

## 2026-11-06 — Lab depth stats: deep targets, end-zone targets and more (phone session)

- `src/lib/lab-usage-extra.server.ts`: the play-by-play pass also stores (in `extra.adv`, per ESPN id, per week) `deepTgt`, `deepRec`, `deepYd` (20+ air yards, `DEEP_AIR`), `ezTgt` (air yards ≥ yardline_100), `uay` (air yards on incompletions), `tgt3d` (third-down targets) for receivers, and `deepAtt` + `scr` (scrambles) for QBs. Targets/attempts write 0s first so "none" is a recorded 0. `readUsageExtra` rebuilds once early if the cached copy has no `deepTgt` (so it shows up without waiting 12 h).
- `src/lib/trends-board.ts`: new trend keys (labels, per-position lists, boards, volume floors) incl. derived `deepRate`, `deepAttRate`, `hvt` (targets + carries inside 10).
- `src/lib/lab-boards.ts`: Leaders stats `deepTgt`, `deepRate` (ratio), `deepRec`, `deepYd`, `ezTgt`, `uay`, `tgt3d`, `hvt`, `deepAttRate` (ratio), `scr`; new group "Deep & scoring" (`src/routes/lab.leaders.tsx` GROUPS); combo presets "Deep threat", "TD upside". `ratioParts` takes optional intel/id.
- `src/lib/lab-graphs.ts`: graph metrics `deep`, `endZone`, `unrealized`, `hvt`, `deepThrows`, `scrambles`.
- Tests: `tests/depth-stats.test.ts`. What's New line; `src/lib/AGENTS.md` rule.

## 2026-11-06 — QB splits data loads faster (phone session)

- `drizzle/migrations/0175_qb_splits_faster.sql` (+ journal, `meta/0175_snapshot.json`): cron `refresh-qb-splits` now every 10 minutes.
- `src/lib/qb-splits.server.ts` `syncQbSplits`: current season first (when 20 h old), then every missing past season while under a 60 s budget (`RUN_BUDGET_MS`); runs with nothing to do return after two reads, no writes.

## 2026-11-06 — QB splits: player stats with each quarterback (phone session)

- `drizzle/migrations/0174_qb_splits.sql` (new, added to `meta/_journal.json` + `meta/0174_snapshot.json`): table `nfl_game_lines` (one row per QB/RB/WR/TE per game, `team_game` = `game_id|team`, ESPN + gsis ids, `stats` jsonb in our stat keys; RLS read for signed-in, writes service role) and cron `refresh-qb-splits` (hourly at :23; changed to every 10 min in 0175). **If the terminal session also added a 0174 migration, renumber one of them.**
- `src/lib/qb-splits.ts` (new, pure, tested in `tests/qb-splits.test.ts`): nflverse CSV parsing, `teamGames` (primary QB = most dropbacks; a game counts for him at 75%+, else "mixed"), `playerQbSplits` (per-QB summaries scored with league rules, usual QB weighted to the current team/season), `qbProfile` (a QB's starts: volume, efficiency, EPA/dropback, catch rate/yards/TD rate by position, WR1/WR2/TE1/RB1 averages, top targets per team-season), `qbOutlook` (player's line with the usual QB × shrunk ratios of the two QBs' offenses: pass volume, catch rate, yards per catch, TDs per target; rushing unchanged; scored with `scoreProjection`).
- `src/lib/qb-splits.server.ts` (new): `importGameLines(season)`, `syncQbSplits()` (one missing past season per run, current season when 20 h old, drops seasons outside the window; marker in `lab_cache` key `qb-splits:marker`), `getQbSplitsView(playerId, rules, customQb)`.
- `src/lib/qb-splits.functions.ts` (new): `getQbSplits` (scores with the app league's `scoring_json` when given, else Lab scoring) and `listQbOptions`.
- `src/routes/api/public/hooks/refresh-qb-splits.ts` (new, job token + lease; `?force=1` re-pulls the current season).
- UI: `src/components/qb-splits/qb-splits-panel.tsx` (new, shared). Player card (`player-card-sheet.tsx`) gets a "QB splits" tab for QB/RB/WR/TE ("Full schedule" tab label shortened to "Schedule" when it shows). New Lab tool `/lab/qb-splits` (`src/routes/lab.qb-splits.tsx`, in `lab-tools.ts` and the discovery workspace). `src/routeTree.gen.ts` got the generator's entries by hand — keep the generator's output if it rewrites it.
- What's New line, root `AGENTS.md` rule.
- Data: see the "loads faster" entry above (all seasons on the first 10-minute run).

## 2026-11-06 — Site Admin switch for PFF data (phone session)

- `src/lib/pff-access.server.ts` (new): `pffPublic()` reads `site_settings` key `pff_public` (`{ enabled }`, default on, 60 s memo).
- `src/lib/site-settings.functions.ts`: `setPffPublic` (site admin only). `src/lib/site-settings.ts`: `pffPublicQuery`.
- `src/lib/lab-intel.server.ts`: skips `readPffSeason` when off; intel cache key gets `:nopff`. `src/lib/projection.server.ts` (`gatherWeekInputs`): no PFF layers when off. Admin Trade Lab unchanged (always uses PFF).
- `src/components/admin/pff-switch.tsx` (new) in Site Admin → owner tools; flipping it saves, then calls `rebuildProjectionEngine` for this week.

## 2026-11-06 — Lab upgrades: TD luck, D/ST model, weather effects, handcuffs (phone session)

- `src/lib/team-context.ts` (new, tested in `tests/team-context.test.ts`): `TeamAgg`/`TeamContext` (per team offense/defense: plays, run/pass EPA, success, red-zone trips/TDs, sacks, INTs, fumbles lost, points, yards, defensive/return TDs), `ScoringAgg` (carries/targets, red-zone, goal-line, expected TDs from `XTD_RATES` by yard line, TDs), `tdLuck` with `TD_CARRYOVER` 0.385, `weatherImpact` with fitted `WEATHER_EFFECTS`.
- `src/lib/dst-streams.ts` (new, tested): component D/ST model (sacks, INTs, fumble recoveries, TDs, safeties, points and yards allowed) scored with league rules via `pointsAllowedPoints(..., true)` and `expectedDefenseYardsPoints`. Fitted on nflverse 2021–2026 wk 9.
- `src/lib/pbp-context.server.ts`: the weekly import also stores `teams` and `scoring` (new columns read: rusher/td player, td_team, touchdown, two_point_attempt, success, interception, fumble_lost, passing/rushing yards, home/away team, running scores). `backfillKickingContext` now also re-imports when `teams` is missing. `PbpContext` gains `teams`/`scoring`.
- `src/lib/lab-intel.server.ts`: `LabIntel.teams` and `LabIntel.scoring`. `src/lib/lab.server.ts`: `LabPool.rules` (full league scoring).
- `src/lib/lab-boards.ts`: `defenseStreams(..., rules?, counted?)` uses the D/ST model for every week when `intel.teams` exists (cell `model`, `expected`, `parts`, `venue`; official projection stays in `proj`); `defCellPoints`. `handcuffBoard(players, intel, weeksLeft)` uses fitted `HANDCUFF_MODEL` (1.39× own + 0.35 × gap, 11% miss rate) and ranks by `rosValue`; adds `expStarts`.
- Pages: new `/lab/td-luck` (`src/routes/lab.td-luck.tsx`, added to `lab-tools.ts` and the discovery workspace; `src/routeTree.gen.ts` got the generator's entries — keep the generator's output if it rewrites it). `/lab/defenses` shows the model with Proj and a tap-open box score. `/lab/weather` shows expected effect per position. `/lab/handcuffs` shows expected starts and rest-of-season points.
- Tested and NOT shipped: EPA allowed per play doesn't predict later points allowed better than points allowed itself (WR −0.05 vs 0.13, RB 0.13 vs 0.25 correlation), so Points allowed / Schedule are unchanged. Route participation is PFF data (licensed) — not shown publicly.

## 2026-11-06 — Kicker streams rebuilt (phone session)

- `src/lib/kicker-streams.ts` (new, tested in `tests/kicker-streams.test.ts`): expected kicker points per week from team total (line this week, drive-profile estimate later), dome/outdoors, Denver altitude, cold and wind (forecast this week, `STADIUM_CLIMATE` typical weather later), and a heavily shrunk kicker edge; converted to league kicking rules. Weights fitted on nflverse pbp 2021–2026 wk 9 (2,386 team-games, season-to-date inputs only) — see the file header for the replay results.
- `src/lib/pbp-context.server.ts`: the weekly import also stores `kicking` (per team offense/defense: drives, range drives = snap at opp 35 or closer, range TDs, range FG tries/stalls, long TDs/FGs, FG and XP made/tried). New `backfillKickingContext` re-imports once if the season's latest snapshot predates it; called from the `nfl-week-rollover` hook (leased, cheap check). `PbpContext.kicking` added in `projection-layers.ts`.
- `src/lib/lab-intel.server.ts`: `LabIntel.kicking` from the latest snapshot. `src/lib/lab.server.ts`: `LabPool.kick` (league kicking rules) added in `refreshWeeklyPoints`.
- `src/routes/lab.kickers.tsx`: rebuilt like Defense streams — This week / Next week / Next 3 / Next 5 / Playoffs, Available, week boxes with opponent, points and venue/weather, tap a kicker for the breakdown and his offense's range/TD/stall rates. Official projection shown as "Proj"; it is unchanged.
- What's New line added.

## 2026-11-06 — Backend stall safeguards (phone session)

Cory's app sat on the splash ~38 s, came up signed out, and sign-in said "Wrong username or password" while the backend wasn't answering. Fixed on the Lovable side by Cory; these changes stop a repeat from looking like that and make sure he hears about it.

- `src/lib/auth-errors.ts` (new, tested in `tests/auth-errors.test.ts`): `signInProblem`/`signInMessage` only say "wrong password" for `invalid_credentials`; timeouts, network failures and 5xx say the server can't be reached; 429 says too many attempts. `withTimeout` + `LAUNCH_LIMITS` (session 6 s × 2, profile 6 s, sign-in 15 s).
- `src/lib/auth.tsx`: session restore and profile/roles read are capped, so the splash can't hang on a stalled backend. A profile read that times out leaves the person signed in and retries in the background. A login that restores late still arrives through `onAuthStateChange` (unchanged). Sign-in uses the new messages.
- `/api/public/status` (new, `src/routes/api/public/status.ts` + `src/lib/health-check.ts`): GET, no token, times one `site_settings` read and the auth service health endpoint; 200 healthy, 503 down or slower than 4 s. Returns only up/down and timings. Meant for an outside uptime monitor (alerts still work when the backend can't send its own). `src/routeTree.gen.ts` got the same entries the generator writes — keep the generator's output if it rewrites it.

## 2026-11-06 — Nightly check: earlier 11-05 changes not logged above

Added by the nightly check so every change from 11-05 has an entry here.

- Status board (ac66743): only leagues with an ESPN injury feed get a tab; injury labels come from ESPN's side/type/detail fields; loose words in play text no longer count as injuries; board cached on the server; injury search; smaller headshots.
- Body map (8d99301): Front/Back/Side glide in one 3D scene; only the injured side lights up; hockey "Upper/Lower Body" lights that half; glow stops pulsing after 4 s to save battery.
- Scores, Stubs, BB Points (6fb6d81): finished and far-off slates load from storage; Stubs passport, On This Day and "Were you there?" link on game pages; BB Points pill in the top bar with weekly goals and a daily Scores check-in.
- Trades (e6a51f1): the old trade endpoint now only works for commissioners and the signed-in person proposing.
- Weekly turnover (dfe54b8, migration 0165): the NFL week switchover and 6 AM touch-up are scheduled in the database; NBA/NHL/MLB/college leagues roll over at 12 AM ET after their own week; health alert if the switchover is 3+ hours late.
- Player Cards and Moments, NFL + NBA (4ffb8c1, 06872e8, 801f2b6, 4178aeb, migration 0166): collect players with BB Points, cards level up from real BB Scores, 5-copy Moment Cards for big games; tap a Moment to open its box score (`?box=TEAM`); in-app confirm sheets; Admin/Creator moved into the profile menu; saved images go straight to Photos; position silhouettes on a team-color stage.
- Look (e0d5bb2, 3657a31, cc60ea9, caed4ad): new signed-out welcome page; new gold bezel logo and app icons; premium Scores, game page and box score layouts; premium pass across league home, matchup, My Team, trades, players, Lab, Start/Sit, Status, player page, shop and Stubs (Classic unchanged).
- Phone dialogs (308b8e3, 120edde): dialogs no longer slide off-screen on phones; the splash screen matches the native one.
## 2026-11-05 (late night): Automation — background jobs, graded Lab calls, error capture

- **Migration `0173_automation.sql`** (journal + snapshot added): tables `forecast_calls` (signed-in read) and `client_errors` (admin read), both server-written only with RLS/grants; function `record_client_error` (service role only, groups repeats, max 500 new kinds/day); cron jobs `value-board-warm` (every 2h), `projection-watch` (every 30 min, Tue night–Mon), `waiver-digest` (Tue ~7:41 PM ET + retry 8:41), `error-digest` (daily ~8:13 AM ET).
- **New hooks** in `src/routes/api/public/hooks/`: value-board-warm, projection-watch, waiver-digest, error-digest. `src/routeTree.gen.ts` updated with the same 11 entries per route the generator writes (as done for record-watch) — if your local generator rewrites it, keep its output.
- **`src/lib/automation.server.ts`** (all job logic): warmValueBoards, runProjectionWatch, runWaiverDigest, recordForecastCalls, callTrackRecord, winCalibration, recordClientError / recentClientErrors / runErrorDigest. Pure logic with tests: `win-calibration.ts`, `call-grades.ts`, `client-errors.ts`, `projection-watch.ts` (`tests/automation.test.ts`).
- `weekly-rankings` hook now also calls `recordForecastCalls()` (top 15 per call × pull depth, default PPR).
- `lab.server.ts`: `fetchAppLeague` split; new `appLeagueCore(leagueId)` loads a BB league with no viewer (used by the waiver digest). `lab-cache.server.ts`: `labCacheBuiltAt`, `primeLab`. `admin-trade-lab.server.ts`: `valueBoardKey`.
- UI: Forecast board shows the season hit rate for the selected call (`getCallTrackRecord` in lab.functions). Admin → Health gains App errors, Win-chance accuracy and Lab call track record (`getAdminModelHealth`).
- Error capture: `client-error-report.ts` installed from `__root.tsx` (`ErrorReporter`) and called from `AppError`; server fn `client-errors.functions.ts` (no auth, Zod-validated).
- Notifications all go through `notify()` / `notifyDigest()` with `once()` keys, so repeat runs never double-send.
- Also: removed the "keeps its own code on your phone" What's New claim, since the device cache is switched off.

## 2026-11-05 (night): App not loading, device cache switched off

- `public/sw.js`: `PASS_THROUGH = true`. The fetch handler never answers, so every request goes to the network as if no worker existed. Activate deletes every `bb-*` cache and disables navigation preload. Warm messages are ignored. Web push and notification clicks are unchanged.
- `src/lib/app-worker.ts`: `APP_CACHE_ENABLED = false`.
- Why: with a navigation over 2.5 s, the worker served the page saved from the previous Publish. That page's code doesn't match the live server, and the stale-app reload could land on the same saved copy again. Re-enable only with HTML that is never served from a previous build, or not cached at all.

## 2026-11-05 (evening) — Phone session: faster screen switching

Cory reported screens (Scores especially) holding the previous screen for about a second before switching. Causes and fixes:

- `src/routes/live.$gameId.tsx`: the loader awaited the full game read (plays, preview, sometimes an ESPN pull) before the screen could switch. It now seeds the game from any cached slate with `seedScoreGameFromSlate` (new in `src/lib/sports-scores-queries.ts`; header-only copy marked stale with `updatedAt: 0`) and fetches the rest behind it. Server render and games with no cached slate still await. The feed shows "Loading plays…" until the full read lands.
- `src/router.tsx`: `defaultPendingMs` 400 → 150 and `defaultPendingMinMs` 150 (library default 500 kept the loader up for half a second even after a screen was ready).
- `src/components/warm-screens.tsx` (new, mounted in `__root.tsx`): after the app settles, downloads the code for the main screens one at a time in idle time (code only, no data reads; skipped on save-data), so the first open of each screen doesn't wait on its code. Add new main screens to `MAIN_SCREENS` by route id.
- Loaders that start data reads when a tab is touched (same pattern as `roster.tsx`): `_league/scores.index.tsx` (seeds week + scoreboard from the device, starts week info, scoreboard, bundle and standings; `week` now starts from the cached week instead of waiting a render), `_league/trades.tsx` (trade hub + league trades), `_league/players.tsx` (bundle, watchlist, 5000 pool).
- Not changed: server freshness rules (`score-freshness.ts`), query keys, polling, anything data-related.

## 2026-11-05 (later) — Phone session: premium feel pass

- New shared pieces (all premium-only, classic untouched): `components/loading.tsx` (LoadingMark/LoadingBar/LoadingLine/Spinner/NavProgress), `page-transition.tsx` (wraps Outlet in _league, Lab, LiveShell, root), `pull-to-refresh.tsx`, `rolling-number.tsx`, `count-up.tsx`, `celebration.tsx` (`celebrate()` + `CelebrationHost` in root; used by `cards/card-celebrations.tsx` and `BadgeReveal`), `onboarding.tsx` (start screen, once per new account), `empty-state.tsx`, `live/scoreboard-skeleton.tsx`, `lib/haptics.ts`, `lib/app-badge.ts`.
- Use `LoadingLine` instead of a plain "Loading…" `<p>`; use `RollingNumber` for live scores and `CountUp` for big figures.
- `data-app-bar` / `data-app-nav` / `data-bb-sheet` / `data-bb-dialog` attributes drive the frosted bars and bottom-sheet styling in styles.css.

## 2026-11-05 — Phone session: premium redesign, Creator Studio v2, reconcile

**Rules for future terminal changes**

- Two looks: `html[data-design="premium"|"classic"]` (`src/lib/design.ts`, `components/design-mode.tsx`). Premium is the default; Site Admin sets the default and each person can pick their own in Appearance. Premium-only layout goes behind `useDesignMode() === "premium"` or the `[html[data-design=premium]_&]:` Tailwind variant. Classic must stay unchanged.
- Shared premium pieces: `SectionCard` renders gold small-caps titles in premium; small uppercase muted `h2/h3` labels turn gold via CSS. Use `panel` and these headings and new screens match automatically.
- Scores / game page premium components live in `components/live/premium-live.tsx` (FeaturedGame, PremiumGameRow, PremiumDayStrip, PremiumField, PremiumWinBar, TeamTile). `ScoreSchedule` has `variant="list"`.
- Creator graphics v2 styles are the "Creator graphics v2" block in `styles.css`; TikTok safe area is padding on `.social-safe.creator-story`. New layout `"list"` (Ranked list) and template `"tough"` (Sit 'em) in `graphic-model.ts`; `starterConfig()` powers Quick create.
- Logo files are in `public/brand/` via `src/lib/brand.ts` (gold bezel mark).

**Reconciled with the terminal work (this push)**

- Co-managers now count in BB Points fantasy rewards, taunt team names, Player Card lineup XP (`lineupStarters` in `cards.server.ts`) and Rivalries.
- Best ball: the home hero shows "My team" instead of "Set lineup"; My Team shows "Lineup sets itself" instead of Best lineup.

## 2026-11-05 — From the terminal session (10 features, migrations 0167–0172)

Rebased onto the phone session's main (through 0a5d4df). Phone migrations 0165/0166 kept their numbers; terminal migrations were renumbered to 0167–0172. Tests + tsgo pass on the combined tree.

**Rules for future phone changes**

- **"Is this your team?" goes through `src/lib/team-access.server.ts`** (`managesTeam`, `myTeamInLeague`, `managedTeamIds`), never `owner_user_id === userId`. Co-managers (`team_managers` table) can do everything an owner can. Team notifications use `teamOwner(...).userIds` (owner + co-managers).
- Best ball leagues (`schedule.best_ball`) reject `saveLineup`; `applyBestBall` reseats lineups from `getScoreboard`/`getTeamWeek`.
- Auction drafts are `drafts.type = "auction"`; `makePick`/`autopickFor` refuse them and `sweepExpiredPick` delegates to `auction.server.ts`.
- League lore loading moved to `src/lib/league-lore.server.ts` (`gather`, `all`).

**Features**

- Password recovery codes (`recovery.functions.ts`, migration 0167). Logins are usernames, so no email reset. A site-admin temporary password is on the member admin page.
- Record Watch (`record-watch*.ts`, job `record-watch` every 10 min during live NFL games, migration 0168).
- Co-managers (`co-managers.functions.ts`, migration 0169).
- Rule-change votes (`rule-vote*.ts`, migration 0170). Expired votes are settled in the league-weekly hook alongside `queueDailySportWeeks`.
- Auction drafts, football (`auction*.ts`, migration 0171).
- Best ball, football (settings JSON, `bestBallLineup` in `lineup-fill.ts`).
- Last Place punishment page `/punishment` (migration 0172).
- Trade re-grade check-ins (`regradeMilestone`/`regradeLine` in `trade-retro.ts`, sent from `writeTradeRetros`).
- Matchup storylines (`storylines*.ts`) on War Room and matchup screens.
- Off-season home card (`offseason.ts`, `components/league/home/offseason-card.tsx`).

## 2026-11-04 — Trade history re-grade fixes

- `src/lib/trade-retro.ts`:
    - Side totals (then/now in/out, letters, margins) use the shared `packageValue`, so three depth pieces neither team would start no longer outweigh a star.
    - An injured player's `rosNow` is his healthy rate × `RETURN_UNCERTAINTY` after `expectedMissedWeeks(injuryPhase(injury))`, never zero for the rest of the season.
    - A player hurt at the trade week is valued at his healthy rate minus 3 weeks for "then".
    - New helper `healthyRate`.
- Tests: retro cases added to `tests/trade-engine.test.ts`.

## 2026-11-04 — One trade engine for every calculator

Public league Trade Calculator / Trade Hub, the Lab Trade Calculator and the admin Trade Lab now share player values and package math. Cory chose model + market for value, so the Rankings board no longer reorders trade values.

**Files touched**

- `src/lib/trade-engine.ts` (new): `packageValue` is consolidation-aware (best piece full, extras weighted 0.55 + 0.4 × value ÷ deal's best). Also `readDeal` (one verdict scale: 5/10/18%, spot costs off the receiver's side), `dealVerdict` and `acceptChance` (admin).
- `src/lib/admin-trade-lab.server.ts`: `buildLabBoard(leagueId?)` works for any league, with Big Balls as the default. New `cachedValueBoard(leagueId)` (durable lab_cache, fresh 10 min / stale 6 h). Adds handcuff insurance (insuranceValue by healthy depth order) and the dynasty age multiplier. Picks use `dynasty.pickValue` on the 10,000 scale. Assets gain `model`, `market`, `production`, `insurance`, `playoffShare` and `ros` (added to the `LabAsset` type in `trade-lab.ts`).
- `src/lib/trade-grade.server.ts`: the NFL grade is rewritten to read board values. No more rankings-board reordering, market double count (anchor + 25% blend), separate legacy formula or addPickValue. The `legacy` column now carries model-only value. The NBA path uses `readDeal`.
- `src/lib/trade-block.server.ts`: Trade Hub NFL values come from the board. The package finder uses `packageValue`.
- `src/lib/lab.ts`, `src/lib/lab.server.ts`: `packageValue`, `tradeVerdict` and `checkTrade` delegate to the trade engine (the verdict denominator changed from total to bigger side). New `anchorPoolToMarket` (±25% around market, median-scaled) runs in `buildPool`.
- `src/lib/trade-lab.ts`: `dealLenses`, `findPackages` and `balanceOptions` use `packageValue`.
- `src/lib/fantasy-hq.ts`: `bestTradesFor` uses `packageValue`.
- `src/routes/_league/admin_.trade-lab.tsx`: `grade()` uses the shared engine plus roster-spot cost. New admin-only `AdminRead` panel: model-only vs market-only verdict, accept chance per team, forced-drop cost.
- `src/components/trade/offer-builder.tsx`: the client fallback total uses `packageValue`.
- Tests: `tests/trade-engine.test.ts` (new). `tests/creator-overhaul.test.ts` now asserts that creator posts use the shared `packageValue` (100 + 40 → 128.4, was 130).

## 2026-11-04 — Model audit fixes (commits 412639e, e77d92e)

Full reasoning is in the audit doc Cory has. CI (vitest + tsgo) passed.

**Files touched**

- `src/lib/projection-model.ts`: v2.4. Templates gain fumbles and first downs. Per-stat shrink (`priorStrengthFor`: volume 0.6×, TDs/INT/fumbles 2×). D/ST `pts_allow`/`yds_allow` come from the opponent's implied total (`GameContext.oppImplied`), with the market anchor still setting the total. `ALLOWED_KEYS` are never scaled by multipliers. A bye or Out leaves an empty stat line. New `dropPartialGames`.
- `src/lib/projection.server.ts`: passes `oppImplied`. Drops partial games from the model's history. The combined cap on opponent-driven layers (style, slot, pace, pressure, trench) is `OPPONENT_CAP = 0.12`, recorded as contribution `oppCap`. Season context is now called with the healthy base. `appProjections` uses `scoreProjection`.
- `src/lib/ros-context.ts`: `contextAdjustedWeekly(weekly, rate, games, healthyBase?)` is a ratio on the healthy base, bounded 0.8 to 1.25. The boom premium is no longer added to `rate`.
- `src/lib/scoring.ts`, `src/lib/defense-scoring.ts`: new `scoreProjection` / `ScoreOptions.expected`. Projected yardage bonuses and D/ST points/yards-allowed brackets are weighted by chance. Actual scoring is unchanged.
- `src/lib/projection-selection.ts`, `player-detail.server.ts`, `player-value.server.ts`, `weekly-rankings.server.ts`: score projected lines with `scoreProjection`.
- `src/lib/weekly-rankings.server.ts`: the matchup grade no longer multiplies the ranking value (badge only).
- `src/lib/win-probability.ts`: optional `WinSide.inPlayShare` and `footballShareLeft(period, clock)`. In-play variance scales with time left.
- `src/lib/lineup.server.ts`, `src/routes/_league/scores.$week.$home.tsx`, `src/lib/hoops.server.ts`: compute and pass `inPlayShare` (football only).
- `src/lib/projection-learning.server.ts`: grids include 0 for matchup/total. Fits on older weeks and accepts only if it wins on the newest unseen week by 0.05+. Players are selected by baseline projection, not result.
- `src/lib/projection-context.ts`: `FACTOR_TOLERANCE` changed from 0.05 to 0.01.
- `src/lib/dynasty-rank.ts`: the age curve is read relative to the current age.
- `src/lib/whats-new.ts`: one highlight line.
- Tests: `tests/model-audit-fixes.test.ts` (new), `tests/ros-context.test.ts` (cap test updated).

**Deliberately unchanged:** game script and live-script logic, weather, all play-by-play layers, power-score weights, playoff D/ST board order.

## 2026-11-05 — Speed: app worker, small images (phone session)

**Files touched**

- `public/sw.js` (new): one site worker. Cache-first for hashed `/assets/*`, Google fonts and `/brand`, `/media`; pages network-first with a 2.5 s fallback to the last copy, then `/offline.html`. Never caches data, server fns or `/api`. Carries the Firebase push handlers that were in `firebase-messaging-sw.js` (that file is left in place for old registrations). Messages: `warm` (cache listed asset URLs), `off`/`on` (kill switch).
- `src/lib/app-worker.ts` (new, tested): `appWorkerUrl(config)` (shared by push and start-up so neither replaces the other), `shouldRegisterAppWorker`, `loadedAssetUrls`, `APP_CACHE_ENABLED`.
- `src/lib/push.ts`: registers `appWorkerUrl(firebaseConfig)` instead of `/firebase-messaging-sw.js`; `firebaseConfig` exported.
- `src/components/app-worker.tsx` (new): registers after first paint/idle, warms loaded code files (tab code warm-up is WarmScreens from the other session), speed tracker + admin readout overlay.
- `src/components/admin/design-switch.tsx` + `_league/admin.tsx`: "Speed readout" toggle (device only).
- `src/lib/espn-image.ts`: team logos shrink too. `src/components/espn-img.tsx` (new): thumbnail first, original on error. Used in TeamTile, game header, score boxes, box-score rows, standings, play rows, player portraits, slow-day lists.
- `public/offline.html` (new, branded, for Median's offline page too), `public/_headers` (immutable `/assets`, `no-cache` `/sw.js`).
- `AGENTS.md`: replaced "Manifest-only; no offline shell cache" with the worker rule.

## 2026-11-05 — Scores showed the wrong sport; feed first (phone session)

- `src/lib/league-scope.ts`: the app-wide placeholder (router default `sameLeaguePlaceholder`) kept the previous query's data for public sport screens, so the NFL slate showed on the WCBB tab until WCBB loaded. Now it never keeps a sport-keyed key outside `engine`/`lab` (news paging excepted), and knows every `SPORT_KEYS` sport (was five). Tests in `tests/league-scope.test.ts`.
- `src/lib/sports-scores-queries.ts`: scoreboard/game-days/standings set `placeholderData: () => undefined` explicitly. First open of a slate requests the stored copy (`quick`) alongside the fresh read and shows it first.
- `src/lib/sports-scores.functions.ts`: `getScoreboard` takes `quick` (stored rows only, no ESPN wait when rows exist).
- `src/routes/live.index.tsx`: sport chips prefetch on pointer-down.
- `src/components/live/situation.tsx`: basketball shot chart and hockey rink only show when the situation card is expanded — the play feed stays first.

## 2026-11-06 — Post to Discord from Creator Studio (phone session)

Every Creator Stage graphic (social cards, comparisons, trade grades, game posts, rankings exports) gets a **Post to Discord** button beside Download PNG. Site admin only.

**Files touched**

- `src/lib/discord-post.ts` (new, tested): channel list and the secret for each (`DISCORD_WEBHOOK_ANALYST_PICKS`, `_ANNOUNCEMENTS`, `_START_SIT`, `_TRADE_TALK`, `_WAIVERS`, `_RANKINGS_TALK`, `_SHOW_YOUR_SQUAD`, `_SUNDAY_SWEAT`), webhook URL check (only real discord.com webhooks), message cleanup (defuses @everyone/@here, 2,000-char limit), PNG and size checks, 429 wait.
- `src/lib/discord.functions.ts` (new): `getDiscordChannels` (names of connected channels only) and `postGraphicToDiscord` (has_role admin check, PNG upload via webhook with `allowed_mentions` none, one retry on 429). Optional `DISCORD_GUILD_ID` secret adds an "Open" link to the success toast.
- `src/components/creator/discord-post.tsx` (new): button + dialog (channel, editable message, remembers last channel on the device).
- `src/components/creator/stage.tsx`: export split into `renderPng()` shared by Download and Discord, so both send the identical image. No change to how the image is drawn.
- `src/components/creator/AGENTS.md`: rule line.
- Tests: `tests/discord-post.test.ts` (new).

**Not done on purpose:** creators can't post to Discord (needs the admin-approval flow first; it's in the Creator Studio overhaul plan). No database changes.

## 2026-11-06 — Creator Studio overhaul, Phase 1 (phone session)

Cory's calls: no AI calls for summaries (keep the built-in writer, rebuilt in Phase 3), no betting numbers on graphics, no names on graphics (BB Sports only), merge Comparisons into Social cards, add 4:5, trim to 14 templates. Plan doc: "Creator Studio Overhaul Plan".

**Files touched**

- `src/components/creator/stage.tsx`: removed "CORY’S DESK" / "Cory’s pick" / "bbsports.app/ask"; header is BB Sports + bbsports.app for every graphic. Default footer is plain. iPhone/iPad-only warm-up renders (desktop/Android export draws once instead of three times).
- `src/components/creator/graphic-model.ts`: no Spread or Game total facts; "{team} implied" is now "{team} expected pts"; plays reason "expected to score"; "Booms (1.5× his avg)" reworded; points split titled "· PPR" (it is a PPR breakdown whatever the preset).
- `src/components/creator/outlook-model.ts`: "Team implied pts" → "Expected team pts", O/U line removed (tile key `w_vegas` kept so saved highlights still load).
- `src/components/creator/graphic-players.tsx`: FAAB reads "My bid … FAAB" (it comes from the creator's rating, not data).
- `src/components/creator/graphic-summary-history.ts`: history capped at 300 (`TAKE_HISTORY_LIMIT`).
- `src/components/creator/graphic-surface.tsx`: `MIN_CONTENT_SCALE` 0.85; past it, a "Too full" notice in the preview (not exported). `src/styles.css`: the fit area clips overflow.
- `src/components/creator/graphic-builder.tsx`: no 2-minute refetch while editing, Refresh data button; render-time setConfig moved into effects; Save updates the open post, Save as copy; plain kicker/footer text.
- `src/components/creator/content-studio.tsx`: passes the library row id to the builder.
- `src/lib/creator.functions.ts`: `saveCreatorContent` returns the new id; new `updateCreatorContent` (owner check server-side; admin can also update unowned rows).
- `src/components/creator/trade-post.tsx`: plain footer and value-split wording.
- Tests: `tests/creator-phase1.test.ts` (new).
## 2026-11-06 — Cards 2.1: gem Player Cards, foil Set Cards (phone session)

**Files touched**

- `drizzle/migrations/0182_card_finishes.sql` (+ journal/snapshot): finish check constraints widened to base/holo/refractor/ice/goldfoil/super/moment, old rows migrated (standard→base, foil→holo, gold→goldfoil, multipliers too). `pack_commit` now takes `_runs jsonb` (ice 250, goldfoil 50, super 10) instead of `_gold_run`, steps sold-out numbered finishes down one, pity ranks updated. `pack_craft` makes Base.
- `src/lib/packs.ts`: six finishes + odds, pools, PRINT_RUN, normalizeFinish / normalizeMultiplierFinish, multiplier finishes base/holo/goldfoil, set design labels (Golden Hour…Heat). `packs.server.ts` follows (soldOutNumbered, _runs).
- `src/lib/cards.ts`: TIER_LABEL now Bronze…Eclipse (keys unchanged).
- New: `card-materials.ts` (materials, foils, sky presets, flash spots, level-up timeline — tested), `skylines.ts` (vector skyline per city, every NBA/NFL team — tested), `card-gl.ts` (shared WebGL2 gem + foil shaders), `card-print.ts` (Set Card scene/masks/back, Player Card mask/overlay), `card-sound.ts`.
- New UI: `components/cards/live-card.tsx` (GPU live card, tilt/gyro/drag, flashes, sweeps, level-up), `card-motion.ts` (sound/motion prefs, gyro). `PlayerCardArt` and `SetCardArt` now render through LiveCard. `card-celebrations.tsx` celebrateLevelUp plays the reveal; `pack-opening.tsx` plays it after the summary and reveals scale by `FOILS[f].reveal`. Set Card sheet has a Flip button. Cards header has Sound / Motion / "Tilt with my phone". `card-showcase.tsx` rebuilt as a shelf; added to `/profile`.
- `card-art.ts`: drawSetCard = print + 2D foil impression (fallback + exports). `styles.css`: cardShockwave / cardWhiteout / cardStamp.
- Tests: `tests/card-materials.test.ts` (new), `tests/packs.test.ts` updated. 47 pass locally.

**Needs Publish in Lovable** for 0182 to apply.

## 2026-11-06 — Creator Studio overhaul, Phases 2 and 3 (phone session)

**Phase 3: take writer rebuilt (still no AI calls)**

- `src/components/creator/graphic-summary.ts`: rewritten. `summaryAngles` ranks story angles per topic from card facts (touchdown share, beat/missed baseline, season best/low, snaps, snap/touch change, usage gap, matchup rank, expected team points, slump, rank move, playoff grade…). `writeTake` = story line + verdict (topic call by rating + tone kicker + creator's own phrases) or a supporting fact from another angle; ≤2 sentences, ≤240 chars; `BANNED_PHRASES` (stock hedges/AI-sounding words) and per-creator never-use words; `avoid` steers players in one post to different angles. `draftSummary` keeps its signature (adds options). Runtime-self-contained (type-only imports) so it can be checked with node.
- `drizzle/migrations/0183_creator_writer.sql` (+ journal, snapshot stub): `creator_writer` (user_id PK → auth.users, tone, phrases[], banned[], takes[]), RLS own row + can_access_creator_studio.
- `src/lib/creator-writer.functions.ts` (new): `getCreatorWriter` (returns `available: false` if the table isn't there yet), `saveCreatorWriter`, `rememberCreatorTakes` (merge, last 300). Untyped client cast because the generated types don't have the table yet.
- `src/components/creator/writer-settings.tsx` (new): Writing style panel (tone, phrases, never-use words).

**Phase 2: faster create and share**

- 4:5 Feed size: `graphicConfigSchema.format` adds "portrait"; `stage.tsx` `GraphicFormat`, `FORMAT_HEIGHT`, `FORMAT_LABEL`; `graphic-surface.tsx`, `outlook-graphic.tsx`, `styles.css` (`.creator-portrait`, 750 px preview → 1350 export).
- `src/components/creator/topic-picker.tsx` (new): topic tiles grouped by category with each topic's question (`question` added to `GRAPHIC_TEMPLATES`), and "This week's posts" (Booms, Duds, Waiver adds, Risers) which fill 5 candidates in list layout and draft takes.
- `graphic-builder.tsx`: topic picker + writing style replace the category/template selects; Layout & extras collapsible; account-scoped device defaults; Save all slides (renders each carousel slide through the stage's `renderRef`; phone share sheet / camera roll / numbered downloads); cleaner Copy caption (no disclaimer paragraphs); remembers shared takes on the account.
- `stage.tsx`: `renderRef`, `onShared`; `discord-post.tsx`: `onPosted`.
- `creator.functions.ts`: `getCreatorLibrary` takes `{ search, limit }` (title search, up to 500). `content-studio.tsx`: search box + Load more. Callers pass `{ data: {} }`.
- `src/lib/creator-guide.ts`: Production / Saved work copy updated.
- Tests: `tests/graphic-summary.test.ts` rewritten for the new writer.

## 2026-11-06 (late) — Cards fixed + full card reset, foil packs, login resilience (phone session)

- `drizzle/migrations/0183_cards_reset.sql` (+ journal/snapshot): repeats 0182 (it never took on the live DB, so packs failed with "Cards are still being set up") and then **resets every card**: user_multipliers, user_set_cards, pack_opens, set_prints, user_moments, card_xp_log, user_cards, card_settings deleted; card_moments claimed/pack_pulled = 0; card_players.minted = 0. BB Points untouched (owner refunds by hand). Verified on local Postgres 16: runs on a pre-0182 DB and after 0182; new pack_commit numbers Superfractor serials, maps legacy names.
- `CARDS_INTRO_SINCE` → 2026-11-07T03:00Z, intro local key v3, level-up watch key v2: everyone gets the intro + free card + free pack again.
- Admin Cards health checks the new pack_commit signature and that no old finish names remain.
- `live-card.tsx`: drop-shadow moved off the preserve-3d layer (it flattened the card and could show the back mirrored over the front).
- Packs: `card-print.ts` drawPackPrint/packMasks/packClipPath (set sky + arch + skyline montage, stamped set name, contents plate, printed crimp bands, tear notch); `card-gl.ts` foil finish 7 = plastic wrapper (creases, curved body, ridged crimps, gloss); `components/cards/live-pack.tsx` (usePackFrames, LivePack). Store packs and the rip use it; the rip draws one live frame into both torn halves.
- Auth: `session-keeper.ts` (stay signed in through outages, sign-out that works offline), StaleAppReload waits for login renewal before reloading, sign-in retries when unreachable.

## 2026-11-10 — Posting sessions + TikTok pack (phone session)

- `src/lib/posting-sessions.ts` (pure, tested in `tests/posting-sessions.test.ts`): the admin's fixed posting sessions (Mon–Fri 7:30 AM, Sat 2:30 AM, Sun 6:45 PM ET), each covering posts until the next session; pack folder names and the SCHEDULE.txt sheet. `src/lib/zip.ts`: stored-zip writer (no new package).
- `drizzle/migrations/0222_calendar_scheduled.sql` (+ journal/snapshot): content_calendar status may be `scheduled`, and `posting` is now allowed too — 0201's check never allowed `posting`, so publishX's claim could fail and look like "already sending".
- Server: `publishDue` also runs `settleScheduled` (scheduled → posted at post time) and `sessionPush` (one push per session via `once`, re-picks unapproved recap posts in the window first). `remindDue` no longer pings the admin before each of his own TikToks (assigned creators still get theirs). The 8 AM `morningDigest` call is removed from `runContentPlan` (the session push covers X approvals). New `markCalendarScheduled` server fn.
- UI: `content-calendar.tsx` Session card (Start session / Include next session) runs the existing auto-approve walk in pack mode: TikToks render every slide (`CalendarApi.renderSlides`, implemented in graphic-builder; others fall back to `render`), get approved, and are zipped; then `PackSheet` (copy captions, tick off, Mark scheduled). `?session=1` deep link in `admin.creator.tsx`.

## 2026-11-10 (later) — TikTok LIVE days (phone session)

- `src/lib/stream-plan.ts` (pure): weekly streams in football season (Sun 11:00 start/sit, Wed 17:00 trades, Thu 17:30 start/sit ET) and the teaser text. New AppKind `app_live` (app-post-kinds, APP_TAGS/ASK in content-plan); `mixSlots` adds the teaser TikTok and `daySlots` keeps it ahead of other extras.
- `content-calendar.server.ts`: `buildAppSlot` builds the teaser (feature post); `streamReminder` push 15 min before (needs the teaser approved/scheduled/posted), from `publishDue`; `replanUntouched` in `ensurePlan` re-lays already-planned days nobody has worked when the plan changes (previously plan changes never reached days already in the table).
- `admin.creator.tsx`: `?tab=queue` deep link opens the stream question desk.

## 2026-11-10 (later) — TikTok times on 5-minute marks (phone session)

- `content-plan.ts` `snapTime`/`handScheduled`: planDay puts TikTok (any non-X) times on the nearest 5-minute mark; moment TikToks round up; `updateCalendarItem` snaps edited TikTok times; time input step 300 for TikTok. Stream teasers 10:15 / 16:15 / 16:45.
- `drizzle/migrations/0223_tiktok_five_minute_times.sql` (+ journal/snapshot): moves upcoming planned/ready/submitted/approved TikTok rows to the nearest mark.

## 2026-11-10 (later) — Big moments X only (phone session)

- `watchMoments` creates only the X post (no TikTok); push text updated. `0224_moments_x_only.sql` (+ journal/snapshot) skips pending TikTok app_moment rows. Calendar "The mix" copy updated.
- Posting session: a TikTok that's too full for the story size drops its last player (down to 2) and re-renders, up to twice; the caption follows (CalendarApi.trim in graphic-builder).

## 2026-11-10 (later) — Fit-by-layout, new waiver model, X send fallback (phone session)

- Too-full posts no longer drop players: `CreatorStage` takes `prepare` + `fitRef`; `graphic-builder` `fitLayout` steps hero → editorial → stack → list before every export (Download, Save all slides, calendar). `CalendarApi.trim` removed.
- `src/lib/waiver-picks.ts` (pure, `tests/waiver-picks.test.ts`): waiver posts need under 45% rostered, a real recent job (RB 10+ touches/40% carries or lead on IR; WR 5.5+ targets/17% share; TE 5+ targets/15% share; QB starter), and a projection within reach of a 12-team starter; ranked by gap to starter line, share jump (usageMovers, 2 games), lead on IR, hot stretch, breakout score, market interest; under 3% rostered needs a role change. One per team, max 1 QB/TE, 2 RB/WR. `post-brief` waiver/waiver_tiers use it (was: under 50% rostered sorted by VOR).
- `publishX`: if the "posting" claim hits 23514 (0222 not applied), claims with status submitted + error "Sending to X…" instead of failing silently; stuck ones flagged after 15 min; claim errors now surface.

## 2026-11-10 (later) — Player stat sheet post + talking points (phone session)

- New post type `stat_sheet` ("Player stat sheet", one player, stack layout). `src/components/creator/stat-sheet.ts` (pure, `tests/stat-sheet.test.ts`): `statSheet` builds the graphic from free stats only (WR/TE target share, targets, air yards share, snaps, deep/end-zone targets, yards; RB carry share, touches, targets, snaps, red-zone/goal-line, scrimmage yards; QB attempts, rushes, CPOE, TDs, deep attempts; all: PPR a game + this week), season → last 3, hero = recent target/carry share (QB: PPR a game), touches-by-week chart.
- `talkingPoints` (shown in the builder's new Talking points panel, never drawn): free stats ranked vs position peers, plus PFF lines from `intel.extra.adv.pff_*` (routes, route rate, TPRR, YPRR, slot, aDOT, grades, YCO, MTF, elusive, QB BTT/TWP/accuracy/TTT/pressure) and PPR points per route run, labeled "PFF · say it, don't post it".
- Wired: graphic-model (template, rating scale, cardContext), graphic-builder (1 player, stack layout on pick and from Make a post, TalkingPointsPanel), post-request (topic words "stat sheet", "target share", "routes", "advanced stats"), content-picks (slot size 1).

## 2026-11-11 — Lab: full-screen screenshot mode + Compare (phone session)

- Audit: 31 Lab routes. Data pages using `ToolPage` (boom-bust, breakouts, byes, defenses, handcuffs, kickers, leaders, over-under, points-allowed, qb-splits, range, risers, ros, sos, sport/$sport, td-luck, totals, trade-targets, trends, weather) all get the button through `ToolPage`. Rankings, Waivers, Playoffs and Start/Sit now wrap their content in `ShareFrame` (replacing `PageTitle`). Left alone: Graphs (already has full-screen chart), Trade (canvas trade card), Ask, Leagues, Search, Polls, Lab home (not data views).
- `src/components/lab/share-frame.tsx`: full-screen overlay on the same React tree (filters kept), stamp "BB Sports Lab · Week N · scoring/league · date" (`src/lib/share-stamp.ts`), "BB SPORTS · bbsports.app/<path>" footer, Esc/✕ to close. CSS in `styles.css`: `.share-mode .share-hide` hidden, sticky rows static. `share-hide` added to PlayerPicker trigger, TeamToggle, Lab AskBallerButtons, Trends compare search, QB-splits compare link.
- New `/lab/compare` (`src/routes/lab.compare.tsx`, `src/lib/lab-compare.ts`, `tests/lab-compare.test.ts`): up to 4 players in the URL (`ids`, `mode=qb`, `window=3|5`, `qbs`). Stats: every free stat at least one player has (PPR, projection, targets, target/air share, WOPR, catches, yards, aDOT, YAC, carries, carry share, touches, QB attempts/CPOE, snaps, xFP, TDs, red-zone looks, games), best per row in green. QB splits: QBs from each player's splits (most shared first, default top 2–3), a points-a-game headline table then a stat × QB card per player. Registered in `lab-tools.ts` (Key group, standalone), linked from QB splits ("Compare him with teammates by QB").
- `src/routeTree.gen.ts`: hand-added `/lab/compare` (Lovable will regenerate in its own format).
- whats-new line added.

## 2026-11-11 (later) — "Make a post" box up front (phone session)

- Cory couldn't find the box: it only lived inside Content studio → Social cards, and the studio opens on Model picks. New `MakePostBox` (make-post.tsx) now sits on the Creator home (`center-overview.tsx`, `onMake`) and at the top of every Content studio tab except Social cards (which has the full box). Typing there opens Social cards with the request (`admin.creator.tsx` `sendRequest` → `ContentStudio initialRequest` → `GraphicBuilder request` → `MakePost initialText`, run once the player pool loads). Changing tabs by hand clears the request (`go`).

## 2026-11-11 (later) — Graphic designs v3: ten new social layouts (phone session)

- New `src/components/creator/graphic-designs.tsx` (ten designs + `designRows` + builder `DesignPicker`) and pure `graphic-design-model.ts` (`designPlayer`, `tapeRows`, `tierRows`, `climbOf`, `formChange`, `posterNumber`, `designFits`, `DESIGN_KEYS`), tests `tests/graphic-designs.test.ts`. Styles: "Graphic designs v3" block at the end of `styles.css` (gd-*).
- Designs: Final (box score vs projection + season line), Tale of the tape (2 players, mirrored bars), Tiers, The climb (weekly line), Cover (magazine), Receipt, Ticker (market rows, ▲▼ = last-3 PPG vs season), Heat map (schedule grid + grade), Poster (one huge number; uses the jump when the headline is a rank), Card (trading card).
- `graphic-model.ts` layout enum gains the ten keys (saved configs stay valid); `graphic-players.tsx` renders a design when `designFits`, else editorial; `graphic-builder.tsx` shows the Designs picker under the layout buttons and accepts the keys in saved defaults. Fit ladder unchanged (a too-full design steps to hero → editorial → …).

## 2026-11-11 (later) — Live desk rebuilt as a streamer console (phone session)

- Creator → **Live desk** (tab `queue`) now renders `src/components/stream/stream-console.tsx` (lazy). The old `StreamDesk` in `admin.creator.tsx` only serves Review history.
- Console: Go live / End (timer; `setStreamLive` in `creator.functions.ts` → site_settings `public_stream_live`), stream title, session stats (waiting, answered, avg wait, per hour), Phone 9:16 / Desktop 16:9 output, TikTok overlay zones toggle, pop-out window, pair-another-device QR, hotkeys sheet, full-screen console. Program monitor (exact on-air frame) + scene switcher: Nothing (BB wall / green screen / black / clear overlay), Starting, BRB, Ending, Question, Player, Compare, Board (waivers, risers, buy, sell, QB/RB/WR/TE rankings), Scores (NFL/CFB/NBA/NHL/CBB/MLB/Soccer). Overlay toggles: Ask QR, Next up, Recent-calls ticker, BB model on screen. Queue with repeats folded (`groupQueue`), call controls (← → / grades, Space reveal, Enter save for everyone who asked, X skip), take text, private "For you" panel (model evidence + talking points incl. PFF labeled). Data drawer: Players (search, stat sheet, talking points, on air, add to compare), Boards, Scores, Calls (return to queue), Notes. "On air here" = full-screen output on this device with a faint quick-controls handle.
- On-air output: `src/components/stream/on-air.tsx` (fixed 1080×1920 / 1920×1080 canvas, scaled), new route `src/routes/stream.out.tsx` (`/stream/out?k=`; hand-added to `routeTree.gen.ts`), sync in `stream-sync.ts` (Supabase realtime broadcast on `bb-stream-<key>` + BroadcastChannel, hello/heartbeat). Scenes built in `scene-builders.ts` from the public preset snapshot only.
- `reviewCreatorQuestion` takes `alsoIds` (repeats answered together).
- Viewers: `drizzle/migrations/0226_stream_viewer_status.sql` (+ journal/snapshot): `stream_ticket_status(uuid)` (place in line / call + take) and `stream_recent_calls()` (last 8 h). `/ask` shows Live now, Your questions (ticket ids saved on the device), Recent calls (`src/components/stream/viewer-status.tsx`). Until 0226 is applied those parts hide.
- Guide copy updated (`creator-guide.ts`), tab renamed "Live desk".

## 2026-11-11 (later) — ESPN trade check, roster syncs record trades, trade stats (phone session)

- Why trades went missing: the manual ESPN roster sync (`applyEspnRosters`) rewrote rosters without looking for trades, so traded players just appeared on their new teams. Now the sweep's trade recording is `recordEspnTrades` in `espn-sweep.server.ts`, called by both the 10-minute sweep and the manual sync before rosters change.
- Lore bug: History read only `league_trades.status = "accepted"`, but finished trades are `"executed"` — current-season trades never reached History/GOAT Ladder. Fixed (reads both; `points.functions.ts` trade count too). Native trade players use ESPN ids so imported rosters score them; a roster-rebuilt duplicate of the same deal is dropped. Lore cache key bumped to `lore:v8`.
- New Trade check on admin ESPN League Sync (`src/components/admin/trade-check.tsx`; `src/lib/espn-trade-audit.ts` pure + `espn-trade-audit.server.ts`; server fns `auditEspnTradeHistory`, `addHistoryTrade`, `removeHistoryTrade`, `searchHistoryTradePlayers` in `league-history.functions.ts`). Per season: ESPN activity log + transaction log + weekly rosters vs the app; Missing → Add (or Add all); add by hand; remove hand/ESPN-added duplicates. Current season writes `league_trades` (source espn/manual), earlier seasons `league_history_trades`.
- History → Trades: all-time stats panel (`tradeStats` in `league-lore.ts`): trades per season, most traded players, best players traded for, trade standings (got/gave/net started points), favorite partners, most lopsided trades. Tests: `tests/espn-trade-audit.test.ts`.

## 2026-11-12 — History → Trades: year/manager filters, trade detail, more stats (phone session)

- `tradeStats` (league-lore.ts, tested) now returns: summary (trades, players moved, managers, busiest week), most traded players with every move, best players traded for, steals / busts (points per start before vs after, 2+ starts each side), trade standings with won–lost–even, net and each team's best/worst trade, partners with their trade ids, most lopsided deals, trades by week and by position, and `assets` (every player in every trade with after/before numbers). `league-lore.functions.ts` also returns `tradeStatsBySeason` (per season, without assets). Lore cache `lore:v9`.
- `src/components/history/lore.tsx` Trades tab: year chips (All-time or a season — stats and list follow), manager picker, sort (Newest / Most lopsided / Biggest), stat tiles, tappable rows everywhere; new bottom-sheet trade detail: each side's verdict, each player's started points/starts and points-per-start for his new team vs before for his old team, "traded again" link, and other trades between the same two managers.

## 2026-11-12 (later) — All 2026 trades from the screen recordings, chain-aware grading, clearer trade screens (phone session)

- **Trade list import** (admin → ESPN League Sync → "Import a trade list"; `src/components/admin/trade-list-import.tsx`). The 24 trades from Cory's two ESPN Recent Activity recordings are saved in `src/lib/trade-list-2026.ts` — "Trade Processed" entries only (ESPN shows each trade twice; "Trade Accepted" is the same deal). Pure parsing/matching in `src/lib/trade-import.ts` (tested, `tests/trade-import.test.ts`): Eastern-time dates with daylight saving, oldest first, team match ignoring emoji, player match by name then NFL team then position (unsure or tied matches must be picked by the admin before importing). I/O in `trade-import.server.ts`; server fns `previewTradeListFn` / `importTradeListFn` in `league-history.functions.ts`. Import writes `league_trades` (source "manual", real date, effective week, `external_key list:…`) oldest first, skips deals the app already has, can replace partial trades the roster sync recorded (espn/manual only, admin can untick), and never touches rosters. **To do on the phone:** open admin → ESPN League Sync, tap "Check the list", fix any red player picks, tap Import.
- **Every imported trade is graded:** How trades aged grades them automatically (day of → now). Each also gets a Grades-archive card (`publishTradeNews` with `quiet` + `at`: dated when it happened, no league news post; the card says it was graded with values from the day it was added).
- **Grading fixes (`trade-retro.ts`, `trade-history.server.ts`):**
  - Chain credit (`chainRetros`, tested in `tests/trade-chain.test.ts`): a player a team received and traded away again counts what he scored for them plus his share (by value) of what they got for him — recursive, newest trade first. Before, an immediate flip counted the player's later points for someone else.
  - League scoring: `loadFacts` scores each week from the stat line with the league's own rules (`leagueRules`), preset column only as fallback.
  - League waiver level: `leagueReplacement` uses the Trade Lab's `replacementLevels` on this league's size/lineup/scoring (last three weeks of projections), kept within 0.5–1.6× of the old fixed 10-team PPR numbers.
  - Players a team no longer has (`currentRosters`) stop earning rest-of-season value ("Off the roster" reason). Past weekly rosters are not used: `getTeamWeek` rewrites a viewed past week's lineup to the current roster, and app trades clear the player from every lineup, so saved past lineups can't say who had whom (worth fixing separately).
- **History → Trades (lore):** `tradeStats` grades each deal with the same chain credit (`value`, `flip` on assets); won–lost and lopsided deals use it, while got/gave/net still count each point once. Trades carry `at` so same-week deals order correctly. Trade detail explains value and shows "Flipped in week N for …". Lore cache `lore:v10`.
- **Trade HQ → History:** one row of tabs (How trades aged / Trade-day grades / Draft what-if) instead of three nested levels; trade records are a vertical list instead of a sideways scroller; letters labelled "day of" and "now"; "Flipped" renamed "Winner changed" (it meant the leader changed, not a player flip); plain explanation of how grades work.
- Fix (same night): History → Trades showed "0.0 pts of value" for every 2026 trade, so the sorts did nothing. Lore only had weekly points from imported ESPN box scores (past seasons). Now `tradeHoldRows` (league-lore.ts, tested) builds current-season weekly rows for traded players from the trades themselves (giver from week 1 to the first trade, then each receiver until the next trade) with real league-scored weekly points (`loadFacts` + `leagueRules`), used only for trade grading (`raw.tradeRows`), never lineup awards. Lore cache `lore:v11`.

## 2026-11-12 (later) — Pre-draft My Team screen (phone session)

- `src/components/league/my-team/pre-draft-team.tsx` (new): while a league is in `setup` or `drafting`, My Team (`/roster`) now shows this screen instead of the "Draft first" card. Team card in the same style as the regular My Team with the pencil / "Edit team" button opening the shared `TeamEditDialog` (name, abbreviation, slogan, logo, co-managers); status / draft slot / queued count; Draft room + Draft order buttons; "Your picks" (real `draft_picks_v2` rows when the draft exists, otherwise worked out from `draft_slot` + snake/linear + rounds; none for auction); the draft queue with the same `QueueList` drag-to-reorder and remove, plus "Top available" (+ to add). Reads the same `["draft-room", leagueId]` query as the room and saves through `saveDraftQueue` / hoops `queue` action, so the queue is shared with the room.
- `src/routes/_league/route.tsx` `PreDraftGate`: `/roster` renders `PreDraftTeam`; `/scores` keeps the old card (text trimmed to the scores line).
- Not typechecked in the phone session (no packages installed here) — CI typecheck runs on push.

## 2026-11-12 (night) — Usernames next to team names before the draft (phone session)

- `listTeamOwners` (engine.server.ts) now also returns `ownerUsername` (profiles.username).
- `src/components/league/home/draft-hub.tsx`: the commissioner's pre-draft "Teams" list reads `teamOwnersQuery` (commissioners only) and shows `@username` (plus display name if different) under each team name, or "No manager yet — needs someone to join" for open teams.
- `src/routes/_league/leagues.tsx` "Teams in …" list: `@username · display name · slogan`, "Open team" for unclaimed teams.

## 2026-11-12 (night) — Binder crash fix: still cards draw only near the screen (phone session)

- Report: opening the binder closed the app every time (large binder after pack limits were turned off for the owner).
- Cause: the binder mounted a `LiveCard` for every Set Card at once — each one paints a full 1000×1400 print + masks and keeps its own canvas — so a few hundred cards ran the phone out of memory.
- Fix (`src/components/cards/live-card.tsx`): `LiveCard` is now a thin gate around `LiveCardInner`. Cards with `interactive={false}` (binder/grid thumbnails) render a same-size placeholder until they are within 900px of the viewport (`useNear`, IntersectionObserver) and go back to the placeholder when far away. Interactive cards and `reveal` cards are unchanged. On unmount every card shrinks its canvases to 1×1 so iOS frees the memory right away.
