# Rebuild NBA — handoff notes

Written Dec 22, 2026 at the end of the front-office screens, so the rest can be built by
another model in the same chat. Read this, then `CLAUDE.md`, then the `AGENTS.md` files.

Branch: `claude/rebuild-nba` (never commit to main until everything below is done and checked).
Plan doc (owner-facing): "BB Sports — Rebuild NBA Master Plan",
https://claude.ai/artifact/DDF4vFPhXpBg4r5UhgoCgL

## What the owner asked for

Build all ten phases in one pass without waiting for replies. Send a short chat message when
each phase starts and when it finishes (what was done, what was found). He reviews at the end.
The bar: **better than the NFL Rebuild**. Plain language, no developer words, no filler copy,
never his name in app copy.

Five things this mode has to be good at (check every screen against them):
1. Right out of the box: no sliders needed for believable numbers.
2. The real cap, explained in plain words at the moment it matters.
3. Computer teams that give reasons for what they do.
4. People (players, coaches, the owner) who change decisions.
5. An 82-game season that respects your time (sim to the next thing that needs you).

Scope decisions he made:
- Games: sim + watch + coach. A **separate chat** builds playable basketball (see "Other chats").
- Cap: real rules, explained.
- World: G League team, a college season to scout, overseas players, Summer League, All-Star.
- Extras, in this order: expansion and league votes, past eras, leagues with friends, one-player story.
- Development traits: Standard / Riser / Blue-Chip / Cornerstone, hidden until seen enough,
  never tied directly to overall (a 71-rated rookie can be hiding the top trait).

## Standing rules (all still in force)

- Rebuild NBA stays limited to people who have access now. **No** line in `RECENT_HIGHLIGHTS`
  (Discord auto-posts read it), no launch pop-up, no public announcement.
- Semantic color tokens only. Team colors come in as CSS variables (`nbVars`), never hex in classes.
- Never edit auto-generated files (`src/integrations/supabase/{client,client.server,auth-middleware,auth-attacher,types}.ts`,
  `.env`, `supabase/config.toml`, `src/routeTree.gen.ts`). Never add react-router-dom.
  `createFileRoute("/path")` takes a plain string.
- **No new route files.** A new route fails CI's type check until Lovable regenerates the route
  tree. Every NBA screen is a component or sheet inside `rebuild.$slot.tsx` / `rebuild.index.tsx`.
- Confirmations use `askConfirm({ title, description, confirmLabel, cancelLabel, destructive })`,
  never `window.confirm`.
- Players are matched by id, never by name.
- Server code runs on Cloudflare Workers: no Node-only APIs. Nothing on a timer may call a paid API.
- Database changes: Drizzle migration in `drizzle/migrations/` + `meta/_journal.json` + snapshot;
  RLS on, policies and grants on every public table; roles live in `user_roles`.
  Never `.limit(N > 1000)`.
- Legal pages (`privacy.tsx`, `terms.tsx`, dates in `app-config.ts`) must be updated when data
  goes somewhere new. **Phase 8 (leagues with friends) stores saves on the server: it needs this.**
- No cash, betting or casino wording.
- Secrets never in code, logs or chat.
- Never chain commit/push behind an unchecked test. Stop the dev server before the type check
  (both at once ran the workspace out of memory): `pkill -f "port 5199"`.
- Commit trailer:
  `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>` (use the model actually writing) and
  `Claude-Session: https://claude.ai/code/session_014qcZmceeaJWivrNEWNjuNm`.
- Log changes at the end of `src/lib/AGENTS.md` and `src/components/AGENTS.md` (done up to Phase 2).
- Don't spawn sub-agents.
- When everything is merged: remind him to **Publish in Lovable**.

## Names reserved (other chats depend on these)

| Chat | lib folder | components | CSS prefix | save keys | route slot | branch |
|---|---|---|---|---|---|---|
| NBA (this) | `src/lib/rebuild/nba/` | `src/components/rebuild/nba/` | `.nb-*` | 100–102 | `n0`–`n2` | `claude/rebuild-nba` |
| MLB | `.../mlb/` | `.../mlb/` | `.mb-*` | 200+ | — | `claude/rebuild-mlb` |
| NHL | `.../nhl/` | `.../nhl/` | `.nh-*` | 300+ | — | `claude/rebuild-nhl` |
| NBA gameplay | `src/lib/rebuild/nba/play/` | `src/components/rebuild/nba/gameday/` | `.nbp-*` | — | — | `claude/nba-gameplay` |

