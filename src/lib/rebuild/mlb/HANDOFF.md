# Rebuild MLB — working notes

Written December 22, 2026. Part 1 (rules and math) and Part 2 (screens, plan phases 0-5) are both built.
Sections 2-3 below were the hand-off between them and are kept for the map of what each screen calls. Read
this before touching anything, then `CLAUDE.md` and every
`AGENTS.md` (root, `src/lib`, `src/components`), which are binding.

- Branch: `claude/rebuild-mlb` (from `main` at `bbfcc9c`). Merged to `main` once all checks passed.
- Plan doc (the full design, research, real rules, the look): "BB Sports — Rebuild MLB Master Plan",
  https://claude.ai/artifact/1FoetWwooYJQSy8biDXgSw
- Shared files touched, small additions only: `routes/rebuild.index.tsx` (Football / Baseball switch),
  `routes/rebuild.$slot.tsx` (slots "m0"-"m2" render baseball), the `.mb-*` block in `styles.css`, the two
  `AGENTS.md` logs. No football/NBA/NHL file, no migration, no server code.

## 0. What Part 2 added

Screens in `src/components/rebuild/mlb/`: `mlb-door` (saves, new franchise, admin realism check),
`mlb-franchise` (shell, tabs, sheets), `mlb-home` (board header, next decision, offers, bracket, race, owner,
assistant), `mlb-winter` (one screen per winter stop), `mlb-team` (diamond, order, pitching, roster,
clubhouse), `mlb-farm` (ladder, draft), `mlb-office` (payroll, trades, free agents, contracts), `mlb-league`,
`mlb-player`, `mlb-game` (box score, watch, manage), `mlb-ui` (the kit), `use-mlb-save`. Rules side:
`store.ts` (slots 200-202), `view.ts` (formats, play sentences, leaders), and in `flow.ts` `rosterProblem`,
`stopHere`, `lateAsk`, `signNow`.

Changes to the numbers since Part 1: growth is measured on an overall with no floor (`rawOvr`; the plain one
stops at 30 and sent low minor leaguers up 30 points in a winter) and capped at `DEV.leap 11`; draft and
international players start 19-43 points under their ceiling; `FA.floor 0.65`, `FA.first 1.07` (first-winter
budgets, and a club already over the tax line has budgeted for its bill). Twenty sim seasons since: win spread
averages about 9.7, stars steady at 13-15 / 31-33 / 77-87, no good free agent unsigned.

MLB serves a blue home plate instead of a photo for locked-out players; `Face` spots it by its size and shows
initials, so photos return by themselves.

---

## 1. Standing rules from Cory (all of them still apply)

**Stay out of the way**
- Own branch `claude/rebuild-mlb`. Own folders `src/lib/rebuild/mlb/` and `src/components/rebuild/mlb/`.
  Own data file `public/rebuild-data/mlb.v1.json`. Own scripts `scripts/rebuild-data/mlb-*`. CSS classes
  `.mb-*`. Save slots 200+ in the same device storage (IndexedDB `bb-rebuild`, no storage upgrade).
- Don't edit football, NBA (`nba/`, `.nb-*`, slots 100+, branch `claude/rebuild-nba`) or NHL (`nhl/`,
  `.nh-*`, slots 300+, branch `claude/rebuild-nhl`) files.
- The few shared files (`src/routes/rebuild.index.tsx`, `src/routes/rebuild.$slot.tsx`, `src/styles.css`,
  the `AGENTS.md` files) get small additions only, done last, after pulling the latest `main`.
- No new route files. Build inside the existing `/rebuild` routes (slot ≥ 200 renders the MLB screens).

**The bar**
- Better than the football version, level with NBA. Same concept, its own identity.
- Ratings come from real stats through a formula. Never hand-set a rating: change the formula.
- Real rosters, real contracts where public, real schedule. Match players by ID, never by name.
- Right out of the box, no sliders needed. League numbers are tested against real MLB and must not drift
  over many seasons.
