# Looking at an animation set before it ships

Every set in `anims.ts` was checked as a strip of five frames (12%, 30%, 50%, 70%, 90% of the move) of one player in
open grass, next to the plain version of the same move. A set goes in only if it reads as a different move at phone size.

How the strips were made (Dec 23, 2026, in a scratch Vite page, not in the repo):

1. A page that builds `Stage` (`components/rebuild/gameday/stage3d.ts`) with one down, moves every other player off
   screen, stands the one player at midfield (running on the spot for ball-carrier moves), and puts the camera in front
   of him (`orbit` about 2.4, `back` 5, `height` 2.3).
2. Start the move with `stage.play(id, kind, seconds, version)` (kinds: `juke`, `spin`, `truck`, `dive`, `throw`, `rush`,
   `tackle`, `swat`, `spike`, `flex`, `dance`, `point`, `salute`). For a catch set `rig.catchStyle` and `rig.grab = { kind, t: -0.36 }`
   and count `t` up by hand to 0 (in a game the incoming ball does that).
3. Step `stage.frame(...)` at 1/60 s to the moment wanted, render, screenshot, and paste the frames into one sheet per slot.

What was changed after looking: nothing was cut in the first pass. Hurdles were never built: the engine has no hurdle,
and a set must not promise a move the game can't do.
