# Career · Basketball engine — handoff

Owner: the Basketball engine chat (Prompt 3). Branch `claude/career-nba-engine`, merged to main part by part.
Read `docs/career/PLAN.md` and `docs/career/CONTRACT.md` first. This file is what is done, how it works, the
numbers and why, and what is left.

## Status

| Part | What | State |
| --- | --- | --- |
| 1 | Builder tables, all five positions | **Done** |
| 2 | Engine reads all 22 in a career game; mapping to the league's 14 | **Done** |
| 3 | Playing as one player | **Done** (first balance pass; see "What is left") |
| 4 | Full game and Moments, `GameResult` | **Done** (badge progress is filled in by Part 5) |
| 5 | Badges | **Done** |
| 6 | Animation sets | **Done**: 32 sets, each looked at in recorded frames (see "What is left" for the ones not built) |
| 7 | Growth and wear numbers, simulated careers | **Done**: 1,000 careers per archetype, both ways of playing (numbers below) |

## Files

| File | What |
| --- | --- |
| `index.ts` | exports `engine` (the EngineKit) |
| `kit.ts` | puts the kit together |
| `attrs.ts` | the 22 notes, `to14` (22 → the league's 14), `overall22`, `tendOf`, feel (`iq`) |
| `tables.ts` | body ranges, limits, floors, costs, ties, pool, archetype names, plays-like, starters, `start` |
| `starters-data.ts` | the 30 starter builds, **written by** `scripts/career-nba/starters.ts` |
| `like-data.ts` | 160 real players for "plays like", **written by** `scripts/career-nba/like-data.ts` from the Rebuild pack |
| `growth.ts` | growth groups, age curve |
| `player.ts` | `toGame(player)`: the created player as the game engine's `PPlayer` (the 14, tendencies, `cx`, look) |
| `game.ts` | `CareerGame`: one career game, Full or Moments (the engine carries it, he plays stretches) |
| `grade.ts` | `Grader`: grades each possession on his own job; what each graded thing is worth (`WORTH`) |
| `result.ts` | `finish` (the `GameResult`), `wearOf` |
| `badges.ts` | the 41 skill badges and 5 signature abilities: names, needs, how earned, loadout cost, `badgesOf` for real players, `badgeXp` / `simBadgeXp` |
| `thumb.ts` | a scripted thumb for tests and scripts |
| `anims.ts` | the animation sets: slots, requirements, `animsOn` (what is on for a game) |
| `tables.test.ts`, `player.test.ts`, `game.test.ts`, `badges.test.ts`, `anims.test.ts` | the rules below, as tests |
| `src/components/career/nba/engine/game-screen.tsx` | the game screen (`GameScreen` in `index.ts` loads it on demand) |
| `src/lib/rebuild/nba/play/career.ts` | the add-on inside the game engine: `Fine` (the finer ratings), `CareerExt` (`PPlayer.cx`), `fineOf` |

Scripts (`scripts/career-nba/`): `builder-check.ts` prints every starter and the best build per body (tune by it);
`starters.ts` re-saves the starters (run after changing a recipe, the pool, a cost or a body number; the test
fails if the saved copy is stale); `like-data.ts` re-reads the pack.

## Part 1: the builder

**Body.** Height by position: PG 5'9"–6'5", SG 6'0"–6'7", SF 6'3"–6'10", PF 6'6"–7'0", C 6'8"–7'4".
Weight: 25 lb under to 40 lb over what is normal for the height (`normalWeight`: 195 lb at 6'3", 6.5 lb an inch).
Wingspan: one inch under height to eight over.

**Limits (`maxOf`).** One table (`BODY`) for every position: each attribute has a limit for a 6'6" player of
normal weight and +4" wingspan, and moves per inch of height, per 10 lb over normal, per inch of extra wingspan.
Taller: better inside, on the glass and at the rim; worse handle, speed and shooting. Heavier: stronger and better
in the post; slower, less lift, less stamina. Longer arms: blocks, steals, boards, defense, dunks; worse jump shot.
Limits run 45 to 99.

**Floors.** 44 under the limit, plus a lift by position (PG 0, SG 4, SF 8, PF 8, C 4), never under 25. The lift is
there because wings and bigs need more different skills for the same overall; with it the best build at every
position tops out at 93 to 95.

**Cost.** One point of ceiling costs 1 (to 70), 2 (to 80), 3 (to 87), 4 (to 92), 6 (to 96), 9 (to 99). The body's
five (speed, acceleration, vertical, strength, stamina) and free throws cost about half: 1 (to 80), 2 (to 92),
3 (to 96), 5. The last points before this body's limit cost +1 (inside six) and +2 (inside three).

**Ties (`LINKS`).** Each point of `a` above its floor lifts `b`'s floor by `ratio`, free (round down; the biggest
lift wins; ties chain). Three → mid and free throw; mid → free throw; lay-up and post → close shot; post and
interior D → strength; dunk and block → vertical; handle → speed with ball → speed ↔ acceleration; pass accuracy →
vision; offensive → defensive rebound. **The screen should use `floorsOf(build)`, `tidy(build)` and
`spentOf(build)` from `tables.ts`** rather than re-doing the tie math (`BuilderTable` has no slot for them; asked
for in REQUESTS.md).

**Pool.** 700 for everyone. A build that spends it only for overall reaches 93–95 at its ceilings; a build with a
real identity reaches about 92. 99 needs breakthroughs.

**Overall.** `overallOf(to14(ratings), pos)`: the league's own formula on the folded-down 14, so the number means
what it means for a real player. `to14`: finishing = his four finishing skills, best counting most (40/30/20/10);
handling = handle 70% + speed with ball 30%; passing = accuracy 55% + vision 45%; athleticism = speed 32% +
acceleration 26% + vertical 24% + strength 18%; the rest straight across; feel = `iq`.

**Feel (`iq`).** A 23rd key, kept beside the 22 in `now` and `ceil` (ceiling always 99). No builder point buys it;
it only grows from the `feel` growth group (games played, film). `start()` returns it (47 at 18). When a ratings
record has no `iq` (a ceiling on the builder screen), overall assumes 86, a veteran's.

**Archetype (`archetypeOf`).** Eight facets (shooting, finishing on the drive, post, playmaking, perimeter D, rim
protection, rebounding, speed and leaping). Each is scored by how much of what the body allows was bought. Top
facet clear of the next by 20 points: a one-word name (Sharpshooter, Floor General…). Otherwise a two-part name
from the top two (3-and-D Wing, Shot Creator, Paint Anchor…). Everything level: All-Around.

**Plays like (`likeOf`).** Nearest three real players by the shape of the 14 (what he is good and bad at, not how
good) and height, own position first.

**Starters.** Six a position. Each recipe names its calling cards; they are bought first, then the rest of the pool
goes where it adds most overall, capped so the build keeps its shape. The calling cards are pushed as far as they
can go with the build still reaching a 92 ceiling overall, so **every starter is 91–93** (the PLAN's "no archetype
more than 2 from the others").

**A new player (`start`).** Skills a fifth of the way from raw to ceiling at 18, legs six tenths; all the way by
26 (the test drive). High school seniors come out 56–61 overall.

## Part 2: the game reads all 22

A created player goes into a game through `toGame(player)`. He carries two things:

- `a`, the league's 14 (from `to14`), so league sims, the box score, AI decisions and everything written for real
  players work on him unchanged.
- `cx.f`, thirteen finer ratings the played game (`HoopSim`) reads directly. `fineOf(pl)` gives them for anyone:
  his own for a career player; for everyone else the league skill each came from, so **a game without a career
  player plays exactly as before** (the existing replay tests pass untouched).

| Rating | What the played game does with it |
| --- | --- |
| Close shot | make chance on shots at the rim from a standstill |
| Driving lay-up | make chance on lay-ups on the move (blends with close shot by his speed) |
| Driving dunk | make chance on dunks; with vertical and height, how far out he can take off (`dunkReach`); under about 60 with ordinary legs he doesn't dunk |
| Post control | make chance close in with a man on his back and his feet set |
| Mid-range, three, free throw | as for everyone (the league's own numbers) |
| Ball handle | how far a dribble move goes, how long it freezes the defender, losing it on a move, strips |
| Speed with ball | top speed while dribbling (speed × 72–96%) |
| Pass accuracy | how hard and flat the pass is thrown; with vision, how often it is picked off |
| Vision | with accuracy, picked-off chance (Part 3 adds which teammates are shown open) |
| Interior D, perimeter D, steal, block, both boards | as for everyone |
| Speed | top speed without the ball |
| Acceleration | how quickly he gets to speed and stops |
| Vertical | jump height on shots, contests, rebounds; dunk range |
| Strength | who gives way when bodies meet (only in a game with a career player in it); finishing at the rim through a defender |
| Stamina | how fast his legs drain (about ±1.4% a point around 75) |
| Feel (`iq`) | the league's `iq`: reaction time on defense, fouling, help. `feelOf(now, age)` is never less than his years alone would give |

The name on the player is `cx`, not `c`: league players already use `c` for their contract.

Look: `lookOf` passes skin, hair, beard, body shape and arm tattoos to the model when their ids are ones the
basketball model already knows (appearance.ts `HAIR`, `FACE`, `BUILD_RANGE`); anything else falls back to the
model's own steady choice. Gear: `toGame` puts the outfit's picks on him as `cx.gear`; the model itself keeps only
the headband (the world's `gearLook`) and the world's `dress()` cuts the rest into his body in `player3d.ts`
(one line, career players only). A career game always uses the new players (`forceNewPlayers` in
`gameday/mocap.ts`, on while the career game screen is up), because looks and gear only show on them.

## Part 3: playing as one player

Everything is an add-on inside the played game (`HoopSim`) that only switches on with `SimOptions.career`
(`{ team, id, chem, trust }`). Without it nothing changes.

- **The buttons only ever reach him.** `pin()` hands control back to his player (or to nobody while he sits)
  whatever else tried to take it. The computer runs the offense whenever a teammate has the ball, and plays his
  four teammates on defense. He can't switch defenders or change the coverage.
- **On the ball:** the full controls (shoot with timing, pass, dribble moves). Play cards show only when the coach
  trusts him (`trust` 55+).
- **Off the ball:** the stick moves him. Three calls (`sim.call(team, CALLS.x)`): CALL for the ball, CUT (his
  defender is a beat late, by the defender's feel), SCREEN (he goes and sets one on the ball handler's man; the ball
  handler comes off it). GET A SCREEN brings a big man to screen for him (with the ball it is a pick and roll).
- **On defense:** he guards his own man (hands off, the computer keeps him in front; the stick takes over), CONTEST
  and STEAL are his.
- **Teammates find him** (`ai.ts` `cpuOffense`): a pass to him is worth more the more they trust him right now
  (`sim.cred`, which starts at `ask.chem` and moves during the game: +3 a basket, +4 an assist, +2 a steal,
  −5 a turnover, −3 a forced shot), more again when he is calling for it open, and it comes at once instead of on
  the next beat. A cutter with a step on his man gets it at the rim.
- **The coach** (`CareerGame`): `ask.role.share` is his share of the minutes and `ask.role.starter` whether he
  starts (`planWith` builds the rotation around that with the league's own rotation code). `ask.trust` 55+ puts him
  in the closing five; under 30 takes him out of it. Inside a stretch the coach sits him for fouls (2 in the first
  quarter, 3 in the second, 4 in the third, 5 until the last four minutes, 6 always), for dead legs, or (trust
  under 45) for a bad night; he then stays sat for a while.
- **Grading** (`grade.ts`): only his own job. His shots by how good the look was (a good shot that misses is still
  a good shot; a forced one costs him even if it drops less), passes that led to baskets or good looks, turnovers,
  beating his man, screens that led to a basket, cuts; on defense his own man's shots (contested or left open),
  being beaten off the dribble, help, steals, blocks, rebounds, fouls. A teammate's miss or turnover never counts.
  The grade is the average worth of what he was graded on (`gradeOf`): 62 is an ordinary night, 90 takes a lot of
  good and little bad, and a center with six touches is judged on those six.

## Part 4: Full game and Moments

**One decision to know about.** A career game is always a whole, real-length game played by the league's own
engine (`NGameSim`, the one that sims every other game), with him in the rotation. The person plays **stretches**
of it by hand; the engine plays the rest, including his other minutes on the floor, at his ratings. Why: the
playable game runs about a quarter faster than a real one and a hand-played star scores at will, so a game played
start to finish by hand gives stat lines nothing else in the league can match (and would take 35 minutes, not 10).
This way the final score and his line are a real game's, sims and played games sit on one scale, and season
averages, awards and records mean something. It is the same idea as a played franchise game.

- **Full** (`runsFor`): the end of each of his runs on the floor, 2:30 a quarter and 3:00 to finish the game,
  about 10 minutes of basketball by hand. Overtime: the last 1:30.
- **Moments** (`momentsFor`): four to six short ones picked from where the coach has him: his first minute, 0:45
  before the half, a minute early in the third, 0:40 to end the third, and winning time (the last 2:00 if he
  closes). About four minutes.
- Between stretches a card shows the score, his line so far and what the next stretch is. "Sim the rest" hands
  the remainder to the engine. Leaving counts for nothing (`onQuit`).
- Below the pros the engine plays slower trips (`LEVEL_PACE`: high school 1.55, college 1.3), so scores are that
  level's; his minutes are shown on that level's clock (32, 40, 48).
- **Same game as the Sim underneath.** The engine game is set up exactly the way the world's Sim sets one up
  (`world/sim.ts` `boxOf`): same rosters at the same level (8, 10 or 12 minute quarters, that level's pace and
  shooting), the same lift for a star among schoolboys, the same seed.
- **What comes back** (`result.ts` `finish`): the stats by the contract's keys, the grade and plays from the
  grader, growth, badge progress, wear, moments and `goals` checked against the line.
  - Growth = what the grader saw him do by hand × `HAND_GROWTH` (0.34) + his line in the engine's minutes counted
    exactly as the world's Sim counts a line (`growthOf`) at the Sim's 70%, all × the world's weight for the level
    (`GROWTH`: high school 1.3, college 0.6, pro 0.2). Measured: a Full game is worth about 1.4 to 1.5 simmed
    games, Moments about 1.2 to 1.3.
  - Wear and the chance of an injury use the world's own formulas, plus a little for contact the grader saw.
  - Moments: the world's list (`triple`, `double`, `pts40`, `pts30`, `threes`, …) plus `clutch` (a go-ahead or
    tying shot in the last 24 seconds, by hand) and `poster`.
- **The brake on a hand-played scorer.** A defense notices who is hurting it (`sim.attention()`): once he is
  scoring by hand faster than a star does (four points, then three for every four minutes played by hand tonight)
  his man plays tighter, his own looks get harder (up to 14 points of make chance), a second defender comes at
  him with the ball, and the teammate he finds out of it gets a better look (up to 4 points). The screen says
  "They're keying on you". Measured with a good scripted thumb on a 23-year-old guard: about 25 points a game
  played Full against 15 simmed (it was 38 before the brake).

To start a game by hand (tests do this): `new CareerGame(ask)`, then loop `carry()` → `tick()` each step until it
returns true → `settle()`; `result()` at the end. `Thumb` presses the buttons for a script.

## Part 5: badges

41 skill badges in six groups (Finishing 9, Shooting 9, Playmaking 7, Defense 8, Rebounding 3, Physical 5) and 5
signature abilities. `badges.ts` has every name, what it does, what it needs and how it is earned.

- **One number each.** `FX` in `src/lib/rebuild/nba/play/career.ts` is the whole table: badge id → five numbers
  (Bronze … Legend), with a comment saying what the number is. Each is read at exactly one place in `sim.ts`
  (search for the id): most in `shotBadges` (everything added to a shot's make chance as it leaves his hand), the
  rest where they apply (`doMove`, `doReach`, `passRisk`, `openness`, `move`, `bodies`, `rebound`, the block and foul
  rolls). The line shown under each rarity is written from that number, so text and game can't drift.
- **Only in a career game** (`sim.bx` returns 0 otherwise), and for **everyone in it**: real players get the
  badges their ratings earn (`badgesOf`: the highest rarity whose requirements they meet, never Legend, no more than
  a loadout their overall would hold).
- **Requirements.** Each rarity needs ratings: the Bronze level in `badges.ts`, then +8, +15, +21, +26. Some need a
  body (Post Hook 6'5"+, Rim Protector 6'6"+, Post Lockdown 215 lb+, Brick Wall 220+, Immovable 235+, Own the
  Glass 6'6"+). The builder's slider markers (`table.unlocks`) come from these.
- **Earned by doing it.** `badgeXp(did, line, won, sig)`: the grader counts what he did by hand (contested makes,
  corner threes, timed moves that beat his man, stops, picks, putbacks…) and each badge has its own sum; his whole
  stat line adds a little, which is all a simmed game has (`simBadgeXp(pos, stats, level, won)`, exported from
  `index.ts` for the world's Sim). Progress is weighted by level like growth (`XP_RATE`). Rarities need 15, 60, 160,
  340, 600: a badge he uses most nights is Gold-ready in about two pro seasons, if his ratings are.
- **Loadout cost** 1, 2, 3, 4, 6 (the strongest eleven: 1, 2, 4, 5, 7). Signature abilities cost nothing; he picks one.
- **The flash.** When one of his badges changes something the game adds `{ k: "badge", e, id }` to its events (once a
  trip per badge). The game screen pops the name; the final card lists the ones that fired; `GameResult.fired`
  counts them.
- **Signature abilities** (In the Zone, Downhill, Lock In, Maestro, Own the Glass): good plays charge a meter
  (`SIG_CHARGE`: a basket 13, a three 17, a dunk or a steal or a block 18, an assist 16, a rebound 6 to 9; a
  turnover −12, a forced shot −8). At 100 it lights for 25 seconds and starts again from nothing. The meter is on
  the game screen.

## Part 6: animation sets

32 sets in eight slots. Ratings gate them, he picks one per slot (`CareerPlayer.anims`: slot → set id), and
`animsOn` puts only the ones he qualifies for on the player (`cx.an`). A set he no longer qualifies for falls back
to the plain one (dunks: to the best he can do).

| Slot | Sets (what they need) | What changes |
| --- | --- | --- |
| Jump shot release | Set Shot, Textbook (free), Quick Release (mid 78), Lightning Release (mid 86, three 84) | **Release speed**: 42, 38, 34, 31 steps to the top of the jump (`RELEASE`). Faster is harder to get a hand on; the Set Shot has a wider perfect window. The drawn shot keeps time with it. |
| Dunks | One-Hand Flush (dunk 60, vertical 60), Two-Hand Power (64, strength 62), Tomahawk (80, vertical 76), Windmill (90, 86) | How it is thrown down. The flashier ones hang a step or three longer (`DUNK_STEPS`), which a shot blocker also gets. |
| Lay-ups | Off the Glass (free), Finger Roll (lay-up 72), Floater (74, close 68), Euro Step (80, acceleration 74), Reverse (86, vertical 68) | Finger roll: a low scoop off an outstretched hand. Floater: a high-arcing runner from 5 to 11 feet that is blocked 40% less. Euro step: a step to the side and back across on the way up, 12 points more open at the release. Reverse: from the side, under the rim to the far side, blocked 30% less. |
| Dribble moves | Fundamental (free), Shifty (handle 78, speed with ball 74), Elite Handles (90, 86) | Each move takes 2 or 3 fewer steps and the next one is ready 4 or 8 steps sooner (`HANDLES`). Speed only: the moves are drawn the same. |
| Post moves | Face Up (free), Fadeaway (post 76, mid 76) | With a man on him inside 17 feet he drifts back off him as he shoots and is 15 points more open. |
| Passes | Two Hands (free), One-Hand Whip (pass accuracy 72), No-Look (78, vision 82), Behind the Back (86, handle 82) | How the pass is thrown. Looks only. |
| Blocks | Straight Up (free), Chase-Down (block 76, speed 78, vertical 76) | He can block a shot from behind when he arrives at a run. Drawn as the usual block. |
| Celebrations | Flex, Three to the Sky, Fist Pump, The Shrug, Quiet Now, Point to the Passer, Salute, Rock the Baby (all free) | What he does after a dunk or a three. |

- The numbers are in `rebuild/nba/play/career.ts`, each read at one place in `sim.ts` (`styleOf` decides which
  chosen move a shot is). The drawing reads the same ids: `ShotState.st` in `player3d.ts` (both the classic players
  and the new recorded-movement ones), the pass style and the celebration in `court3d.ts`.
- **Looked at before counting:** `scripts/career-nba/preview/lab.tsx` plays one set at a time, stepped by a script;
  `clips.cjs` saves a frame every few steps from a close side camera and `sheet.py` / `group.py` tile them. Every
  set above was looked at that way on the classic players, and the dunks, finger roll, reverse and fadeaway on the
  new players too. Dropped for not looking different enough: a hook shot.

## Part 7: growth, age and wear

`growth.ts` is the whole table: which ratings a growth group feeds (`GROWTH_GROUPS`), what age does (`ageCurve`)
and what fades (`PHYSICAL`). `result.ts` has what a hand-played game is worth and the wear.

- **Growth by age**: 1.25 up to 19, sliding to 0.97 at 23, 0.81 at 27, then down to 0.2 from 30 on.
- **By position** (`POS_GAIN`): PG 1.34, SG 1.3, SF 1.17, PF/C 1.12. A big man's box score pays more growth than a
  guard's for the same quality of night, so guards are evened up.
- **Fade**: nothing through 30. Then 1.4 points the first year and 1 more each year after (2.4, 3.4 … up to 7 a
  year), off everything in `PHYSICAL`: speed, acceleration, vertical, stamina, speed with the ball, dunk, lay-up,
  close shot, perimeter and interior defense, steal, block, both rebounds. Shooting (mid, three, free throw),
  handle, passing, post moves, strength and feel never fade. Heavy wear makes it faster (the shared core's rule).
- **Hand-played games**: `HAND_GROWTH` 0.34 per graded good play on top of the stat line; a well-played Full game
  comes to about 1.45 simmed ones.
- **Wear**: the world's formula plus contact (drives, post-ups, charges taken) in `wearOf`.

**The check**: `bun scripts/career-nba/careers.ts 1000` (add a position to run one; five side by side take about
25 minutes). 1,000 careers for each of the 30 starter builds, once played well (every game Full and played well,
good drill scores) and once average (every game simmed, ordinary drills). Results, Dec 23:

| Target in PLAN.md | Result |
| --- | --- |
| Well played reaches his ceilings about 26 | 100 to 105% of the climb at 26 at every position (feel carries him a point or two past the builder ceiling); about 90% at 24 |
| Average played, about 85% | 69 to 86% at 26 (most builds 75 to 82), and he tops out at 28 to 30 at 86 to 92 overall against ceilings of 91 to 93. Guards who live on the dribble are the slowest |
| Well built and well played peaks 90 to 95 | Median peak 92 to 95 for all 30 builds |
| 99 is rare | 0 in 60,000 careers without breakthroughs. It needs breakthroughs, as planned |
| No build's median peak more than 2 from the others at its position | Well played: spread of 1 to 3 points across the six builds (C is 3: Stretch Rim Protector 95, Post Scorer 92). Average played: 2 to 4 |
| Physical ratings 6 to 12 below peak by 34 | About 10 (7 from age alone, the rest wear) |

By age, well played, overall (median): guards 94 at 30, 90 at 34, 86 at 36, 81 at 38. Wings 93, 88, 83, 76. Bigs
93, 86, 79, 71. Bigs fall hardest because more of what they do is legs. A whole real career through the shared
core (`bun scripts/gameday/career-life.ts nba SG 1 11`): 93 at 30, 91 at 32, 88 at 34, 85 at 35, 83 at 36, retired
at 36 (it was a flat 90 to 36 before).

Not perfect: the average-played player is a bit short of 85% at 26 at guard, and the Post Scorer center peaks 4
below the best center when simmed (the league's stat lines don't reward a post game much).

## Decisions the owner should know

- Feel for the game is not in the builder at all (his instruction), so two players with the same build differ by
  how much they have played and studied.
- A career game is a real-length game the engine plays, and he plays stretches of it by hand (Part 4 above says why).
- A slasher or post scorer can't out-rate a shooter on paper: the league's overall formula values shooting,
  handling and defense most. Starters are balanced to the same overall anyway; the athletic builds get their
  edge in the game itself (dunks, speed, badges).

## What is left

- `game.ts` still carries its own `atLevel` and `planWith`. The world now exports its own, but they have moved on
  (its Sim gives a school star a bigger share of the offense, `sidesOf`), so a played school game and a simmed one
  are no longer set up exactly alike. Switching `CareerGame` to `sidesOf(ask)` is the fix; it changes game balance,
  so it wants a fresh look at scoring by hand afterwards.

- Aging: training points can still buy back some of what age takes (the shared core's `place` doesn't know about
  fading). Football engine asked Main to make that cost more; the same change would help here.
- Average-played guards reach about 75% of their climb by 26, not 85% (they get there by 28 to 30).

- A good thumb still scores about 70% more by hand than the same player simmed (25 a game against 15). The brake
  (Part 4) keeps it from being 38; it may want tightening once people have played.
- Badge numbers are first-pass sizes. None has been tuned against real play.
- Animation sets not built: a hook shot and other post moves (drop step, up-and-under), a 360 and a reverse dunk,
  different-looking dribble packages (the three sets differ in speed only), a chase-down block of its own, entrances.
  32 sets are in against the plan's "about 60".
- The no-look pass and the salute are subtle from the game camera.
- Nobody has played it on a real phone yet. Looked at in a desktop browser at 844x390 and 390x844 only
  (`scripts/career-nba/preview/`).

## Asked of other chats (see docs/career/REQUESTS.md)

- Main: keep `iq` in `now`/`ceil` (ceil 99); builder screen to use `floorsOf`/`tidy`/`spentOf`.