- Real rules, explained in plain words on the screen where they matter (the text is already written:
  `STAGE_RULE` in `offseason.ts`, reasons returned by every rule function).
- Computer clubs give reasons. People change decisions (morale, roles, owner, coaches).
- 162 games has to respect his time: sim to the next decision, flag the games worth watching.
- Hidden development traits, baseball's own names (Steady / Helium / Impact / Franchise; Calling Card and
  Big Stage abilities). Don't copy another game's.
- Its own look: "the scoreboard in center field" (football is "the facility wall", NBA "the arena floor
  at night"). Keep the shared style: team colors as structure, scoreboard numbers, open sections, hairline
  lists, square rating plates, one main action per screen. Semantic color tokens only.
- Phone first. Check every screen at phone size. No cut-off text. No dead ends.
- Copy is plain and direct. No filler, no corny lines, no cash/betting/casino words, never Cory's name in
  the app.

**How to work**
- Message Cory at the start and end of each phase with what was done and found. Don't go quiet.
- He is not a developer and works from his phone: plain language, full detailed summaries, files sent one
  per message (no zips). Ask scope questions in the chat, never inside a doc. He said "you have
  permissions for whatever, don't ask" and "do all tasks in one pass", so make reasonable choices, say
  what you chose, keep going.
- Before merging: all tests, type check, CI green, and every screen opened at phone size. Never commit or
  push behind a test you didn't check. Merge to `main` only when everything passes, then remind him to
  Publish in Lovable.
- Keep it limited to people who already have Rebuild access (`useRebuildAccess()` in `@/lib/rebuild-flag`,
  used by `RebuildShell`). No public launch, no launch pop-up, and do NOT add it to `RECENT_HIGHLIGHTS`
  (Discord auto-posts read that).
- Never edit auto-generated files. Server code runs on Cloudflare Workers (no Node-only code). Any new
  database table needs a Drizzle migration with RLS, policies and grants. Secrets never go in code, logs
  or chat. Nothing on a timer may call a paid API. Update the privacy/terms pages if data goes somewhere
  new. (Part 1 added no table, no server code and sends no data anywhere.)
- At the very end, log what changed at the end of `src/lib/AGENTS.md` and `src/components/AGENTS.md`, and
  give Cory: what changed, what you couldn't verify, and what to improve next.

---

## 2. What is finished (Part 1)

| Piece | State |
| --- | --- |
| Data pack from real sources, by MLB player id | Done. 2,927 players, 30 clubs, real 2027 schedule |
| Ratings from stats by formula | Done |
| Game engine, plate appearance by plate appearance, seeded | Done, tuned to real MLB |
| Roster rules (26/28, 40-man, options, DFA, waivers, IL, service time, Rule 5 stay) | Done |
| 162-game season, standings, 12-team October | Done |
| Managing a game (pause, answer, replay; anti-reroll) | Engine side done |
| Money (payroll, luxury tax, arbitration, Super Two, deferred deals) | Done |
| One value scale for trades and free agency | Done |
| Trade desk (verdict with reasons, hard blocks, what would it take, shop a player, AI trades) | Done |
| The winter as a stage machine | Done, autopilot and manual paths |
| July draft (lottery, slots, bonus pools, compensation picks), international signing day | Done |
| Player growth with hidden traits, aging, retirements, farm stat lines | Done |
| Multi-year balance (two 7–10 year runs) | Done, see section 5 |
| Owner, Trust, promises, managers, awards (`people.ts`) | Written and running in the autopilot; only lightly tested. Treat as a first version |

**Not started (Part 2):** every screen, the save store and hooks, the CSS, the hookup into the shared
routes, the phone-size check, AGENTS.md log, merge.

---

## 3. What is left, phase by phase

**Phase 4 — screens** (`src/components/rebuild/mlb/`, `.mb-*` CSS)
1. Store: IndexedDB `bb-rebuild` v1, stores `saves` / `meta`, keyed by slot, slots 200–202
   (`MLB_SLOT0`, `MLB_SLOTS` in `season.ts`). Copy the pattern from `src/lib/rebuild/store.ts`; do not
   bump the database version. Saves are plain data (`MlbSave`, `MLB_SAVE_VERSION = 1`).
2. Shell: reuse the access gate (`RebuildShell` / `useRebuildAccess`). Load the pack with `loadMlbPack()`.
3. New franchise: pick a club, difficulty (`casual | realistic | shark | sandbox`), firing on/off.
   `newSave(pack, team, slot, seed, settings)` then `ensureWinter(save)`. The plan also offers "start on
   Opening Day": `simWinter(save)` right away.
4. Hub: one main action. In season: "Sim to my next decision" = `simToDecision(save, { stopAtGame: 60 })`;
   list `decisions(save)`; today's game with `gameInterest(save, g)`. In winter: the current stop
   (`stageOf`, `STAGE_NAME`, `STAGE_RULE`), `blocker(save)` text, and `advanceWinter(save)`.
5. Team: the manager's card (`save.cards[team]`: `vr`, `vl`, `rot`, `pen`, `hand`; `cardProblems`,
   `refreshCard`), roster desk (`optionDown`, `recall`, `selectContract`, `designate`, `placeOnIL`,
   `activateIL`, `release`; each returns `{ ok, why }` in plain words), farm ladder by level
   (`LEVEL_NAME`), waiver claims (`save.claims`).
