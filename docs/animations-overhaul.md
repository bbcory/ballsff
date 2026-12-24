# Player movement: what is there and what is changing

Branch `claude/animations-overhaul`, started Dec 23, 2026. The skeleton is in `docs/skeleton.md`.

## What there was
**Shared by both sports:** a library of 5 min 42 s of recordings (106 pieces) that picks the best next moment eight times a second
(`match.ts`), and 17 single moves. All of it is Carnegie Mellon motion capture.

| Move | Where it came from (recording) |
|---|---|
| Walk, jog, run, sprint | 35_01, 16_35, 09_01, 102_10 |
| Back up, defensive stance, slide | 141_31, 102_24, 102_27 |
| Starts, stops, cuts, turns | library: subjects 09, 16, 69, 102, 104, 127, 128, 141, 143 |
| Dribbling, crossover, between the legs | library: subjects 06, 86, 102 |
| Jump shot, free throw, layup, spin | 124_05, 124_04, 124_06, 102_11 (arms are then drawn over by hand) |
| Throw, fall back, dive (football) | 33_01, 90_17, 127_23 |

**Drawn by hand in code, no recording:** basketball dunks, passes, catches, contests, rebounds, blocks, behind the back,
in-and-out, hesitation, celebrations. Football routes and runs come from the library; stances, blocks, tackles, catches, stiff
arms and celebrations are drawn in `stage3d.ts`. There are no recorded tackles, blocks, kicks or getting up.

## What looked wrong (basketball)
1. **Feet on their edges.** In nearly every recording a planted foot is tipped 10 to 35 degrees onto its side. It came from
   moving the recordings onto our skeleton. It makes them look knock-kneed and makes shoes hover.
2. **Claw hands.** Fingers move as one stiff paddle, so nothing is ever gripped.
3. **Shots don't belong to the body.** The recorded jump shot and layup are good, but the arms were replaced with drawn ones that
   run on their own clock.
4. **The dunk** straightens both arms overhead while he is still crouching on the floor, then floats.
5. **Standing still is frozen:** a loop half a second long, feet together.
6. **Backing up** on offense, his arms hang dead.

## Licences checked (Dec 23, 2026)
| Source | Can we use it? | Why |
|---|---|---|
| Carnegie Mellon motion capture | **Yes** | Their page: "free for all uses"; it "may be copied, modified, or redistributed". The recordings themselves may not be resold. Read in the Internet Archive copy, their site was down |
| 100STYLE | **Yes, with credit** | CC BY 4.0 |
| ACCAD, Ohio State | **Yes, with credit** | CC BY 3.0 |
| Quaternius, KayKit, Mesh2Motion | **Yes** | CC0, but game-style moves, no basketball |
| Moves we make ourselves | **Yes** | Ours |
| Unreal's own animations (Lyra, mannequin, Game Animation Sample) | **No** | Treat as Unreal only. Epic's current terms page could not be opened |
| Mixamo | **No** | Fine inside a game, not as files in a public repo |
| Fab store, Rokoko, Xsens, Anderson Rohr basketball pack | **Not clear, so no** | Nothing clearly allows a public repo |
| BONES-SEED, LAFAN1, Bandai Namco, SFU, AMASS, Motorica | **No** | Non-commercial, or no public files |

Credit that must stay with the files: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created
with funding from NSF EIA-0196217."
No clearly licensed free American football recordings were found (no tackles or blocks), so those will mostly be made by hand.

## Basketball core set: first version (waiting for Cory's OK)
- **Every recording's feet repaired** (both sports use them). Planted feet, on average over the library: tipped 18.6 degrees ->
  0.2, sliding 0.10 -> 0.01 heights a second, 1.5% of his height off the floor -> 0.4%.
- **New, made whole in Blender's Python:** standing, defensive stance, jump shot, free throw, layup, one- and two-hand dunk, chest
  pass, catch. The ball sits where his hands have it, and hands are fitted to it.
- **Real fingers** on basketball bodies: relaxed, open, on the ball, fist.
- **Kept, with repaired feet:** walk, run, sprint, start, stop, cut, turn, slide, dribble, crossover, between the legs, spin.
- **Download:** 65 KB more (moves 112 -> 177 KB). Bodies unchanged.
- **Unreal was not needed** and has not been opened. 53 more Carnegie Mellon recordings are in `source/cmu` (Dec 24), not used yet.

