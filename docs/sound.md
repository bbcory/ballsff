# The sound of the two arcade games

- `gameday/audio/`: `ear.ts` (what may be heard, and when), `hoops.ts` and `foot.ts` (which moments, from where, how hard), `bodies.ts` (made sounds),
  `clips.ts` and `tapes.ts` (recordings, in place of made ones), `mix.ts` (the one way out), `play.ts` (what the screens use). Arcade look only.
- Count a change before and after: `bun scripts/sound/count.ts hoops|foot|park 1 <game>`, one game a process. Every sound needs a reason on the screen.

## Catch practice (Dec 26, 2026)
Only his own man, the ball and whoever is up in the air with him; no people, no echo. A ball is about three to seven short sounds, and one of them is the catch.
- `ballIn`: the ball's last half second. Fullest 0.26 s before it is there, which is when to press JUMP: pressed 0.20 to 0.38 s before, all 90 catches were
  clean, at 0.14 and 0.44 none (`bun scripts/sound/catches.ts when`). It stops the moment a hand is on the ball. Change `LEAP.jump.peak` and `RUSH` goes with it.
- `catchTwo` on his feet, `snapIn` in the air, `catchOne` for one hand, which is what the rules say (`contact.hands`), on his feet or not.
- `landGrass`, `slideGrass` after a dive, `getUpGrass` when he starts to rise; each has its `...Stone` for the Lot. Four steps after a catch, no more.
- `bun scripts/sound/catches.ts heard` lists what is heard ball by ball, without a picture.

### The catch that hits (feels B and C)
`ears.feel = "A" | "B" | "C"` on the practice's `FootHearing`; A, the default, is all of the above and nothing here.
- `thump`, `thumpBest` (perfect: more under it, a short bright note), `bodies` and "ohh" over a corner, a cheer behind a perfect one, `miss` once a ball.
- Perfect and over are read from the rules' words, or said by the picture: `jumpBall(..., { hit: { perfect, over } })` on the frame of the touch.
- `ears.touchdown()` when he crosses the line. `bun scripts/sound/catches.ts hits <wav>` puts them in a row.

- His running (B and C): `plantGrass` / `plantStone` the moment the thumb asks for more than about 55 degrees while he is at half speed or over, once a turn;
  `stride` / `strideStone` from 70% of his top speed on, as the picture's feet come down (`catches.ts runs <wav>`).

## ONE ON ONE's end
`audio/one-end.ts`: `oneEndSound("ball", points)`, `("total", sum)`, `("best")` as they happen, `oneEndQuiet()` at the tap or when the screen goes. The balls climb C D E G and
stay open there; only a new best closes on the chord. `catches.ts end <wav>`.

## The City's corner (a try, scripts only)
`bun scripts/sound/corner.ts <folder> [day|night] [one layer]`: a minute each, nothing in it goes round. In the town it would be the same single things, played from where they are.

## The murmur (Dec 26, 2026)
Silence between plays until there is a recording. By numbers the made one was better than the old hiss (its loudness moves 2.6 dB from one tenth of a
second to the next, the hiss 0.2), but against silence nothing speaks for it: set low enough not to annoy it is some 35 dB under a hit, about what a
quiet living room makes by itself, and louder it comes round every 4.5 seconds. Whether it sounds like people, only an ear can say.

## Recordings
Only CC0 or public domain, only with Cory's yes. The originals stay outside the repository.
On the tapes (Dec 27), by Freesound number: 262508 (dribble, wood), 381410 and 708564 (dribble, outdoors), 655323 (swish; also the chain net), 244348 (rim),
324247 (backboard), 190558 (shoe), 218318 and 538422 (whistles), 94647 (catch; under the ordinary tackle), 635051 (grass), 816987 (hard tackle), and a game horn (buzzer).
They were picked by numbers (`quality.ts`), not by ear.
1. `bun scripts/sound/pack.ts find <file>`: where the single sounds in a long recording are.
2. A plan (`{ "sport", "takes": [{ "id", "file", "from", "long" }] }`), then `bun scripts/sound/pack.ts pack plan.json <folder>`: one m4a a sport into
   `public/sounds/`, at most 1.5 MB (about two minutes), and its list into `tapes.ts`. Windows' own encoder does it (`convert.ps1`), nothing is installed.
3. `scripts/sound/pack-check.ts <folder>` tries it on made sounds: every take comes back in its place, 99.8% the same or more.

## A basket, by kind
`HoopEar.basket()` in `audio/hoops.ts` says which: layup, roll, jumper, perfect, dunk, over. Not by the game's own words, they are too cheap (48 minutes of Park: 111 of 158 dunks
"over" somebody, 7 with a man on the floor; 40 of a good thumb's 51 jumpers "perfect", 13 let go at the very step). If the `make` event carries `call`, that goes first.
- The street's people say nothing to an ordinary basket. A perfect one: a single voice and a hand on the fence, at most every 12 seconds. A man put on the floor: all of them.
- `bun scripts/sound/baskets.ts <wav> [cage|shore|arena]`.