6. Office: payroll bar (`payrollOf`, `commitments`), trade desk (`evaluate`, `hardBlocks`,
   `whatWouldItTake`, `shopPlayer`, `executeTrade`, `teamMode`, `save.offersIn`), free agents
   (`freeAgents`, `marketAsk`, `makeOffer`, `pullOffer`, `faReply`, `faBar`), extensions
   (`extensionAsk`, `extend`).
7. League: standings (`divisionOrder`, `seedsOf`, `gamesBack`), schedule, leaders (from `save.bat` /
   `save.pit`), award races (`awardRaces`), news (`save.news`), history (`save.history`).
8. Player sheet: ratings, contract, `traitRead` / `traitText` / `ceilingRead` (never show `p.dev` or the
   hidden ceiling directly outside Sandbox), `cardOf`, `hasBigStage`, past seasons (`p.yrs`), Trust
   (`trustOf`, `TRUST_WORD`).
9. Game: box score (`save.box`), Watch (play list from `log: true`), Manage (`openManaged`,
   `BallGame.step()` returns an `Ask`; answers are saved in `save.call` before the pitch;
   `finishManaged`). Answer protocol is in section 4 under `engine.ts`.
10. Winter stops: one screen per `Stage`, driven by `save.winter` (`Winter` in `offseason.ts`): `optsMine`,
    `qoMine`, `protectMine`, `tenderMine`, `r5Mine` + `rule5Pool`, `lottery`, free-agency weeks, `intlClass`
    + `signIntlPlayer` + `intlLeft`, arbitration list, spring (cut to 26), manager choice
    (`winter.mgrs`, `hireManager`, `habitLines`), fired → `takeJob`.
11. Draft day (July, at the All-Star break): `draftDue`, `onTheClock`, `myNextPick`, `draftClass`,
    `boardValue`, `canDraft` (reason when the bonus pool can't cover him), `draftPlayer`, `runDraft`.
12. Assistant GM switches: `save.assist` keys in use are `roster`, `fa`, `draft`. Add more only with the
    rule code to back them.

**Phase 5 — final**
- Pull latest `main`. Small additions only to `rebuild.index.tsx` and `rebuild.$slot.tsx` (slot ≥ 200 →
  MLB screens) and one `.mb-*` block in `src/styles.css`.
- Log at the end of `src/lib/AGENTS.md` and `src/components/AGENTS.md`.
- All tests, type check, CI (`.github/workflows/ci.yml` is manual or on pull request; there is also
  `phone-screens.yml`), every screen at phone size. Merge only if all pass. Remind Cory to Publish.
- Final report: what changed, what couldn't be verified, what to improve next.

**Left for later on purpose (in the plan doc):** playable baseball, past eras, leagues with friends,
expansion.

---

## 4. File map

**Scripts (offline only, never run in the app)**
- `scripts/rebuild-data/mlb-fetch.sh <dir>` — downloads every source to a raw folder (197 files, about
  100 MB): MLB's stats feed (teams, 40-man, minors, stats 2024–26 at five levels, schedule, standings,
  draft, coaches), Baseball Savant leaderboards, FanGraphs RosterResource (options, service, contracts),
  ESPN team colors.
