# Six new Scores sports: WNBA, College Baseball, NASCAR, F1, Golf, Tennis

All six go in this build, inside Scores only (no fantasy for them yet; Yahoo-style NASCAR fantasy stays on the later list).

## Sport picker
- Smaller pills on a fixed 3-wide grid, so 15 sports sit in 5 tidy rows with no sideways scrolling. Each pill: small sport icon + short label + live-count dot.
- Default order (users can still reorder in Scores settings; existing saved orders keep their choices and new sports are slotted in using this default):

```text
NFL     NBA     MLB
NHL     Soccer  UFC
CFB     CBB     CBSB
NASCAR  F1      Golf
WNBA    WCBB    Tennis
```
- College baseball label: **CBSB** with a baseball icon (CBB stays men's college basketball with a basketball icon). Full name "College Baseball" shows in headers and settings.
- Picker only pre-loads live counts for the sports visible/likely in season, so adding 6 sports doesn't slow Scores down.

## Ball sports (reuse existing engines)
- **WNBA**: everything NBA has: scoreboard, game page (Feed / Game / away / home tabs), rich play cards with shot distance and event-relevant stat lines, substitutions strip, shot chart, box score with Starters/Bench, BB Score, standings, leaders, player profiles, Matchups, alerts, follow, news, postseason bracket, pregame-ready.
- **College Baseball**: everything MLB has: diamond/base runners, count, pitch-by-pitch feed, R/H/E linescore, batting/pitching box scores, Top 25 filter and conferences like other college sports, College World Series bracket.

## Event sports (new layouts, same core features)
Every one gets: schedule/date picker, live pulse refresh, follow + alerts, news feed, search, standings/points tables, athlete profiles, pregame-ready countdown, and a share graphic.

- **NASCAR (Cup, Xfinity, Truck switch)**: live running order with lap/total, flag state, interval to leader, laps led, positions gained/lost, manufacturer and car number; stage results; caution/lead-change log as the live feed; driver points standings; race recap.
- **F1**: session switcher (practice, qualifying, sprint, race); live order with gaps/intervals, tyre compound and age, pit stops, fastest lap, DNFs; lap-by-lap feed (overtakes, pits, safety car, flags); driver and constructor standings; circuit info.
- **Golf (PGA, LPGA, majors)**: live leaderboard with position, to-par, today, thru, movement arrows; tee times and groupings; tap a player for hole-by-hole scorecard; feed of birdies/eagles/lead changes; cut line, round switcher; course info.
- **Tennis (ATP, WTA, Slams)**: draw and order of play by court; live set/game/point score with server dot and tiebreaks; point-by-point/game-by-game feed; match stats (aces, double faults, break points, first-serve %); seeds, flags, rankings; tournament bracket.

Where a feed is thin, fill with real relevant data (never invented): e.g. golf course/hole difficulty, tennis head-to-head and recent form, F1 tyre strategy and weather, NASCAR track type and past winners. Gaps are labelled "not available" rather than guessed.

## Technical details
- `src/lib/sports-config.ts`: add `wnba`, `ncaabsb` (college-baseball), `nascar`, `f1`, `golf`, `tennis` with ESPN paths; competition keys reuse the soccer pattern (NASCAR series, golf tour, tennis tour) via `normalizeCompetition`.
- WNBA plugs into the hoops branches (`isHoops`), college baseball into MLB branches plus `isCollege`; audit `sport === "mlb"`/`"nba"` checks across live components and server so they become helper checks.
- New `src/lib/racing.server.ts`, `golf.server.ts`, `tennis.server.ts` (modelled on `ufc.server.ts`) using ESPN racing/golf/tennis scoreboard + summary feeds, NASCAR public live telemetry for running order, and OpenF1 public API for F1 timing/tyres/pits. Stored in `sport_games` with event-style rows; per-event detail cached like UFC notes.
- New UI: `racing-live.tsx`, `golf-leaderboard.tsx`, `tennis-match.tsx` rendered by the existing game page when sport is an event sport; `sport-glyph.tsx` gets new icons.
- `refresh-scores` hook covers new keys with staggered slow work and per-host brake; heartbeat (`pingScoreGame`) works for event pages.
- Live Activity contract adds the new sports.
- Picker in `live.index.tsx`: grid layout, default order constant, merge of saved order; lazy live-count warming.
- Tests: default order + saved-order merge, CBSB/CBB label mapping, racing/golf/tennis feed parsers on sample payloads.
- Verify each sport renders on Scores and a game/event page via Playwright at phone size.
