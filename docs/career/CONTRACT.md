# Career mode — the contract

Five chats build Career mode at the same time. This file is how they stay out of each other's way.
Read `PLAN.md` (what we are building) first, then this.

## Who owns what

| Chat | Model | Folders it owns |
| --- | --- | --- |
| Main | Fable, then Opus | `src/lib/career/` and `src/components/career/` **outside** the sport folders; `docs/career/` except the handoff files; the player's face and hair on both sports' models; the Gameday menus |
| 1. Football engine | Fable | `src/lib/career/nfl/engine/`, `src/components/career/nfl/engine/`, add-ons in `src/lib/rebuild/play/` and `src/components/rebuild/gameday/` |
| 2. Football world | Opus | `src/lib/career/nfl/world/`, `src/components/career/nfl/world/`, add-ons in `src/lib/rebuild/` (not `play/`), new football gear files |
| 3. Basketball engine | Fable | `src/lib/career/nba/engine/`, `src/components/career/nba/engine/`, add-ons in `src/lib/rebuild/nba/play/` and `src/components/rebuild/nba/gameday/` |
| 4. Basketball world | Opus | `src/lib/career/nba/world/`, `src/components/career/nba/world/`, add-ons in `src/lib/rebuild/nba/` (not `play/`), new basketball gear files |

Rules that keep five chats from colliding:

- **Never edit a folder you don't own.** If you need something from one, add a line to `REQUESTS.md` (your chat's name, what, why) and carry on. Read `REQUESTS.md` every time you pull: someone may need something from you.
- **Gear is the one shared spot.** The world chats draw gear in new files of their own and ask the engine chat for one small hook.
- **Engine changes are add-ons.** Two other chats (football gameplay, basketball gameplay) work in the same engines. Anything Career needs switches on only for a career game. Don't rework their screens.
- **Merge small and often.** One finished part at a time, to main, with the type check, tests and build passing and CI green. `git pull origin main` before every merge and before every new part.
- **No new route files** (CI's type check fails until Lovable regenerates the route tree). The main chat mounts Career inside the existing `/rebuild` routes.
- **No database changes.** Careers are saved on the phone. If you think you need a table, write it in `REQUESTS.md`.
- **Log what you add** at the end of `src/lib/AGENTS.md` / `src/components/AGENTS.md`, a few lines, and keep your `HANDOFF.md` current.
- Everything in `CLAUDE.md` and the `AGENTS.md` files applies.

## The switch

Career is **admin only** until the owner has played it: `useCareerAccess()` in `src/lib/career/access.ts`.
Nothing a non-admin can reach may show Career or link to it. No line in `RECENT_HIGHLIGHTS`, no launch pop-up,
no Discord post. For a local preview without signing in: `VITE_CAREER_OPEN=1` beside `VITE_REBUILD_OPEN=1`.

## The shapes

All in `src/lib/career/contract.ts` (types and a few constants; read the comments there, they are the spec).

**What plugs in where**

| File | Owner | Exports |
| --- | --- | --- |
| `src/lib/career/<sport>/engine/index.ts` | engine chat | `engine: EngineKit \| null` |
| `src/lib/career/<sport>/world/index.ts` | world chat | `world: WorldKit \| null` |
| `src/components/career/<sport>/engine/index.ts` | engine chat | `GameScreen: ComponentType<GameScreenProps> \| null` |
| `src/components/career/<sport>/world/index.ts` | world chat | `DrillScreen: ComponentType<DrillScreenProps> \| null` |

Each starts as `null`. Replace the `null` when your piece works; keep the export name. The shared screens load
them on demand (`registry.ts`, `components/career/slots.ts`) and say "not ready yet" while they are null. Keep
these index files light: import your heavy code lazily from inside them where you can.

**EngineKit** (engine chat): `tables` (a `BuilderTable` per position: body ranges, floors, maximums, costs, links,
the points pool, `overall`, `archetype`, `unlocks`, `like`, `starters`, `start`), `badges`, `anims`, `growth`,
`badgesOf` for real players. The builder screen calls the table functions on every slider move, so they must be
fast and pure.

**GameScreen** (engine chat): gets a `GameAsk` (mode `"full"` or `"moments"`), plays it, calls `onDone(GameResult)`.
Portal it to the page body like the existing game screens, and pass team colors in (it sits outside `.rebuild`).

**WorldKit** (world chat): the world is your own JSON object, stored untouched inside the career save. The shared
screens only use the functions: `create`, `now` (the list of things waiting, first one = the next thing to do),
`act` (choices, drills, advancing), `ask` + `played` (games), `sim` (a result from ratings), `season`, `history`,
`people`, `draft`, `draftNight`, `gear`, `card`. Pure and seeded: same world + same action = same next world.
Keep the world small enough to save often (aim under 1.5 MB; rosters by id where a pack already has them).

**DrillScreen** (world chat): a practice drill or combine event by todo id; calls `onDone(score 0…100)`.

**How a game flows:** Home shows `now().todos[0]`. For a game the person picks Full, Moments or Sim. The core calls
`world.ask(...)`; for Sim it calls `world.sim(ask)`, otherwise it opens the engine's `GameScreen`. Either way the
`GameResult` goes to the core, which applies growth (`engine.growth`), badge progress and wear to the player, then
calls `world.played(...)` and files the `facts` that come back.

**The pro years** run on the real Rebuild league for that sport (football `src/lib/rebuild/`, basketball
`src/lib/rebuild/nba/`): the career's world holds a league save of that kind, with the created player in it as a
normal player (id starting `me-`), and steps it. Don't write a second league.

## Stat keys

`GameResult.stats`, `SeasonLine.stats` and `SeasonView.stats` use these. Leave out what doesn't apply.

- **Football:** `snaps`, `cmp`, `att`, `pyd`, `ptd`, `int`, `sck` (times sacked), `car`, `ryd`, `rtd`, `fum`, `tgt`, `rec`, `recyd`, `rectd`, `drop`, `tkl`, `tfl`, `sack`, `prs` (pressures), `pd`, `dint`, `ff`, `dtd`, `allow` (catches allowed)
- **Basketball:** `min`, `pts`, `reb`, `orb`, `ast`, `stl`, `blk`, `tov`, `fgm`, `fga`, `tpm`, `tpa`, `ftm`, `fta`, `pf`, `pm`

## Fact keys

`Fact.k`. The story engine, the reputation labels and the Legacy screens read these, so use them exactly; add a
new one freely when nothing fits (and list it in your handoff file). `v` carries the number or name, `t` the
sentence to show.

`stage` (v: hs/college/predraft/pro/retired) · `stars` (v) · `offer` (v: school) · `commit` (v: school) ·
`depth` (v: place on the chart, 1 = starter) · `starter` · `benched` · `redshirt` · `captain` ·
`trust.coach` / `trust.pos` (v) · `coach.fired` · `coach.left` · `coach.new` (v: name) · `promise.broken` ·
`portal.in` · `transfer` (v: school) · `declare` · `stay` ·
`game.win` / `game.loss` · `game.big` (v: the moment's key) · `game.rival` · `game.dud` ·
`award` (v: award id) · `award.finalist` (v) · `allconf` · `allamerican` · `title` (v: conf/national/pro) ·
`record` (v: record id) · `milestone` (v) · `injury` (v: what) · `return` ·
`combine` (v: grade) · `interview` (v: team ab) · `agent` (v) · `mock` (v: pick) ·
`draft.pick` (v: overall) · `draft.round` (v) · `draft.undrafted` · `draft.slide` / `draft.rise` (v: picks) ·
`team` (v: ab) · `contract` (v: years) · `roster.made` · `cut` · `practice.squad` / `gleague` · `trade` (v: ab) ·
`trade.ask` · `freeagent` · `allstar` · `allpro` · `mvp` · `sponsor` (v: brand) · `followers` (v) ·
`retire` · `hof` (v: in/out) · `feat` (v: badge id; something special tied to that badge, which is what its Legend rarity asks for)

`game.big` values the shared code reads: `clutch` (won or saved it late). Use your own for the rest.

## When it happens (owner, Dec 23: this changes earlier wording, read it)

**A career takes place today.** "If I were to get drafted it would be 2027 and I'd play with the real players."

- The earliest draft he can enter is **the next real one** (`nextDraft` in `contract.ts`; 2027 for a career made now).
  High school and college are counted back from it: football 2023 senior year, college falls 2024, 2025, 2026, draft
  2027. Basketball 2025-26 senior year, one college season 2026-27, draft 2027. The core passes `startYear(...)` to
  `WorldKit.create` as `year`.
- **The pro league is the real one, at its real date.** Never relabel or shift its years to fit him (no "league year +
  offset"). For a 2027 draft: take today's Rebuild pack, sim out the rest of the 2026 season and that league's own
  offseason up to the draft, then put him in it. His rookie year is the 2027 season, with the real rosters.
- If he stays in school another year, the same league plays that season on without him, and his draft is 2028.
  Everyone in it gets a year older the way Rebuild already does it.
- **The draft is the real class plus him.** Use the pack's real prospects for that year, the same ones Rebuild's own
  draft uses, with his name among them; generated players only fill the back. Real teams, real needs, real picks
  (including traded ones).
- During high school and college the real pro league can be mentioned as it is (which teams need his position), never
  with invented results for seasons that really happened.
- Still made up: his high school and college teammates, opponents and coaches.

## Added since the first version (Dec 23, all optional unless it says so)

- `ORIGINS` in `contract.ts`: the four backgrounds. **Use these ids** (`bluechip`, `smalltown`, `latebloomer`,
  `coachkid`) in `WorldKit.origins`: the opening scenes are written for them.
- `WorldKit.coaching(w)`: how good his staff is with each growth group. The core multiplies growth by it.
- `WorldKit.nudge(w, who, by)`: the story changed how a coach feels; move that coach's trust by about a third of it.
- `WorldKit.scenes`: your scenes. `story/story.test.ts` checks every one of them.
- The core adds the game facts (`game.win`, `game.loss`, `game.big`) if your `played` leaves them out.
- Sim growth is cut to 70 percent by the core. Hand back full-worth events from `sim`.
- Character badges (`character.ts`: leader, film, ice, showman, iron, mentor) and their effects belong to the core.
  Don't define them in an engine's list.
- `growFrom` in `math.ts` is where a `GrowthEvent` turns into points: one point costs 3.2 worth of growth at 60 or
  below and rises to about 8 in the 90s, more in the last few points before a ceiling. Tune your events against it.
- A stand-in for both sports lives in `src/lib/career/mock/` (`VITE_CAREER_MOCK=1` in local development fills
  whichever half a sport doesn't have yet), so you can see your half on the real screens.

## Ground rules for content

- Real pro teams and players come from the Rebuild packs, with the app's own ratings. Real schools by name and
  colors (letters and colors only, never logos). **Teammates and opponents in high school and college are made
  up.** The one place real college players appear is the draft class from the Rebuild pack (see "When it happens").
- Brands are made up. No real media people.
- Nothing is paid for. BB Points are never spent on a career player.
- No cash, betting or casino words. Never the owner's name in app text.
- Copy is plain and direct. No filler. No line reused from scene to scene.
- Screens fit a phone without scrolling where they can (check 390x844 and 320x640). Semantic color tokens only.

## Box scores and teammates' stats (Dec 25, 2026)
- `GameResult.box` (`BoxScore`: `us` and `them`, each a list of `BoxLine {id, name, pos, num?, me?, stats}`) is the whole box score of his game. An engine fills it from the game it ran; a world fills it for a simmed game. Stat keys are the contract's own (`passYds`, `rushYds`, `rec`, `tkl`…), plus kickers' `fgm`, `fga`, `xpm`, `xpa`. The lines must add up: passes thrown = passes caught, and his line is the same one the after-game screen shows.
- `SeasonView.schedule[i].box` is that game's box score, also for a game he sat out, and `SeasonView.team` is every teammate's totals this season (`MateLine` = a box line plus `gp`, `year`, `ovr`).
- `WorldKit.squads(w)` gives every finished season's team (`Squad {season, stage, team, ab, record, mates}`), for Legacy. Optional: a world without it shows no "Your teams".
- Shared helpers are in `src/lib/career/box.ts` (`MateBook`, `addToBook`, `bookRows`, `boxTables`). The screens are `components/career/box-score.tsx`. Football is done. Basketball has none yet.

## His guys (Dec 25, 2026)
- `WorldKit.guys(w, p)` gives `GuysView`: the teammates and rivals the world follows for the whole career (`Guy`: bond, where he is, his latest season in a line, a log, his draft), the teammates he could star now, and how many more he may star (three at most). Optional: a world without it shows nothing.
- Starring and letting go are actions with no todo: `act(w, p, "guy:star", { option: rosterId })`, `act(w, p, "guy:drop", { option: guyId })`. Asking one to come along is a normal decision todo, `guy:pitch`, that the world puts first after he signs or transfers.
- **The draft rule changed, by the owner's call:** the class is the real class plus him **plus his guys and his rival** (made-up players who earned it: overall 60 and up). Generated players still only fill the back otherwise. They are ordinary league players from then on.
- The screen is `components/career/guys.tsx` (`GuysCard`), on Season → Team and on Legacy. Football is done. Basketball has none yet.