- `scripts/rebuild-data/mlb-build.ts <dir>` — builds `public/rebuild-data/mlb.v1.json` and prints a
  report. All rating formulas live here and in `ratings.ts`.

**`src/lib/rebuild/mlb/` (pure, seeded, no I/O)**
- `types.ts` — every shape: `MPlayer`, `MTeam`, `MCoach`, `MEnv`, `MContract`, stat lines (`BatLine`,
  `PitLine` with index maps `B`, `PI`), attribute index maps `HA` (hitters) and `PA` (pitchers).
- `pack.ts` — pack version, url, loader.
- `ratings.ts` — the scale (60 = average big-league regular, 13 points per standard deviation), rating ↔
  rate both ways, WAR and overall from ratings (`ovrOf`, `warOf`), age, positions.
- `rules.ts` — the league's rules as data (`RULES`), money lines by season, key days of a season.
- `traits.ts` — hidden development traits, arrival (early / on time / late), what the user is allowed to
  see (`traitRead`, `ceilingRead`), Calling Cards, trait odds for new players.
- `engine.ts` — one game. `TUNE` holds every game tuning number. `BallGame.step()` pauses with an `Ask`
  when managing. Answers: `"pc:<id>"`, `"ph:<id>"`, `"steal"` are non-terminal; `"go"`, `"auto"`,
  `"ibb"`, `"bunt"` play the batter.
- `lineup.ts` — the manager's card (`TeamCard`), auto card, rest days, bullpen availability, building
  both sides for a game.
- `roster.ts` — every roster move and its rule, waivers, injuries, daily service time, the computer's
  roster work (`aiRoster`), Opening Day rosters. `orgOf` / `getPlayer` are indexed by `save.rev`; call
  `moved(save)` whenever a player changes organization or the players array changes.
- `season.ts` — the save (`MlbSave`), new save, schedule, `computeBase` (re-centers the league, see
  section 5), playing and booking games, `simDay`, standings, October, `CAL`.
- `realism.ts` — `MLB_TARGETS` (25 real-MLB targets with allowed ranges), `measure`, `simSeasons`.
- `money.ts` — win price, payroll, tax, commitments, expected future overall (`ovrIn`), free-agent ask
  (`marketAsk`), arbitration, Super Twos, **`surplusValue` (the one value scale)**, offers and signing.
- `trade.ts` — club strength, buy / hold / sell (`teamMode`), fit, `valueTo`, `evaluate`, hard blocks,
  executing a trade, what-would-it-take, shopping a player, computer trades (deadline and winter).
- `develop.ts` — yearly growth and aging (`progressPlayer`), `DEV` tuning, the league anchor
  (`captureNorm` / `anchorLeague`), retirements, farm level assignment, farm stat lines, `recordSeason`.
- `draft.ts` — slot values, lottery, generating amateurs (`CLASS` tuning), the draft, bonus pools,
  international class.
- `offseason.ts` — the winter stage machine, `FA` tuning, free agency weeks, price level, extensions,
  Rule 5, protect / tender, options and qualifying offers, spring, `simWinter`.
- `people.ts` — owner goal and verdict, budgets, firing and job offers, Trust and promises, managers,
  awards.