## The ball taken off somebody (basketball)
`taken` for a strip (a flat hand on it, it is dragged away, it lands in the other's hands), `pickedOff` for a pass. Louder when his own man is in it, and no dribble for a quarter of a
second after. `bun scripts/sound/steals.ts <wav>`.

## The park's court rules (Dec 26, 2026)
`HoopEar.lets()` and `.check()` in `audio/hoops.ts`; `bun scripts/sound/court.ts hoops <wav>`, and `games 4` counts whole games.
- `gold`: his own shot let go in the gold, as it leaves his hand. Nobody else's, and not when it is swatted.
- `contest`: only when it cost the shot: his would have been gold with nobody there, or he himself went up in time at the man he guards. At every "Contested" it was half of all shots.
- `out`: one voice by the fence. The check: as the picture shows it (`street.ts` CHECKS: the bounce, or the other's hands), and `live`, the ball smacked in his hands, last. Tapped away or
  one on one there is only `live`, the moment it goes.

- Rim and board: `court3d.hits()` says what is hit in the picture and how hard; `HoopEar.struck()` makes it as loud, and `shiver` only when it shakes hard. A dunk that goes in has its own rattle (`jam`).

- Defense: `wall` = `chest` and the stopped man's shoes; `hand` = the contest sound as he presses, not again at the release. A man dunked on who is laid out only in the picture gets his fall (with posters d5010d408).

## Football's run after a catch
`FootEar.after()`: the ground is heard when the picture has a man's hips on it (`stage.hipsOf`), so any tackle that is drawn later is in step by itself. The hit is harder head on and has no
pads in it by the ankle. `stiff` and the hurdle come from the rules' `sim.move`, where there is one. `breath`: they draw one when somebody is left standing, at most every 4 seconds.
`bun scripts/sound/court.ts foot <wav>`.

## Two on two's quarterback (Dec 26, 2026)
`FootEar.quarterback()`: `hike` at the snap (higher or lower by who he is), his own ball as it leaves him (Siren `throwHard`, Unc `throwSoft`, the others `toss`), a soft `breath` for a ball that
hangs over 1.1 s (instead of the fence that rises). His mate's catch is `catchTwo`, never `miss`. The touchdown is the same crowd as everywhere. `bun scripts/sound/court.ts two <wav>`.

## An iPhone's rules (read Dec 26, 2026; none of it tried on one)
What `audio/keeper.ts` is built on, and where it was read:
- The ring switch mutes Web Audio as long as the page's audio session is "ambient" (the default, said out loud since iOS 16.4) and no `<audio>` or
  `<video>` plays: WebKit bugs 237322 and 264473. A page can't read the switch.
- A call, an alarm, another app or a locked screen makes the engine "interrupted". Often it is given back by itself, not always: WebKit's
  AudioContext.cpp, MDN `BaseAudioContext.state`.
- It can say "running" while its clock stands still, and `resume()` then does nothing. `suspend()`, a quarter of a second, `resume()` wakes it:
  bugs 263627, 276016, 283419, and WebKit's own open fix (pull 82056, not in as of Dec 2). Now and then even the clock moves and nothing is heard
  (276687), so this is done at every return.
- `resume()` may never answer (281566): nobody waits for it.
- A new engine starts only for a finger that is lifted (`touchend`, `pointerup`, a click), not one that lands (HTML standard, user activation).
- Not known: Siri, what headphones going in or out tell a page, whether anything helps a home-screen app on iOS 26.0 (291892: probably nothing).

## The beds (Dec 27)
One quiet recording a place (`beds.ts`), with Cory's yes: "Paris by night" (the Cage and the Lot), "Hall of the Capuchins" (arena and gym), "Festival concert people
crowd" (stadium). From BigSoundBank (CC0 by its pages) and Wikimedia Commons (public domain).

The Shore (Dec 28, with Cory's yes): "Sea Waves with Tern Calls" by DenisChardonnet, BigSoundBank,
<https://bigsoundbank.com/sea-waves-and-seagulls-s0267.html>, CC0 by its page and <https://bigsoundbank.com/licenses.html> (read Dec 28).
A 30 s loop from second 20, mono, 48 kbit/s, 185 KB; the original is not in the repository. Its quiet moments stand at −47 dBFS by day
(the others: −45) and 3 dB lower after dark (`bedHeight`). Packed: `bun scripts/sound/pack.ts bed <recording> shore shore 20 30 48000`.
Nobody has listened to the loop yet: levels were set by measuring.