The gameplay chat hooks in last: a "Play it" button in `nba-home.tsx` GameDesk and a mount in
`nba-franchise.tsx` using `?call=jump` / `?jump=practice`. Its contract: a played game ends as
the engine's `GameResult` handed to `applyResult(save, game, result)`. Don't use those two
search values or that folder for anything else. `styles.css`, `rebuild.$slot.tsx` and
`rebuild.index.tsx` are shared files: append, don't reorder.

## Phases

- [x] **0 Data and ratings.** Pack `public/rebuild-data/nba.v1.json` (578 players, 1,230 games,
  434 real results through Dec 21, 2026, 100 prospects, 64 traded-pick records, real coaches) and
  `nba-bios.v1.json` (2,567 past players for eras). Builder: `scripts/rebuild-data/nba-build.ts`.
- [x] **1 Engine, season, Home / Team / League screens.**
- [x] **2 Front office.** Rules: `cba.ts`, `office.ts`, `value.ts`, `trade.ts`, `market.ts`.
  Screens: `nba-office.tsx` (cap desk + cap ladder + rule cards, contracts, moves / G League),
  `nba-trade.tsx` (offers, build a deal, league-office check, their answer with reasons,
  "what would it take", shop a player, trade block, pick protection), `nba-agents.tsx`
  (free agents, terms sheet for signing and extensions).
- [x] **3 Offseason and scouting (done; the notes below describe what was built).** `draft.ts` and `offseason.ts`
  work end to end on autopilot (`simOffseason`). To build:
  - `nba-offseason.tsx` `OffseasonDesk` (stub; rendered by Home when `save.phase === "off"`):
    one step at a time from `OFF_STEPS` with `STEP_NAME` / `STEP_NOTE`, `blocker(save)` says what
    still needs the user, `advanceOffseason(save)` moves on. Steps: season review (awards, champion,
    retirements `off.ret`, Hall of Fame), lottery night (reveal `off.lottery` from the last pick up,
    3-2-1 rules, the user's odds first), the draft room (`draftSlots`, `slotNow`, `makePick`,
    `simDraft`, `boardChoice`, trade offers for the pick), options and extensions (`optionCalls`,
    `applyOption`, qualifying offers, `TermsSheet mode="extend"`), free agency day by day
    (`faDay` returns who signed and what the user missed and why; `off.sheets` offer sheets with
    `answerSheet`; standing offers in `off.offers`), Summer League (`off.sl`), camp + progression
    (`progressAll` results with reasons, trait reveals via `revealNews`).
  - `nba-scout.tsx` `ScoutTab` (stub): board with rating **ranges** (`ovrRange`, `potText`,
    `traitRead` — never show the true number before it is known), scouting points
    (`save.scout`, `scoutProspect`, `SCOUT_COST`, `autoScout`), college stat lines, lottery odds
    (`lotteryPool`), my picks (`myPicks`), stashed overseas players (`t === -3` with `stash`).
- [x] **4 The franchise (done; `people.ts`, `extras.ts`, `nba-staff.tsx`, `nba-events.tsx`; check with `scripts/rebuild-nba/t5.ts <seed> <years>`).** What it covers: formerly stubs in `people.ts` (`dailyPeople`,
  `offseasonPeople`, `seasonStartPeople`): weekly mood drift toward `moodTarget`, trade requests
  into the inbox, talks, owner goals / job security / tax budget (`fo.owner`), coach carousel,
  hire and fire. `nba-staff.tsx` `StaffView` (stub): coach, system (`systems.ts`: 8 systems,
  `rosterFit`, `bestSystem`), fit of each player. Fill `extras.ts` (`dailyLeague`, `seasonSetup`):
  All-Star weekend (`DAY.asgFrom`–`asgTo`), the Cup (`save.cup`), deadline day, buyout market
  (`DAY.buyout`). Assistant GM switches (`save.assist`) with a screen. Records and Hall of Fame polish.