## Second set: dunks and layups (Dec 23, 2026, waiting for Cory's OK)
- **13 dunks:** one hand, two-hand power, tomahawk, windmill, reverse, rock the cradle, double clutch, baseline, standing big
  man, roundhouse, long glide, alley-oop, putback. **13 layups:** overhand, scoop, finger roll, reverse, Euro step, hop step,
  spin, floater, up and under, power, quick, high off the glass, switching hands. All made by hand, so ours. Both hands.
- **Which one** (`finishes.ts`): his height and ratings, his own leanings, what just happened (lob, offensive rebound, fast
  break, a dribble move), the side he came from, and a roll from the game's step. Not one of his last four if he has others.
  Online it leaves out where he is on the floor, because the two phones differ by a foot or two; then both show the same.
- **Career** shows the set he picked. With nothing picked he gets plain layups only, never one he would have to unlock.
- **Hanging on the rim** after some made dunks, up to about 0.8 seconds. The game has him down already; only the picture waits.
- **Smoothed (Dec 24):** poses that don't meet are joined over 0.2 s (`cushion` in `athlete.ts`), whole moves are read through a
  curve, and a hand lets go of the ball or the rim over a beat. Sudden jumps in a dunk or layup: about 7 each -> about 2.
  `scripts/athlete/meter.html` counts them in real play (`&deep=1&r=88&rim=95` move by move), `rims.html?...&trace` finds them.
- **Steps before the lay-up (Dec 24; Cory said yes to this one gameplay change):** the Euro step, hop step and spin finish take
  off after 20 steps of the game's clock instead of 8 (`FOOT_STEPS` in `play/shot.ts`), with the perfect release as much later.
  A lay-up within two seconds of a dribble move gets one: crossover, between and behind the back -> Euro; hesitation, in and
  out and blow-by -> hop; spin -> spin. Always the same from the same move for a person; the computer's men don't repeat the last
  one. `e.shot.foot` says which, and it goes to the other phone. Defenders jump that much later too. Career: only a chosen Euro step.
  Same drives with and without it (`scripts/athlete/footwork.ts`): makes and blocks within about 2 points, fouls within 1.
- **Cost:** 210 KB more to download. Ten players take about 1.5 ms a frame on this PC, drawing not counted.

## Third set: jump shots and free throws (Dec 24, 2026, waiting for Cory's OK)
- `anim/shots.py`. **Seven forms** a man keeps for life: textbook, high release, feet swing out, heels up, big man, off the
  shoulder, leg kick. **Seven for what he is doing:** catch and shoot, pull-up, step-back, fadeaway, turnaround, hook, runner.
  **Three routines** at the line, one a man. Picked in `finishes.ts` like the dunks, so both phones agree.
- **Career:** fadeaway, hook and floater show when the game says so; his release set has its own form (set, quick, lightning).
- **Limit:** the turn of a turnaround is mostly over before it is seen (0.2 s from the button to takeoff).

## Fourth set: everything between the shots (Dec 24, 2026)
Cory: the movement still looked unrealistic, above all after a basket. Found by following one man up close (`follow.html`).
- **Running:** the recorded joggers' arms hang nearly straight. `anim/run_arms.py` bends the elbows with speed and keeps their own
  swing. It is in the library file, so football gets it too. A dribbler's free arm the same.
- **When the play is over** (`cx.dead`) nobody stays in his crouch: tall, hands on hips or bent over breathing (`stanceOf`).
- **`anim/acts.py`, chosen in `gameday/acts.ts`:** 4 contests and blocks, 2 rebounds, 2 ways of being beaten, 2 steals, hands up, box
  out, 4 new passes, 2 catches, 4 dribble moves with the ball (behind the back, in and out, hesitation, step back), 4 ways of standing,
  15 celebrations. An ordinary basket mostly gets none, and one ends when he runs.
- **Joins:** a move cut off by another goes on from the shape he is in; hands follow a ball that is a beat behind.
- **On defense** his hands stay up while he slides or backs up (`handsUp`).
- **The 53 recordings downloaded** were nearly all in the library already. Not used; they can be deleted.
- **Meter**, sudden jumps a player and minute: old game 71.8, after the jump shots about 20, now 7.7.

### Still weak
- Contests and layups are still the jumpiest moments, a dunker's feet as he takes off the next.
- Crossover, between the legs and spin are the recordings. The turnaround's turn is too quick to see.
- Everybody still stops dead for over a second after a basket: that is the game, not the drawing.
- No bounce pass: the game throws every pass through the air. A pass has no wind-up, for the same reason.
- Not tried on the players session's bodies, on an iPhone, by a person playing, or between two phones.
