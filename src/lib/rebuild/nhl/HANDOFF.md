# Rebuild NHL — handoff notes

Written Dec 22, 2026, at the end of Part 1. Part 1 was the deep-thinking half (data, ratings, game engine,
money rules, value scale, multi-year balance). Part 2 is everything a person sees and the franchise layer
on top. Read this file, then `CLAUDE.md`, the root `AGENTS.md`, `src/lib/AGENTS.md` (the Rebuild entry is
long: read all of it) and `src/components/AGENTS.md` before touching anything.

Plan doc (the binding design): "BB Sports — Rebuild NHL Master Plan"
https://claude.ai/artifact/MBJaKiHAu8QMGA8imWLRNE

Branch: `claude/rebuild-nhl` (pushed). Nothing is merged to main. No shared file has been edited yet.

---

## 1. What is finished

| Piece | State |
| --- | --- |
| Plan doc (research, real 2026-27 rules, look, phases, risks) | Done |
| Data pack `public/rebuild-data/nhl.v1.json` from real data | Done, rebuildable |
| Ratings from stats through a formula (no hand-set rating anywhere) | Done |
| Game engine (20-second shifts, special teams, 3-on-3, shootout), tuned to the real league | Done |
| Season, standings and tiebreakers, playoffs (16 teams, best of 7) | Done |
| Cap, contracts, 23-man / 50-contract limits, waivers, IR / LTIR, buried cap | Done |
| Player market: asks, reasons for yes/no, re-signs, extensions, qualifying offers, arbitration, offer sheets, buyouts | Done (engine side) |
| Trades: one value scale shared with free agency, team modes, clauses, kept salary, reasons, computer-to-computer trades | Done (engine side) |
| Offseason as a stage machine: review → lottery → re-sign → draft → free agency → camp → next season | Done (engine side) |
| Draft: lottery by the real rules, classes (real top 50 for 2027, generated after), hidden truth with scouting reads | Done (engine side) |
| Development: hidden traits (Steady / Climber / Core / Franchise) and arcs (Early / On time / Late), aging, retirement | Done |
| Next-season schedule (84 games, 42 home) | Done |
| Multi-year balance (8 seasons, two leagues) | Done, see section 5 |
| Tests (`nhl.test.ts`, 21 tests) | Passing |

## 2. What is left, phase by phase

### Phase 4 — the franchise (not started)
- **People** (`people.ts`, to write): morale parts and reasons, role promises, trade requests. `HPlayer` already
  has `mo` (morale, 60 = fine), `tr` (trade request), `pr` (promise) and `judgeOffer` / `clauseBlock` already read
  `mo` and `tr`. `season.ts moodOf` feeds your team's mood into games. Nothing writes these yet.
- **Coaches**: grades and systems exist (`HCoach`, `season.ts coachMods`). There is no carousel: coaches never
  change. Add hiring/firing and a yearly carousel. Note in `coachMods`: grades count for half on purpose (they were
  measured from team results, which already reflect the players).
- **Owner**: goal from preseason strength, spending line, job security. `HSave.owner` is reserved.
- **Awards and records**: Hart, Art Ross, Rocket, Norris, Vezina, Calder, Selke, Jack Adams, Conn Smythe,
  All-Star teams. `HSave.awards` and `SeasonRecord.awards` are reserved. Career lines are already kept:
  `save.car[id]` (seasons in the save), `save.pre[id]` (real career before the save), `p.yrs` (last six for the card).
- **Assistant GM**: per-job switches. `offseason.ts assistStage` already does your team's work for a stage the way a
  computer team would, and `flow.ts advanceDay({ upkeepMine })` runs roster upkeep for you. `HSave.assist` is reserved.
- **Sim to my next decision / Key Nights**: not written. An 84-game season has to respect his time.
- **News wording**: `news.ts say()` picks between wordings by seed, but most stories have one wording today.

### Phase 5 — screens (not started)
- Nothing exists under `src/components/rebuild/nhl/`. No CSS. No store functions.
- **Storage**: NHL saves go in slots 300–302 of the existing IndexedDB (`bb-rebuild`, stores `saves` and `meta`,
  keyed by slot number). No storage upgrade. `season.ts` exports `NHL_SLOT0 = 300`, `NHL_SLOTS = 3`,
  `SAVE_VERSION = 1`. Write the NHL store functions beside football's `store.ts` pattern, in the nhl folder.