- `flow.ts` — **the day loop screens must use**: `advanceDay`, `decisions`, `simToDecision`,
  `gameInterest`, `simYear`. Never call `season.simDay` directly from a screen (the deadline trades, the
  draft, weekly people checks and trade offers hang off `advanceDay`).
- `mlb.test.ts` — 25 tests (section 6).

---

## 5. Tuning numbers and the targets they hit

**Ratings (build script):** year weights 1 / 0.7 / 0.45; minor-league level steps measured from players
who moved, × `DIFFICULTY 1.25`; `WIDEN 1.2`; overall = `60 + 6 × WAR` (relievers
`60 + 12.5 × (1.1 × runs per game − RA9)`); catchers' WAR × 0.82. Pack: MLB hitters average 68, Triple-A
52.9, Double-A 44.8, High-A 39.1, Single-A 35.0; 15 players 90+, 32 at 85+, 80 at 80+.

**Engine (`TUNE` in `engine.ts`, `CAL` in `season.ts`):** `CAL = { k: 0.015, bb: 0.045, hr: 0.11,
babip: 0 }`; steal attempts 0.078; home edge `homeBabip 0.011`, `homeK −0.04`; double play 0.43; starter
pulled near 91% of his pitch limit; fatigue capped (`tiredMax 5`) and a position player pitches when a
bullpen is empty (added after one sim game ended 3,886–7). Injury rates `INJ` in `roster.ts`.

**League re-centering (`computeBase`):** the first time it runs it records what the average
hitter-against-pitcher pairing produces (`save.tgt`); every 10 days and every Opening Day it solves the
baselines so the league still produces exactly that. This is what stops walks, strikeouts and home runs
drifting as the mix of players changes. Don't replace it with averages (walks crept from 8.4% to 9.2% in
ten years when it used averages).

**Growth (`DEV` in `develop.ts`):** `noise 2`, `hidden 5` (how far a real ceiling can sit from the visible
one), `lean 0.45` (players grow in their own direction; without it sluggers and strikeout arms died out),
`anchor 0.7`. Stamina, speed and velocity age on their own clocks. **The anchor** pulls each rank back
toward the starting league's rating at that rank every winter (top 420 hitters, 170 starters, 250
relievers). It decides how many stars there are; growth decides who they are. Never remove it.

**New players (`CLASS` in `draft.ts`):** best prospect's ceiling 86, falling 5.5 per natural-log step of
rank, luck 5; tool spread 13 (same as the majors). Trait odds for amateurs are in `traits.ts`
(`amateurOdds`).

**Money (`money.ts`, `offseason.ts`):** a win costs $9.5M in 2027, +4% a year; arbitration pays 25 / 40 /
60 / 72% of value; `FA = { rich: 0.9, spend: 0.85, floor: 0.45 }`; a free agent's bar falls 7.5% of his
ask each week; in the last week he takes the best offer. The winter price level (`save.price`) drops when
clubs together have less room than free agents are asking for. Trade margins by difficulty: casual −6%,
realistic +4%, shark +12%. Budgets grow 3.5% a year, more for winners, capped at 2.3× the middle club.

**What the balance runs showed (two seeds, 8 and 10 years, all on autopilot):**

| Number | Real MLB | Sim, every year |
| --- | --- | --- |
| Runs per team per game | 4.48 | 4.37–4.55 |
| Batting average | .244 | .245–.250 |
| Home runs per team per game | 1.15 | 1.15–1.22 |
| Strikeout rate | 22.1% | 21.8–22.4% |
| Walk rate | 8.9% | 8.5–8.8% |
| ERA | 4.17 | 4.16–4.37 |
| 30-homer hitters | 22 | 24–41 (high side) |
| 200-strikeout pitchers | 13 | 8–17 |
| 162-inning pitchers | 46 | 38–58 |
| Players rated 90+ / 85+ / 80+ | start 15 / 32 / 80 | 13–15 / 30–33 / 77–87 |
| Spread of team wins | 10.8 | 7.5–11.9, average about 9.3 (low side) |
| Average payroll vs the tax line | about 84% | 78–91% |
| Clubs paying tax | about 9 | 4–13 |
| Good free agents (70+) unsigned on Opening Day | 0 | 0 |
| 40-man over 40, or not 26 on Opening Day | never | never |
| Average age, active rosters | about 29 | 30.4 at the start, settles at 29.0–29.2 |

