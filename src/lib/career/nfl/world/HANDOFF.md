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
| 6. Gear | Option lists (`gear.ts`) and drawing (`components/career/nfl/world/gear-draw.ts`, through the engine's `registerGearDresser` hook): visor, mouthpiece, eye black, neck roll, back plate, towel, hand warmer, arm sleeves, bicep and wrist bands, elbow pads, leg sleeves, ankle tape and spats. The model itself draws helmet, cage, jersey, pants, gloves, socks and shoes (`gloveC`, `sockC`, `shoeC`). Not yet looked at on a phone screen. |
| 7. Drills and a playable combine | Done as phone mini-games (`drills.ts`, `components/career/nfl/world/drill.tsx`). Not on the 3D field yet: the engine's one-down play (`CareerDown`) covers QB, RB, WR, CB only so far. |
| 8. Scenes | Done: 150 football scenes (`scenes-hs.ts` 16, `scenes-college.ts` 66, `scenes-pro.ts` 68), all passing `story/check.ts`. A simulated career plays about 55–60 of them. |
| 9. Tests | `sim.test.ts`, `world.test.ts`, `drills.test.ts`; the scenes run through `story/story.test.ts` |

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
| `drills.ts` | Ten drills and six combine events: reps from his ratings, scoring, rewards. Drawn by `src/components/career/nfl/world/drill.tsx` (`DrillScreen`). |
| `gear.ts` | `FOOTBALL_GEAR` (38 slots), `DEFAULT_GEAR`, `openedGear(facts)` for locked options. |
| `run.ts` | Season runs, the weekly choice and its effects, made-up brands and cast names. |
| `state.ts` | The world's JSON shape. |

## Calls made

- **Growth.** Sim takes its growth from the engine (`engine.simGrowth(pos, age, grade, share)`) and badge progress from `engine.simBadgeXp`, so Sim and a played game grow on one clock. Training points: one a week from the choice off the field, one for a drill of 90+, six each offseason.
- **Skip ahead** (`skip` todo in college and the pros): this week, four weeks, or to the end of the season; every simmed game goes back in `Step.results`.
- **Hall of Fame** is the shared `legacyOf` + `hofVote` (math.ts), and the fact says the share of the vote.
- **Badge progress from Sim** is empty: badge ids are the engine's. REQUESTS.md asks for a `simBadgeXp`.
- **Calibration pass (Dec 23, 16 whole careers through the core).** Offers were far too many (50–97); interest now needs the school to want his position and only schools within a band below his level (wider for more stars) still offer: medians about 9 (two-star), 15 (three), 18 (four), 21 (five). Training points cut to at most 1 a week from the choice and 1 from a drill scoring 75+; backups get 1 a week for scout-team reps so a sitting five-star still grows. Scouts grade the room above him only as far as his production shows it, never more than 18 above his overall (Rebuild's real classes sit 5–18 above), so a career backup no longer goes in round one on ceiling alone. Pro standout share capped at 1.35x. College starters still reach 84–86 by their draft: that's the growth table's speed, reported to the engine chat.
- **Training points** from weekly choices go to the core as a change (`Step.player.points` is added), wear as a level.
  The offseason heals half of a season's wear.
- **Breakthroughs:** one `breaks` per feat fact (major award, first-team All-American, title, record, All-Pro, MVP).
- **Practice drills.** One a week in college and the pros (todo `c:drill:<week>:<drill>` / `p:drill:<season:week>:<drill>`, kind `drill`), before the choice off the field. Ten drills on four mechanics (timing window, reaction cue, pre-snap read, tap rhythm); his ratings widen the window and add time. Score → training points (0–3) and position-coach trust (about ±5). The drill screen is a plain phone screen, not the 3D field: the engine's one-down play is there only for QB, RB, WR and CB, and a field drill should wait until all eight positions work.
- **Combine** is played event by event (kind `combine`, `pre:combine:<event>`), then `pre:combine` (advance) turns them into numbers: his ratings give the base, a played event moves it up to about half a standard deviation either way. Quarterbacks skip the bench.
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

`visit` (v: school), `top3` (v: "AB,AB,AB"), `walkon` (v: school), `media`, `drill.best` (v: drill id), `poscoach.left` / `poscoach.new` (v: name; kept apart from the head coach's `coach.left` / `coach.new`). `coach.left` carries the school's name. Everything else is from CONTRACT.md.

## Story flags these scenes set (for anyone writing a pay-off)

| Flag | Set when |
| --- | --- |
| `calendar`, `september` | The new head coach leaves the old calendar up until a win; he kept the September page |
| `stayed.loyal`, `coach.followed` | His old coach called from the airport and he answered |
| `promise.called` | He told the coach he'd said "start", not "shot" |
| `ball.named` | The fumble ball he carried to class has a name |
| `tackle.horse` | The senior tackle with his daughter's horse drawing inside his helmet |
| `shark.band` | The ball boy's cartoon shark wristband |
| `recruit.tacos` | The recruit he took for tacos, who'll be a problem in two years |
| `pos.said.go` | His position coach told him he'd go pro |
| `walkon.bag`, `walkon.list`, `walkon.check` | The walk-on duffel; his high school coach's list of walk-ons; the check mark |
| `confetti`, `rival.grass`, `parent.cap` | Things kept from title nights and rivalry wins |
| `small.suit` | Wore the recruiting suit to the award dinner |
| `draft.list` | Wrote down every team that passed on him |
| `punt.lesson` | The veteran who got moved inside for covering a preseason punt |
| `cactus` | Waters the veteran's cactus (it flowers years later) |
| `fridays` | The last guy at his new locker brought cinnamon rolls on Fridays |
| `voice.shovel` | Talked back to the talk show about the shovel |
| `sign.kept` | His parent's folded sign from his first pro game (comes back at his last home game) |
| `poster`, `good.chair` | The rookie with his poster; the veteran's chair |
| `folder.paid` | Paid off the loan folder (the main chat's `folder` thread) |
| `wet.socks` | Kept the wet socks for luck |

## Draft calibration (Dec 23, 2026)

128 seeded careers through the shared core (16 at each position, all four backgrounds, the six starter builds in
turn, every game simmed, drills at 65, every training point placed, declaring after three college years), each
drafted into today's real league and its real 2027 class. "Ordinary good career" is that default play.

| | Round 1 | Rounds 2–4 | Rounds 5–7 | Undrafted |
| --- | --- | --- | --- | --- |
| Target (main chat) | 10% | 35% | 35% | 20% |
| All 128 | 4% | 35% | 44% | 15% |
| QB | 0 | 5 | 10 | 1 |
| RB | 1 | 5 | 9 | 1 |
| WR | 0 | 5 | 8 | 3 |
| TE | 1 | 4 | 6 | 5 |
| EDGE | 4 | 10 | 2 | 0 |
| LB | 0 | 5 | 8 | 3 |
| CB | 0 | 8 | 7 | 1 |
| S | 0 | 3 | 7 | 6 |

Before this pass the same careers went 82% in round one (ordinary running backs at No. 1). What moved it:

- Sim growth is the engine's `simGrowth` (same clock as a played game), training points one a week plus six an
  offseason. An ordinary career is about 62 (QB) to 69 (EDGE) overall at the draft.
- College rosters sit lower on the pro scale (`COLLEGE_BASE` 49 + 0.22 × pull: a top program's average starter is
  about 70, a weak one about 58), so a good recruit plays and produces in his second year.
- The scouts' lean (`LEAN` in draft.ts): production is the loudest part (none at all is about 14 under his tools,
  great production up to 7 over), plus testing, interviews, health, and a seeded consensus read of ±9 that no stat
  explains (the reason two similar players go two rounds apart).
- Position on top of Rebuild's own valuation (`POS_DRAFT`): QB +2, EDGE +1.5, CB +0.5, WR −1, TE and LB −3, S −4,
  RB −7. Team need from the real roster is Rebuild's own `needAt`.
- Ceiling shown only as far as production backs it, never more than 18 above his overall.

Great careers (an All-American, a big award) still go in round one; a backup who never started is usually a
late-round pick or undrafted. Re-run with `scripts/draft-check.ts` in this folder (one position a process, four at once); `scripts/gameday/career-life.ts`
runs one whole career.

## Box scores and teammates (Dec 25, 2026)
Every game has a box score now, his team and the other, and it adds up. A simmed game: `simCareerGame` returns `box` from
`box.ts` (`simBox`), which takes the engine's stat lines, puts his career line in, and then evens out the rest (his
passes are shared out to the receivers, a receiver's catches come off the quarterback's teammates, sacks and picks
match across the line, touchdowns stay near the score). A played game: the engine's `CareerSession.result()` fills it.
A week he sits out: `simWithout` runs an engine game without him (`collegeWithout` uses it, no more `quickScore`).
`run.ts` keeps `SeasonRun.boxes` (one per game) and `SeasonRun.mates` (season totals), and `squadOf` turns a finished
season into a `Squad` in `w.squads`. Pro years: the league's own box of his team's game is kept in `pro.boxes` (cleared
when `boxYear` changes), and after a game he plays himself the league's stat lines for that game are swapped for the
real box, so teammates' season totals are the sum of the box scores. Size: a college season's boxes are about 43 KB,
all past teams of a whole career about 23 KB. Tests: `box.test.ts`, `mates.test.ts`.

## What he's told is what he finds (Dec 25, 2026)
Three things from the owner's own freshman year at Houston:
- **The best teams are the best.** `COLLEGE_BASE` 40.6 and `COLLEGE_PER_PULL` 0.34 (were 49 and 0.22): weakest to best
  is 19 points, not 12. A 10-point gap (Houston at Alabama) is an upset about one time in twelve in the game engine
  (`real.test.ts`); a middle program sits where it did. Old saves keep their season's strengths until the next season.
- **Recruiting goes by the real room.** `spotAt` (college.ts) is where he'd stand in a school's actual roster at his
  position. A visit makes a promise only if he'd start or be first off the bench (`promisedAt`), every offer shows
  "You'd be 3rd on the chart" (`hs.spot`), and on arrival a promise is held (`holdPromise`: the men who'd have been
  between him and the first bench spot are capped below him; trust starts at 58). The random `needAt` still moves
  interest, nothing else.
- **A backup's snaps make sense and count.** The first man off the bench (share 0.2 and up) has a series planned. Anyone
  deeper gets in only when the game is decided (17 or more either way after half-time), played (`engine/session.ts`
  `DEEP`) or simmed (`simCareerGame`: about a quarter of the snaps then, none otherwise, grade 62 for a game he sat).
  The pre-game line says which it is (`benchLine`). A few snaps grade as a few snaps (`gradeLine` no longer flattens a
  short game), and a bench player's last three grades move him on the chart twice as much as a starter's (`depthOrder`).

## His guys (Dec 25, 2026)
`guys.ts`. The world adds the two teammates he has done the most with at each level (`linkOf`: what the two of them did
together in a game, summed in `w.links`), he can star three more, and his college rival is added on arrival. In high
school a guy's stars go up with what they do together (up to a star and a half). After he signs, and after a transfer,
`guy:pitch` asks each of them once: `pitchChance` = bond and whether the school would take him (never if it sits 14 or
more above his level). Those who come are put on his roster every year by `seatGuys` (after every `collegeYear`), under
their own id, so they are in his box scores and season stats. The rest get a seeded season line from how good they are
for their school (`awayLine`). Everyone grows a few points a year. When he declares, guys at 60 overall and up go into
the same real class (`guysEnterClass`, called again on draft night), `guysAfterDraft` records who took them, and
`guysProSeason` (from pro.ts `endSeason`) reads each one's year from the league's own stats. Simplifications to know:
his guys stay in college as long as he does, and one who isn't drafted is done. Tests: `guys.test.ts`.
