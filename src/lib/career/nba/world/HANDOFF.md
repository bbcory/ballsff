# Career · Basketball world — handoff

Owned by the Basketball world chat. What is built, what is not, and every call made along the way.

## Status

| Part | State |
| --- | --- |
| 1 Sim results | Done |
| 2 High school | Done |
| 3 College | Done |
| 4 The draft | Done |
| 5 Pro career on the Rebuild NBA league | Done |
| 6 Gear on the model | Done, waiting on one small hook from the Basketball engine chat (REQUESTS.md) before it shows |
| 7 Drills and combine as mini-games | Done: ten drills, four combine events, and workouts (a private workout is one of the drills) |
| 8 Scenes | Done: 170 (50 college life, 29 college games, 18 draft, 42 pro life, 31 pro nights and last years) |

Not done: the log line the contract asks for at the end of `src/lib/AGENTS.md` (this chat isn't allowed to edit that file; the owner has been told).

## Files

| File | What |
| --- | --- |
| `index.ts` | `world`, and `ready` (loads the league data file; loading this module in a browser waits for it) |
| `kit.ts` | WorldKit assembled: `create`, `now`, `act`, `ask`, `played`, season view, people, card, coaching, nudge |
| `state.ts` | The world's JSON shape and `Log`, which gathers what a step did |
| `ratings.ts` | Him as a league player (id `me-…`). The 22 to 14, tendencies and overall come from the engine's `attrs.ts` |
| `sim.ts` | `WorldKit.sim`: the whole box score by the Rebuild NBA engine, tuned per level (`LEVELS`), grade, growth, moments, injuries |
| `schools.ts` | 349 schools: name, letters, colors, conference, prestige, state, rival |
| `people.ts` | Made-up names, rosters and coaches |
| `league.ts` | The NBA league behind the career, the draft class, made-up college stars |
| `week.ts` | The ten drills, the weekly choice, training points, trust, his share of the game, goals |
| `hs.ts` `college.ts` `draft.ts` `pro.ts` | The four stages |
| `gear.ts` `gear-look.ts` | What he can wear, and the part of it the model draws by itself (the headband, because hair is pressed under it) |
| `components/career/nba/world/gear3d.ts` | Draws the gear. Each piece is cut out of his own body mesh and lifted off it, so it fits any build and bends with him |
| `scenes*.ts` | The scenes, and `scenes-kit.ts`, the short way they're written |
| `drills.ts` `drill-thumb.ts` | The drills as things he plays (pure), and a scripted thumb for tests |
| `components/career/nba/world/drill-screen.tsx` | `DrillScreen`: draws a drill on the game's court with the game's buttons |
| `testkit.ts` | Plays whole careers through the shared core, for tests |

## When it happens

- A career made now: high school is last season (2025-26), his freshman year is the real 2026-27 season, and the first
  draft he can enter is June 2027. His rookie year follows in the same league with its real clubs, players and contracts.
- The league starts on the day the data file was built and waits there until his college season catches up to it. No
  year is ever shifted or relabelled.
- The 2027 class is the real one from the file plus him. Real prospects appear only there: mocks, the board and draft
  night. They never play in his high school or college games and never speak.
- While the class is real, college's national stars (award races, top opponents) are made up. From the next class on,
  the prospects are made up too, so they are the stars.
- The rival can't be in the 2027 class (that would mean renaming a real person or adding a second made-up one), so he
  turns pro the year after him.
- `create` takes `year` as the fall of his senior year. A career made after the data file's draft has passed starts later,
  and the league plays its own seasons on until he gets there.

## Calls made

- **Coaches are made up in a career's league.** They talk to him, and the story guide says no real coaches. Their
  ratings and systems stay.
- **The cast** hands over only people this world decides: high school coach, coaches, a teammate, the rival, the agent he
  signed with, the general manager and the owner. Family, the friend from home, the writer, the show and the veteran
  are the story's. No real player is ever in the cast.
- **Watch mode for the league** (`save.watch` in `src/lib/rebuild/nba/save.ts`): nobody runs a club, so no inbox and no
  "your team" news. `save.hold` keeps the league from signing, waiving or retiring him: those are his decisions. Both are
  only ever set by a career.
- **Growth and wear per game** are `growthOf` × `GROWTH` in `sim.ts`; the engine chat counts played games from the same two. Measured
  over whole careers with every game simmed: about 58 leaving high school, mid 60s after a year of college, low 80s at
  24, a peak near 90. Playing the games gets there sooner. Training points taper after the sixth season (`trainRate`).
- **Clutch** in a sim: a win by three or fewer where he had the ball a lot has a seeded chance of being his.
- **Skipping ahead** plays every game for real. The step hands back `results`, one per game (see REQUESTS.md).
- **Undrafted** is a real path: two-way offers, camp invites, the G League.

## Size and speed

A career's save is about 1.2 MB. Turning the page on a season takes about a second, because the whole league's summer runs.

## Facts added

`regional` (v: win/loss) the last high school game. `game.big` values: `triple`, `double`, `pts40`, `pts30`, `threes`,
`boards`, `assists`, `blocks`, `steals`, `clutch`, `showcase`. `title` also uses `conf.season` and `regional`. `season.over` (v: how it ended) college and pro. In the pros
`coach.fired` and `coach.new` are filed when his own club changes coach. `mock` is filed at every mock between declaring
and draft night (v: 0 = not in it).

## Scenes

Every scene plays once in a career; only posts and headlines come back, years apart. `scenes.test.ts` builds a career for
each one in which everything it asks for is true and checks that it plays, that every flag it waits for is set somewhere,
and that no line repeats across all chapters. A whole simmed career shows him 70 to 100 scenes.

Flags other chats can use: `pinnie` (washed/signed/brag), `napkin` (returned/kept/threat), `no-backup.asked`,
`said.goodbye`, `boxes`, `trumpet`, `wasnt.ready`, `hosted`, `net.string`, `ampio`, `fish`, `bread.truck`, `bucket`,
`accordion`, `asked.for.help`, `voice.halfway`, `voice.sorry` (pays off `voice.doubt`), `suit`, `ways` (pays off
`folder`), `truck.ad`, `plate`, `the.card`, `the.bus`, `last.note`, `water.heater`, `lamp`, `lamp.given`, `donuts`,
`unpacked`, `rick`, `wrong.list`, `wrong.tape`, `boarding.pass`, `cantaloupe`, `fa.want` (win/paid/home),
`friend.never.asks`, `plant.year`, `palm.tree`, `fish.book`, `first.ball`, `rival.pro`, `poster`, `ankles`, `one.more`, `tour`.

## Drills

`Drill` sets up small scenes in the game's own `HoopSim` and scores each rep 0 to 1: shooting (timing plus the make), one
on one with the ball, a three-man pick and roll, one on one without it, a ball coming off the rim, and runs around
standing men. Same seed and presses = same score. Average thumb, measured with `DrillThumb`: 58 to 75 on most, 45 to 55
on box-outs, 75 to 90 on the clocked ones (a script steers straighter than a person). The sprint is run to half court
(the practice floor ends there) and shown as a three-quarter time. In drills his handle never counts as less than 64, so
nobody loses the ball just for trying a move.

## Played through the real screens (Dec 23)

What tapping a career through at phone size turned up, and what changed:

- What a coach says before signing is worked out from that school's real rotation (`roleAt`), so "you'd start" is true. A promise made on a visit can still be broken; that's a story.
- Blue-chip kids start with three offers from bigger programs, and at least some calls come from schools where he'd play.
- League games alternate home and away. They used to come nine in a row.
- Game targets come from what he's good at (points, boards, assists, threes, steals, blocks).
- Skipping ahead leaves one line: the team's record and his averages. Nothing in it says "tonight".
- Interviews never repeat a team, or a question until all nine are used. Day-off lines rotate without repeats (eight a choice).
- `scenes-week.ts`: 38 scenes for ordinary weeks, hung on `dayoff`, `streak`, `bench.long`, `form`, `deadline`, `break`, `opening`.
- Hall of Fame: `w.book` keeps every fact `legacyOf` counts, and `retire` votes with `hofVote`. A Sim game's growth depends on its grade (`learned` in `sim.ts`). That number is sensitive. With the engine's aging of Dec 23 and the stricter shared score, 0.71 put 7 of 13 careers in and 0.64 put 4 of 17 (everything simmed, drills at 65). Check it again whenever growth or aging changes.

