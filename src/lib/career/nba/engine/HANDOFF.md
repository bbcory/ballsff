# Career · Basketball engine — handoff

Owner: the Basketball engine chat (Prompt 3). Branch `claude/career-nba-engine`, merged to main part by part.
Read `docs/career/PLAN.md` and `docs/career/CONTRACT.md` first. This file is what is done, how it works, the
numbers and why, and what is left.

## Status

| Part | What | State |
| --- | --- | --- |
| 1 | Builder tables, all five positions | **Done** |
| 2 | Engine reads all 22 in a career game; mapping to the league's 14 | **Done** |
| 3 | Playing as one player | Not started |
| 4 | Full game and Moments, `GameResult` | Not started |
| 5 | Badges | Not started |
| 6 | Animation sets | Not started |
| 7 | Growth and wear numbers, simulated careers | First numbers in `growth.ts`; not checked yet |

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
| `tables.test.ts`, `player.test.ts` | the rules below, as tests |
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
model's own steady choice. Gear slots it understands today (`gearLook`): `headband` (wide/thin/none) +
`headbandColor`, `armSleeve`, `wristband`, `kneePad`, `legSleeve` (none/left/right/both), `goggles` (on/off),
`shoeColor`, `sockColor`.

## Decisions the owner should know

- Feel for the game is not in the builder at all (his instruction), so two players with the same build differ by
  how much they have played and studied.
- A slasher or post scorer can't out-rate a shooter on paper: the league's overall formula values shooting,
  handling and defense most. Starters are balanced to the same overall anyway; the athletic builds get their
  edge in the game itself (dunks, speed, badges).

## Asked of other chats (see docs/career/REQUESTS.md)

- Main: keep `iq` in `now`/`ceil` (ceil 99); builder screen to use `floorsOf`/`tidy`/`spentOf`.