- [x] **5 Game nights (done: `live.ts`, `court-view.ts`, `nba-live.tsx`; check with `t6.ts` and `live.py <save> <coach|watch>`). Watching gives exactly the simmed result; coaching adds the other bench's reactions.** `live.ts` + `nba-live.tsx` `LiveGame` (stub returns null; the shell
  already mounts it for `?call=full` = coach and `?watch=live` = watch). Watch on a court view
  from the engine's play log (`PlayEvent`), live coaching through `CoachAct`
  (sub / auto / pace / three / timeout / feed / dbl / foul) recorded as `[possession, act]` in
  `save.live.acts` and replayed from the seed, key nights, clutch time, playoff series
  adjustments, broadcast look. `finishLive(save)` must finish a game the user left by letting
  the coach play it out (it can't be restarted, so it can't be rerolled).
- [x] **6 Expansion and league votes.** `nba-office-league.tsx` `LeagueOffice` (stub, League tab
  → office). `save.lg` holds league settings (`lottery`: "321" | "flat" | "classic").
- [x] **7 Past eras.** From `public/games-data/nba.v1.json` + the bios file.
- [x] **8 Leagues with friends (done: `seats.ts`, `friends.ts`, `lib/rebuild-friends.*`, `nba-friends.tsx`, `use-nba-friends.tsx`; check with `t10.ts` and `friends.py`).** Server-stored saves: migration with RLS, policies, grants;
  privacy page + date bump.
- [x] **9 One-player story (`story.ts`, `nba-story.tsx`; check with `t9.ts "<player>" <years>`).**
  Phases 7–9 enter through `nba-extras.tsx` `NbaExtras` on the front door (stub returns null).
- [x] **Tests.** `nba.test.ts` and `rebuild-friends.test.ts`. Add `*.test.ts` beside the modules: engine
  league numbers within bands, a full season + playoffs completes, cap/trade rule cases,
  lottery rules, an offseason round trip, multi-year stability.
- [ ] **Finish.** All tests, type check, CI (`gh workflow run ci.yml -R bbcory/ballsff --ref claude/rebuild-nba`),
  phone-size pass over every screen, merge to main, tell him to Publish, final report: what
  changed, what couldn't be verified, what to improve next. Update the plan doc: its risk line
  about the data source is out of date (source confirmed) and the design-mock step was dropped.

## File map — `src/lib/rebuild/nba/`

| File | What it does |
|---|---|
| `types.ts` | Player, team, coach, pick, game, box score shapes; `money`, `clamp` |
| `pack.ts` | Shape of the data pack |
| `ratings.ts` | Stats → skills → overall (`overallOf`, `fitOverall`) |
| `gen.ts` | Made-up players (names pooled so no real full name), prospects |
| `engine.ts` | The game sim (`NGameSim`), every tuning number in `TUNE` |
| `rotation.ts` | Coach-made rotations, the 24-slot minutes grid |
| `lineup.ts` | The user's manual rotation edits |
| `systems.ts` | Coaching systems and roster fit |
| `league.ts` | `newSave`, standings, `setupGame`, `applyResult`, schedule maker |
| `season.ts` | Day loop, sim-to-decision, play-in, playoffs, season close |
| `events.ts` / `wire.ts` | Daily steps registry (import `wire` before simming) |
| `brief.ts` | Sentences and facts for Home (ranks, key nights, race lines) |
| `mood.ts` | Why a player feels how he feels |
| `dev.ts` | Development traits, progression, `anchorLeague` (holds talent and skill mix steady) |
| `awards.ts` | Season awards |
| `cba.ts` | Cap numbers, lines, `RULES` plain-language cards, calendar `DAY` |
| `office.ts` | Payroll, cap sheet, ways to sign, waive / stretch, two-way, G League |
| `value.ts` | One value scale for players and picks (trades and free agency share it) |
| `trade.ts` | Rule check, the other team's answer and reasons, offers, shop, salary dumps |
| `market.ts` | Interest, asking prices, extensions, options, free agency days, offer sheets |
| `draft.ts` | Scouting, 3-2-1 lottery, order with protections and swaps, draft, Summer League |
| `offseason.ts` | The step machine; `simOffseason` runs a whole summer |
| `people.ts`, `extras.ts`, `live.ts` | **Stubs** (phases 4, 4/6, 5) |
| `save.ts`, `store.ts` | Save shape and helpers; device storage |