- **Start a save**: `flow.ts createFranchise(pack, { slot, team, seed, diff })`. Always use this, not `newSave`
  (it also builds the draft class and the rating baseline). Starts on the real date (day 84, Dec 22, 2026)
  with real results so far. A "start at the offseason" option is in the plan and is not built.
- **Game night**: `engine.ts HockeySim` is resumable by period: `setPlan(side, BenchPlan)` then `playPeriod()`,
  then `overtime()`. `BenchPlan` = ride / pace / pull the goalie / swap goalie / match lines. Save each plan to
  `save.call[gameId]` before the period is played (that is the anti-reroll; games are seeded
  `mixSeed(save.seed, game.id)`). `season.ts playGame` already replays `save.call`.
- **Screens in the plan**: front screen, Hub, Line sheet, Roster (NHL / AHL / prospects), Cap desk, Trade desk,
  Free agents and waivers, League (standings, leaders, schedule, news, awards, bracket), Player sheet,
  Offseason flow, Game view (box score, watch, coach).
- **The look**: "ice level". Boards and kick plate header, blue-red-blue line rule, faceoff-dot section marker,
  penalty-box clock countdowns, rafters banners. The only curve is the rink corner. CSS prefix `.nh-`.
- **Shared files, done last, after pulling the latest main**: `src/routes/rebuild.index.tsx`,
  `src/routes/rebuild.$slot.tsx` (slot ≥ 300 → NHL), `src/styles.css` (one `.nh-` block at the end), and log
  entries at the end of `src/lib/AGENTS.md` and `src/components/AGENTS.md`. Look at how `claude/rebuild-nba`
  wires into the same routes first. `src/components/AGENTS.md` has not been read in full yet: read it.
