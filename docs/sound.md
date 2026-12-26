# The sound of the two arcade games

- `gameday/audio/`: `ear.ts` (what may be heard, and when), `hoops.ts` and `foot.ts` (which moments, from where, how hard), `bodies.ts` (made sounds),
  `clips.ts` and `tapes.ts` (recordings, in place of made ones), `mix.ts` (the one way out), `play.ts` (what the screens use). Arcade look only.
- Count a change before and after: `bun scripts/sound/count.ts hoops|foot|park 1 <game>`, one game a process. Every sound needs a reason on the screen.

## The murmur (Dec 26, 2026)
Silence between plays until there is a recording. By numbers the made one was better than the old hiss (its loudness moves 2.6 dB from one tenth of a
second to the next, the hiss 0.2), but against silence nothing speaks for it: set low enough not to annoy it is some 35 dB under a hit, about what a
quiet living room makes by itself, and louder it comes round every 4.5 seconds. Whether it sounds like people, only an ear can say.

## Recordings
Only CC0 or public domain, only with Cory's yes. The originals stay outside the repository.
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
