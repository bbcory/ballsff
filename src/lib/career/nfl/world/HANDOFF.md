# Career · Football world — handoff

Owned by the Football world chat. What is built, what is not, and every call made along the way.

## Status

| Part | State |
| --- | --- |
| 1. Sim results | Done (`sim.ts`) |
| 2. High school | Done (`hs.ts`) |
| 3. College | Done (`college.ts`, `league.ts`, `schools.ts`) |
| 4. The draft | Done (`draft.ts`, `predraft.ts`) |
| 5. The pro career | Done (`pro.ts`) |
| 6. Gear | Option lists done (`gear.ts`); drawing on the model not started (needs the engine's hook, REQUESTS.md) |
| 7. Drills and a playable combine | Not started: waits on the engine chat's playing-as-one-player work. Until then practice is folded into the weekly choice and the combine is a choice whose numbers come from his ratings. |
| 8. Scenes | Not started |
| 9. Tests | `sim.test.ts`, `world.test.ts` |

## When it happens (CONTRACT.md, Dec 23)

A career takes place today. `create` gets `year` = the fall of his senior year (2023 for a career made in December
2026). College falls are real years (2024–2026), so conferences follow that year (`confAt` / `schoolsIn` in
schools.ts: Boise State etc. in the Mountain West before 2026, Sacramento State not FBS before 2026, Delaware and
Missouri State FBS from 2025). He can declare three years out of high school. When he declares, `makeLeague` builds
today's real Rebuild league from the pack, plays out the rest of the real 2026 season and its offseason up to the
draft (the real 2027 class from the pack, generated players only at the back) and he joins that class. If he stays
longer, the same league plays the extra seasons without him first. The league's years are never shifted.

## Files

| File | What |
| --- | --- |
| `index.ts` | `world` (the kit) and the pack loader. The Rebuild pack starts downloading when the world loads; it is only needed when he declares. |
| `world.ts` | The WorldKit: now, act, ask, sim, played, season, history, people, draft, draftNight, gear, coaching, nudge, card. Everything copies the world first (`structuredClone`) and never mutates what it was handed. |
| `sim.ts` | `simCareerGame(ask)`: his game snap by snap in the Rebuild engine, both lineups lifted to the engine's tuned level (79) below the pros, his line scaled by level (`LEVEL_VOLUME`), a standout share push, estimated snaps/drops/pressures/allowed, grade, growth (engine group keys, full worth: the core cuts Sim to 70%), wear, injury roll, moments, goals. `quickScore` for every other game. |
| `roster.ts` | Made-up rosters in the engine's `Player` shape; his player as `me-…`. |
| `schools.ts` | 136 FBS schools (name, nickname, colors from the app's college pack, conference, program pull), rivalries with plain names, year-aware conferences. |
| `league.ts` | Every school's season: schedule (3 non-conference weeks, 8 conference weeks, rivalry week), results, standings, top 25, title games, the 12-team playoff field and bracket. |
| `hs.ts` | Senior year: 5 games, stars 2–5 that move with grades, interest from stars against program pull plus each school's need at his position, offers at interest 62, two official visits (a school short at his spot promises a shot to start), a top three, signing day, walk-on if nobody offered. |
| `college.ts` | Depth chart by ratings, recent grades, coach trust and seniority; redshirt choice; out-hurt weeks; the rival (same spot, same class); trust; promise check by week 6; title games, playoff or bowl; awards (plain names) from a season score against a seeded field; coaching moves (fired, hired away, position coach leaves); stay / portal / declare. |
| `draft.ts` | Combine numbers from ratings against real position norms, the grade (current, ceiling, production by level, combine, age, character, health, position value), the night on the real league (Rebuild's own team valuations plus each team's read on him from interviews and workouts, trade-ups), undrafted, facts. |
| `predraft.ts` | Showcase game, combine, three interviews, a private workout, one of three agents; a mock draft (on a copy of the league, can be wrong) after each. |
| `pro.ts` | The league wrapper: weekly steps, his game result written into the league, his own season book, trades/cuts/practice squad/depth changes read back as facts (starter/benched only after a change holds two weeks), season end with awards/Pro Bowl/records, offseason decisions (retire, contract or free agency with offers, ask for a trade), the Hall of Fame vote. |
| `gear.ts` | `FOOTBALL_GEAR` (38 slots), `DEFAULT_GEAR`, `openedGear(facts)` for locked options. |
| `run.ts` | Season runs, the weekly choice and its effects, made-up brands and cast names. |
| `state.ts` | The world's JSON shape. |

## Calls made

- **Growth.** Engine group keys. `GROWTH_SCALE = 4` so a starter's season is worth a few points against the core's
  `growFrom`. A full simulated career with points placed reaches its ceilings around 25–26.
- **Badge progress from Sim** is empty: badge ids are the engine's. REQUESTS.md asks for a `simBadgeXp`.
- **Training points** from weekly choices go to the core as a change (`Step.player.points` is added), wear as a level.
  The offseason heals half of a season's wear.
- **Breakthroughs:** one `breaks` per feat fact (major award, first-team All-American, title, record, All-Pro, MVP).
- **Practice drills** are not separate todos yet (no DrillScreen): when part 7 lands, add `drill` todos.
- **Combine** is a choice today (run everything / skip the bench / speed only). Numbers come from his ratings.
- **Pro season book.** The league's own stat lines for him get mixed with his played results, so the world keeps
  its own book (`pro.lines`) from the games he played. The league's stats still get his real line (for awards).
- **Size.** The world with the league is about 2.6–3.2 MB (the league's 2,900 players are most of it). Box scores and
  play-by-play are dropped after each step; old career lines, award rows and the retired list are trimmed.
  Over the contract's 1.5 MB aim; told the main chat in REQUESTS.md.
- **Speed.** A pro week is one copy of the world plus one league week (about 0.1–0.3 s on a laptop). Building the
  league at declare takes a few seconds.
- **Retirement.** He picks from age 31 (or when unsigned or worn out); two seasons unsigned or age 40 ends it.
- **Rebuild add-on:** `aiValue` and `bestFor` in `src/lib/rebuild/draft.ts` are exported (no change in behavior) so
  the career's draft uses each team's own valuation.

## Fact keys added

`visit` (v: school), `top3` (v: "AB,AB,AB"), `walkon` (v: school), `media`. Everything else is from CONTRACT.md.