- **Data credit in the app**: `pack.credit` ("Rosters, schedule and results: NHL public feed. Stats:
  SportsDataverse. Contracts: CapWages.").

### Verify and finish (not started)
- All tests, type check, CI green, every screen opened at phone size. Then merge, then remind him to Publish
  in Lovable.

## 3. Every file and what it does

`src/lib/rebuild/nhl/` (all pure and seeded; no clock, no `Math.random`):

| File | What it does |
| --- | --- |
| `types.ts` | Shapes: `HPlayer`, `HContract` (`cap[]` and `sal[]` per season from `s`), `HTeam`, `HGame`, `HPick`, `HCoach`, `HStat`. Money is in $K. A season is named by its ending year (2027 = 2026-27). |
| `rules.ts` | Every league number as data: cap and floor by season, minimum and maximum salary, entry-level terms, qualifying offers, offer-sheet tiers, arbitration, buyouts, waiver exemption table, lottery odds, roster limits, season dates. `RULE_TEXT` = the plain-language lines to show on screen. |
| `ratings.ts` | `overallOf`, `fitAttrs`, `rankToOvr` curves, roles, `offOf` / `defOf` / `goalieOf`, `shotTend` (shot volume by danger, fit to real data), `tendFor`. |
| `pack.ts` | The pack's shape, `NHL_PACK_VERSION`, `nhlPackUrl()`. |
| `lines.ts` | Line sheet (`Lines`), ice-time shares, `autoLines`, `repairLines`, `lineProblems`, chemistry (`lineChem`, `pairChem` return labelled parts). |
| `engine.ts` | The game. `TUNE` holds every tuning number. `HockeySim` (resumable), `simGame`, `Box`, `BenchPlan`. |
| `traits.ts` | Hidden development traits and arcs, what scouting has revealed (`traitRead`, `potentialRead`), "Calling Card" and "Big Stage" abilities, `credit()`. |
| `office.ts` | Contracts and the cap sheet (`capSheet`, `dailyBooks`, `chargeDay`), waivers, send down / call up / IR, `aiUpkeep` (daily roster upkeep), `makeFiller`. |
| `season.ts` | The save (`HSave`), `newSave`, calendar, `standings`, `playoffField`, playing and booking games, injuries, playoffs. |
| `news.ts` | `pushNews`, `say` (seeded wording), `note`. |
| `flow.ts` | `createFranchise` and `advanceDay` (one day of the league: waivers, upkeep, computer trades, scouting, games, healing, cap charge, playoffs, then `beginOffseason`). |
| `realism.ts` | `measure` (league numbers of a save), `NHL_BANDS`, `compare` against `pack.targets`, `resetSeason`, `simRegularSeason`. |
| `market.ts` | `worth` (pay by rating, the shared value basis), `heatOf`, `askOf`, `judgeOffer` (returns the player's reason), `signPlayer`, `qualifyingFor`, `arbAward`, `sheetPicks`, `buyoutOf` / `doBuyout`, `freeAgents`, `faRound` (computer teams bid). |
| `trade.ts` | `playerValue`, `pickValue`, `assetValue`, `teamMode`, `hardBlocks` (rules that stop a trade), `evaluate` (answer with reasons), `executeTrade`, `whatWouldItTake`, `shopPlayer`, `aiTrades`. |
| `progress.ts` | `wrapPlayers` (season onto the card, retirements), `runCamp` (a summer of development and aging), `leagueNorm` and `anchorLeague` (keeps ratings from drifting). |
| `draft.ts` | `makeClass`, `scoutWeek`, `setDraftOrder` (lottery), `board`, `onClock`, `makePick`, `simDraft`, `teamView`, `aiChoice`, `addFuturePicks`, `lotteryTable`. |
| `schedule.ts` | `buildSchedule` (84 games), `datesFor`. |
| `offseason.ts` | The stage machine: `beginOffseason`, `nextStage`, `stageBlocks`, `assistStage`, `autoOffseason`, `startSeason`; your decisions: `pendingOf`, `qualify`, `signEntry`, `offerSheet`, `answerSheet`, `fileArb`, `answerArb`, `marketDay`; computer teams: `aiResign`, `aiEntry`, `fixCap`. |
| `nhl.test.ts` | 21 tests (see section 6). |

`scripts/rebuild-data/`:

| File | What it does |
| --- | --- |
| `nhl-fetch.sh` | Downloads the raw data into a folder outside the repo. `scripts/rebuild-data/nhl-fetch.sh <raw-dir> 2027` |
| `nhl-ids.py` | Ties each CapWages player to his league id (team + birth date, never name alone). |
| `nhl-prospects-2027.txt` | Top 50 of the 2027 draft class (public ranking, credited in the file). Ratings are the app's. |
| `nhl-build.ts` | Builds the pack. `bun scripts/rebuild-data/nhl-build.ts <raw-dir> public/rebuild-data/nhl.v1.json` |
| `nhl-realism.ts` | Realism check from the command line, with trial `TUNE` overrides. |
| `nhl-years.ts` | Multi-year balance run with a per-season report. |

Raw data is not in the repo. On the machine Part 1 ran on it was at `/home/claude/nhl-raw`; re-run the fetch
script to get it again. The pack itself is committed, so nothing in Part 2 needs the raw data.

## 4. How the pieces fit (the things that are easy to break)

- **One value basis.** `market.ts worth(ovr, pos, season, heat)` is what a rating is paid. Free-agent asks,
  arbitration, computer bids, the "bad contract" test in `fixCap` and the contract surplus inside
  `trade.ts playerValue` all call it. Change pay in one place only.
- **Market heat.** `save.market.heat` multiplies `worth`. `startSeason` moves it once a year toward league
  payroll = 93% of the cap at camp (rises with injuries in season). It keeps payroll tracking a cap that grows
  5% a year. Don't remove it: without it payroll fell to 82% of the cap and the cap stopped mattering.
- **The rating anchor.** `progress.ts anchorLeague` pulls each rank halfway back to where that rank sat in
  the starting league (`save.norm`). It is why star counts hold. Never remove it.
- **Shot volume belongs to the player.** `td.s` moves only with how dangerous he has become (`reTend`).
  Blending it toward a formula each year flattened the stars (found and fixed).
- **Generated players are shaped like real ones** (`draft.ts shapeAttrs`: defense a little ahead of offense,
  size near overall). The earlier shape made league scoring creep up 3% in seven years.
- **Teams with cap room bid harder, and several bidders raise the price** (`faRound`). Without this weak
  teams sat on room, strong teams kept everything and the standings spread too far.
- **Computer teams stay legal.** In season: `flow.ts` runs `fixCap` every third day, and `aiUpkeep` calls up
  the best player who fits. At camp: `legalize` loops cap → upkeep → floor → 23-man, twice across the league.
  `fixGoalie` makes sure nobody starts a season without a number one goalie.
- **Expired deals.** At `beginOffseason` a finished contract becomes `p.xp = [last salary, "U" | "R"]` and
  `p.k` is removed. A qualifying offer is `p.qo`. A qualified player counts toward the 50.
- **In the offseason `save.season` is already the new season.** `off.ended` is the one that just finished.
  `save.stats` still holds the finished season until `startSeason` (camp development reads games played).
- **Seeds.** Every roll has its own stream (`mixSeed(save.seed, "<what>:<season>:<id>")`), so the same save
  always plays out the same way.

## 5. Tuning numbers and the targets they hit

Real targets are measured from real 2025-26 and 2026-27 games into `pack.targets` by `nhl-build.ts`
(not remembered numbers). Bands are in `realism.ts NHL_BANDS`.

Engine values (`engine.ts TUNE`): shot 0.1345, kOff 0.014, kDef 0.011, sh 0.0895, dShot 0.52, kSht 0.11,
elite 0.006, aPow 3.4, lift 0.45, kPas 0.24, kGoalie 0.19, rebound 0.07, ppShot 0.275, ppSh 0.112,
pen 0.0225, a1 0.935, a2 0.81, a1pp 0.975, a2pp 0.905, home 1.022, chase 0.1, night 0.125, hits 20.0,
blocks 14.7. Injury risk per game is 0.0135 × ice-time factor (`season.ts rollInjuries`).

| Measure | Real | Season 1, real rosters (4-season average) | Evolved leagues (range of four 7-season averages) |
| --- | --- | --- | --- |
| Goals per team per game | 3.05 | 3.01 | 3.06 to 3.08 |
| Shots per team per game | 28.1 | 28.4 | 28.7 |
| Save percentage | .891 | .894 | .893 |
| Power-play success | .220 | .218 | .214 to .218 |
| Power plays per team per game | 2.97 | 2.99 | 2.98 to 3.02 |
| Penalty minutes per team per game | 8.3 | 8.3 | 8.2 to 8.3 |
| Hits per team per game | 21.0 | 21.1 | 21.0 to 21.1 |
| Blocked shots per team per game | 14.7 | 15.0 | 15.0 to 15.1 |
| Assists per goal | 1.69 | 1.71 | 1.71 |
| 50-goal scorers | 1.5 | 1.0 | 0.4 to 1.7 |
| 40-goal scorers | 11.5 | 15.3 | 13.4 to 15.4 |
| 100-point scorers | 7.0 | 8.8 | 4.4 to 5.6 |
| Scoring leader's points | 130 | 121 | **109 to 116** (band starts at 114) |
| Goal leader's goals | 53 | 53 | 50 to 55 |
| Spread of standings points (SD) | 13.8 | 16.4 | 13.6 to 14.7 |
| Best team's points | 119 | 123 | 118 to 120 |
| Worst team's points | 55 | 58 | **57 to 65** (band ends at 64) |
| Games decided after regulation | .228 | .222 | .206 to .216 |
| Shutouts in a season | 131 | 128 | 122 to 127 |

Season one: all 19 inside their bands. Evolved leagues (two leagues, each run twice during the last fixes, seven
fully simulated seasons each): 17 of 19 were inside their bands in every run. The scoring leader was under its
band in 2 of the 4 runs and the last-place team over its band in 1 of 4. Single seasons are noisier: most miss
1 to 4 numbers, nearly always a season-extreme one (scoring leader, last-place team, standings spread, 100-point
count). The game-level numbers (the first nine rows) never missed in any single season.

A legality check over 8 leagues (6 for four seasons, 2 for eight) found no team over the cap, under the floor,
over 23 players, over 50 contracts, short a goalie, or playing an unsigned player.

Balance over eight seasons (seeds 4242 and 99, `nhl-years.ts`):

| Check | Start | Seasons 2 to 8 |
| --- | --- | --- |
| Players rated 85+ on NHL rosters | 147 | 149 to 165 |
| Players rated 80+ | 316 | 307 to 331 |
| Players rated 90+ | 51 | 50 to 64 |
| Teams over the cap on opening night | n/a | 0 every season |
| Teams over the cap across a season (after long-term injury room) | n/a | 0 every season |
| Teams under the floor | 0 | 0 every season |
| NHL roster size | 20 to 23 | 22 to 23 |
| Contracts per team | 41 to 49 | 37 to 50 (a guard at camp releases the weakest AHL player past 50) |
| League payroll at camp, share of cap | 96.6% (with injured players) | 88% to 95% |
| Players in the save | 2,389 | 2,470 to 2,615 (steady) |
| Market heat | 1.00 | 1.02 rising to 1.16 to 1.18 |
| Computer trades per season | n/a | 18 to 29 |

Other tuned values: pay by rating `market.ts WORTH` (fit to real opening-roster cap hits by rating);
aging `progress.ts` (growth share 1.4/years-left to age 21, 1.2 after; decline 0.3 + 0.22 per year past
the peak; peaks `traits.ts PEAK` F 25–30, D 26–31, G 27–33); draft `draft.ts nowAt` / `ceilingAt`
(a first pick is about 79 today with a 93 ceiling; pick 32 is about 60 / 81).

## 6. Commands

| What | Command |
| --- | --- |
| Type check (whole repo) | `bun run typecheck` |
| NHL tests only (about 75 seconds here; faster on CI) | `bunx vitest run src/lib/rebuild/nhl` |
| All tests | `bunx vitest run` |
| Realism check, 4 seasons | `bun scripts/rebuild-data/nhl-realism.ts 4` |
| Trial a tuning change without saving it | `bun scripts/rebuild-data/nhl-realism.ts 4 '{"shot":0.136}'` |
| Multi-year balance, 8 seasons | `bun scripts/rebuild-data/nhl-years.ts 8 4242` (about 2.5 minutes) |
| Rebuild the pack | `bun scripts/rebuild-data/nhl-build.ts <raw-dir> public/rebuild-data/nhl.v1.json` |

What the tests cover: legal starting rosters and unique ids; overall follows the attributes; trait shares;
a game is identical for the same seed; the box score agrees with itself over 40 games; the better team wins
more; lines have no holes; the 2026-27 rule numbers; the 84-game schedule (42 home, never three days running);
cap sheet and daily charge; waivers on send-down; buyout math; pay rises with rating and with the cap; a player
gives a reason when he says no; trade values, a refused lopsided trade with reasons, a named price that is then
accepted, deadline and kept-salary blocks; lottery and a full seven-round draft; realism bands over two seasons;
three seasons on autopilot with every team legal and star counts steady; one offseason played by hand through
every stage.

Notes on running tests and one rule that looks like a bug but is not:
- CI on GitHub is started by hand (it shows as `workflow_dispatch`): `gh workflow run CI --ref claude/rebuild-nhl`,
  then `gh run list --branch claude/rebuild-nhl`.
- On the slow two-core machine Part 1 ran on, two football tests in `src/lib/rebuild/play/play.test.ts` time out
  (their own 60-second and 5-second limits). They are not NHL files, nothing in them or near them was changed, and
  they pass on CI. Don't "fix" them from this branch.
- A forced signing (`signPlayer(..., { force: true })`) skips the cap check on purpose: computer teams, arbitration
  awards and matched offer sheets book the deal and the team then has to get legal before opening night.

After any change to `engine.ts`, `progress.ts`, `market.ts`, `offseason.ts`, `draft.ts` or `office.ts`,
run the tests and one `nhl-years.ts` run. Retune against the numbers, never by feel.

## 7. Standing rules from Cory (all still in force)

**Stay out of the way**
- Own branch `claude/rebuild-nhl`. Own folders `src/lib/rebuild/nhl/` and `src/components/rebuild/nhl/`.
  Own data file `public/rebuild-data/nhl.v1.json`. Own scripts `scripts/rebuild-data/nhl-*`. CSS classes `.nh-*`.
  Save slots 300+ in the same device storage, no storage upgrade.
- Don't edit football, NBA or MLB files. NBA is on `claude/rebuild-nba` (`.nb-*`, slots 100+). MLB may be on
  `claude/rebuild-mlb` (`.mb-*`, slots 200+).
- The few shared files get small additions only, done last, after pulling the latest main.
- No new route files. Build inside the existing `/rebuild` routes.

**The bar**
- Better than the football version and level with NBA. Same concept, its own identity.
- Ratings come from real stats through a formula. Never hand-set a rating: change the formula.
- Match players by ID, never by name.
- Right out of the box, no sliders. Prove it against real league numbers and show nothing drifts over 10+ seasons.
- Real rules, explained in plain words on screen (`RULE_TEXT`).
- Computer teams give reasons for what they do (`evaluate().reasons`, `judgeOffer().why`, trade `why` lines).
- People change decisions: morale, roles, line chemistry, owner, coaches.
- 84 games has to respect his time: sim to the next decision, flag the games worth watching.
- Hidden development traits not tied to overall, with hockey's own names.
- Its own look. Shared style: team colors as structure, scoreboard numbers, open sections, hairline lists,
  square rating plates, one main action per screen. Semantic color tokens only (never `text-white`, `bg-[#...]`).
- Phone first. Check every screen at phone size. No cut-off text, no dead ends.
- Copy is plain and direct. No filler, no corny lines, no cash / betting / casino words, never his name in the app.

**How to work**
- He is not a developer and works from his phone: plain language, full detailed summaries.
- Message him at the start and end of each piece with what was done and found. Don't go quiet for long.
- Ask scope questions in the chat, never inside a doc.
- Files sent to him go one per message, no zips.
- Before merging: all tests, type check, CI green, every screen opened at phone size. Never commit or push
  behind a test you didn't check. Merge to main only when everything passes, then remind him to Publish in Lovable.
- Keep it limited to people who already have Rebuild access (`useRebuildAccess()`: site admin + `beta` role;
  admin-only tools check `isSiteAdmin`). No public launch, no launch pop-up.
- Do NOT add it to `RECENT_HIGHLIGHTS` (Discord auto-posts read that). This overrides the general note in CLAUDE.md.
- Never edit auto-generated files (`src/routeTree.gen.ts`, the supabase client/types files, `.env`).
- `createFileRoute("/path")` takes a plain string, never a cast.
- Server code runs on Cloudflare Workers (no Node-only code). Everything in this folder is client-side and pure.
- Any new database table needs a Drizzle migration with RLS, policies and grants. (None so far: saves are on the device.)
- Secrets never go in code, logs or chat. Nothing on a timer may call a paid API.
- Update the privacy and terms pages if data goes somewhere new. (Nothing leaves the device so far.)
- Log what changed at the end of `src/lib/AGENTS.md` and `src/components/AGENTS.md` (not done yet: do it with
  the shared-file additions at the end).
- Use `askConfirm`, never `window.confirm`. Desktop layout only through the `desk:` variant.
- At the end give him: what changed, what couldn't be verified, and what to improve next.

## 8. Known gaps (honest list)

**League numbers**
- **Scoring leader** averages 109 to 116 points in later seasons and 121 in season one (real 130). The band starts
  at 114, so this one is at or under its edge, and about half of single seasons fall under it. Raising `elite`,
  `lift` or `aPow` did not move it without pushing 40-goal counts too high. The cause was not found. Ruled out:
  ratings at the top (unchanged), ice time, how stars are spread across teams, coach grades.
- **Last-place team** averages 57 to 65 points (real 55), and single seasons swing from 44 to 75. Real last-place
  teams are usually bad on purpose; computer teams here always try. A "let go when out of the race" effect was
  tried and removed because it spread season-one standings too far.
- **Standings spread in season one** is 16.4 (real 13.8), inside the band at its high edge. Later seasons average 14.
- **40-goal scorers** run 13 to 15 (real 11.5), with single seasons up to 19. One season had a 66-goal scorer.
- **100-point scorers** swing a lot season to season (1 to 13 in single seasons; about 5 on average, real 7).

**League shape over time**
- **Players aged 32 and over** on NHL rosters fall from 193 to about 120 to 130 by year 8. Slower decline, fewer
  retirements and a veteran lean in roster choice did not stop it. Average age goes 27.9 → 27.2.
- **League payroll** sits at 88% to 95% of the cap at camp (real teams are closer to 96% with injured players counted).

**Rules written in `RULE_TEXT` but not enforced in code**
- The playoff cap (20 dressed players under the cap).
- The 90-player reserve list (`RESERVE_MAX` is defined and unused).
- The seven-day matching window on offer sheets: the answer is immediate.
- The 35-and-over contract flag (`o35`) is set and nothing reads it.
- Salary is level across a deal for app-made contracts (no front-loading, no signing bonuses).
- Group 6 free agency (25 and older with few games) is not modelled.

**Behaviour not built**
- Computer teams never sign a free agent during the season (they call up or create a depth player).
- Computer teams don't trade with each other in the offseason except cap moves and goalie fixes.
- Computer teams never make an offer sheet on another computer team's player.
- Injuries are only "Upper body" / "Lower body".
- A "start at the offseason" option for a new save.
- The realism check screen for the site admin (the function is `realism.ts compare`).

**Never verified**
- Nothing has been run in a browser. Engine speed in the phone's browser is unmeasured (a season takes about
  5 seconds on the build machine; a full offseason about 8).
- Save size in IndexedDB is unmeasured (about 2,550 players plus stats; the pack is 1.9 MB).
- 33 CapWages players could not be tied to a league id and are not in the pack; 3 contracts are app-made.
- MoneyPuck (license), the league's stats REST feed (refused requests) and vidIQ (no credits until Jan 15) were not used.
