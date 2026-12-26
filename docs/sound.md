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