`src/components/rebuild/nba/`: `nba-ui.tsx` (building blocks), `use-nba-save.ts`,
`nba-franchise.tsx` (shell, tabs, sheets), `nba-door.tsx`, `nba-home.tsx`, `nba-team.tsx`,
`nba-league.tsx`, `nba-player.tsx`, `nba-box.tsx`, `nba-office.tsx`, `nba-trade.tsx`,
`nba-agents.tsx`; stubs: `nba-offseason.tsx`, `nba-scout.tsx`, `nba-staff.tsx`,
`nba-office-league.tsx`, `nba-live.tsx`, `nba-extras.tsx`.

## Screen conventions

- Open sections (`NbSection`), hairline lists (`nb-list`), big numbers on the page (`nb-num`).
  Only real objects (an offer, a matchup) get a frame. No stacks of identical rounded boxes.
- One main action per screen is `NbCta` (team color). Row actions are white
  (`bg-foreground text-background`). Everything else is `Ghost`.
- A player on a list is `NbRow`. If the row has its own control, pass it as `right` (NbRow keeps
  it outside the tappable part; a button inside a button is a page error).
- Every fact on a screen comes from a lib function, so the screen and the computer teams agree.
  Add new decision info to the lib, not the component.
- State that should survive the back button lives in the URL (`view`, `player`, `game`, `deal`).
  `deal` means: a trade in `t:5,g:<id>,w:<id>` form, an offer id (digits), `fa:<id>` (terms
  sheet), `talk:<id>` (extension).
- Never show a hidden number (true potential, true trait) before the save says it is known.

## Checks every screen has to pass

Harness copies live in `scripts/rebuild-nba/` (they write to `/tmp/nb/`; `mkdir -p /tmp/nb/saves /tmp/nb/shots`).

```
bun scripts/rebuild-nba/mksave.ts <name> <TEAM> <game|mid|dl|playin|po|off> [today|opening] [offseason steps]
(VITE_REBUILD_OPEN=1 nohup bun run dev -- --port 5199 --host 127.0.0.1 > /tmp/rbdev.log 2>&1 &) ; sleep 18
python3 scripts/rebuild-nba/shot.py <name> "label[@full]=tab=office&view=trade[#Anchor text]" ...
```

`shot.py` prints the page width (must be 390), whether "undefined" / "NaN" / "[object" shows
anywhere, and console or page errors (must be none). The first shot after new modules can show
"Loading your save…" (compile time): do a warm-up shot. Look at every screenshot. Sheets are
fixed: shoot them without `@full` and use `#Anchor` to scroll inside.

Type check: `pkill -f "port 5199"; bun run typecheck` (about 50 s; must print nothing).

## Engine and balance targets (don't regress these)

`bun scripts/rebuild-nba/calib.ts <seed>` — one season of the real schedule:
possessions/team 99.4 · points 113.5 (target 114.5) · FG 47.1% · threes 13.5 of 37.3 (36.1%) ·
FT 17.3 of 22.2 · ORB 10.7 · DRB 32.0 · AST 26.8 · STL 8.4 · BLK 4.9 · TOV 14.4 · PF 19.4 ·
overtime 3–4% · home wins 53–54% · best team 63–70 wins, worst 16–23 · 28–31 players at 20+ a game ·
top-25 real scorers within +0.01 ppg on average.

`bun scripts/rebuild-nba/t4.ts <seed> <years>` — autopilot seasons with offseasons. After the
last fixes, eight seasons hold: 90+ rated players 12–15 every year, 85+ 39–47, 80+ 100–107;
points 111.9–113.5; threes attempted 36.0–38.2; FG 46.3–47.1%; 3–8 computer trades a year;
average age 25.0–26.0; about 2.3 s per season with offseason.

`t2.ts <seed> [opening]` season + playoffs; `t3.ts <seed>` trade checks.

## Known gaps (say these plainly in the final report)

- League average payroll sits at 105-117% of the cap, as it does in the real league. The outlier
  teams far past the second apron were fixed by the owner limits in `teamBid` / `aiExtensions`.
- Win spread is sometimes too wide (63–15 once in eight seasons).
- Option years aren't in public salary data: the builder assigns them by a seeded rule.
  133 standard contracts are app-made guesses where no public number exists.
- Stars on rookie deals whose extension isn't in the data reach restricted free agency in the
  first summer (their team matches).
- No sign-and-trades. Trades are two teams only. A protected pick that doesn't convey becomes a
  second-round pick.
- Play-by-play of finished games isn't stored (box scores are).
- The G League affiliate's games aren't simmed; the Moves screen shows a line derived from the
  player's ratings.
- No NBA Vitest files yet.