One sim year takes 4–7 seconds on a slow machine. A save is about 2 MB at the start and about 2.7 MB
after eight years (players' past seasons are capped).

---

## 6. Commands

- MLB tests: `bunx vitest run src/lib/rebuild/mlb` (28 tests, about 40 seconds).
- All tests: `bunx vitest run` (about 9 minutes here; 3,522 tests in 421 files, all passing at the end of Part 1).
  Type check: `bun run typecheck` (about 45 seconds, 0 errors at the end of Part 1).
- Rebuild the pack: `bash scripts/rebuild-data/mlb-fetch.sh /tmp/mlb-raw` then
  `bun scripts/rebuild-data/mlb-build.ts /tmp/mlb-raw`. If ratings change, rerun the tests.
- Balance run (not in the repo; recreate it if you retune): a small bun script that does
  `newSave(pack, 5, 200, seed)`, sets `assist.roster/fa/draft = true`, then per year
  `beginWinter` (when `phase === "over"`), `simWinter`, `advanceDay(save, { auto: true })` to the end, and
  prints `measure([save])`, star counts, payrolls and roster sizes. Run at least 8 years on two seeds
  after any change to `DEV`, `CLASS`, `FA`, `CAL`, `TUNE`, trait odds or the anchor.

Tests cover: the pack, ratings, engine determinism and box scores, managed-game replay, Opening Day
rosters, a full season and October, realism over three first seasons, tax, traits, payroll, the value
scale, refused lopsided trades, what-would-it-take, shopping, free-agent replies, slot values, the first
winter stop by stop, the spring blocker, the bonus-pool block, the anchor, three years on autopilot with
nothing drifting, and same seed → same year.

---

## 7. Known gaps (honest list)

1. **Win spread is on the low side** (about 9.7 against a real 10.8; allowed range 9–14).
   The levers are how hard rebuilding clubs sell and contenders buy (`teamMode` cut-offs and
   `aiSalaryTrades` in `trade.ts`, `FA.rich`). Making weak big-market clubs spend made it worse. First
   thing to improve.
2. **30-homer hitters run a little high** in some years (up to 41 against a real 22; home runs per game
   are right). `DEV.lean` and the tool spread of new players are the levers.
3. **Computer clubs don't offer extensions** to their own young stars and don't trade with each other in
   the winter except to shed salary or sell veterans. Stars reach free agency more often than in real life.
4. **Trust only moves for your club.** Firing needs two finished seasons and job security of 12 or less.
5. **Free-agent asks for older part-time players can look high** (ratings are true-talent rates). The
   winter price level and the falling weekly bar bring them down, and nobody good goes unsigned, but the
   first number a user sees may look rich.
6. **Minor-league seasons are not played.** Farm stat lines are generated from ratings and level.
7. **Qualifying-offer draft picks are simplified** to: signing club loses its second pick (third if it
   receives revenue sharing, plus its fifth if it pays tax); old club gets a pick after round 1, 2 or 4.
8. **The lockout.** The 2022–26 labor deal expired and MLB locked the players out on December 2, 2026.
   The game plays on under the old deal's rules (`rules.ts`). If a new deal lands, change the numbers
   there only.
9. **Not verified:** nobody has played it on a real phone yet (checked in a phone-size Chrome). Sim speed on an
   older phone is unmeasured; long sims run a day at a time so the screen keeps moving.
10. **Research that couldn't be reached** (also in the plan doc): Reddit and the OOTP forums blocked the
    reader, Spotrac is paid, vidIQ credits were at 0 until January 15.
