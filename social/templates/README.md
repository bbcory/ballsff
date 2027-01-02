# BB Sports TikTok video templates

Five episode templates for 9:16 TikTok videos (1080x1920, 30 fps, H.264 + AAC). They are the samples Cory approved in Dec 2026 ("17-0" was the favorite). The Post Agent owns topic picking, writing, scheduling and posting (through Buffer); these folders are only the video side.

| id | series | sample length |
| --- | --- | --- |
| challenge-17-0 | Can a random roster go 17-0? | 40.8 s |
| guess-the-player | Guess the Player | 26.0 s |
| blind-rank | Blind Rank | 33.6 s |
| fleece-or-fair | Fleece or Fair (trade verdict) | 19.3 s |
| random-week-bracket | Random Week Bracket | ~27-30 s |

### Batch 2 (Dec 16, 2026): ten more, picked from research on ~1,400 breakout fantasy/sports TikToks

Each has `build.py`, `audio.py`, `example.json` (real 2026 data) and `template.json`, plus a data builder in `src/lib/post-agent-videos/<id>.ts` (tested in `tests/post-agent-videos/`). Every example and fixture episode passes `npx hyperframes@0.10.45 check <dir> --safe-zone tiktok` with 0 errors and 0 warnings.

| id | series | offseason | length |
| --- | --- | --- | --- |
| birthday-picks | Your birthday picks your RB1 (also month, phone digit, NBA) | yes | ~21 s |
| stat-shock | Stat Shock | no | ~15 s |
| sim-10000 | We Simmed It 10,000 Times | no | ~27 s |
| perfect-lineup | Perfect Lineup / Worst Lineup / who beat it alone | no | ~27 s |
| stat-by-stat | Stat by Stat (blind or teammates) | no | ~22 s |
| points-replay | Points Replay (a big game rebuilt play by play) | no | ~24-30 s |
| would-you-rather | Would You Rather (redraft OR dynasty, never mixed) | yes | ~35 s |
| power-12 | Power List (fantasy offenses / easiest defenses) | no | ~22 s |
| go-nuclear | About to Go Nuclear (5-to-1 countdown) | no | ~30 s |
| odd-one-out | Odd One Out | yes | ~31 s |

Shared pieces for batch 2: `lib/frame.py` (safe-area constants, art paths, the composition wrapper) `lib/beat.py` (sound effects from `cues.json`) and `lib/beds.py` (the music bed: a different beat for every video).

## How a template renders

Each folder has:

- `build.py <out_dir> [episode.json]`: writes a HyperFrames project (index.html + compositions/<id>.html + cues.json) from the episode JSON. Timings are worked out from the data, so the length can vary a little per episode.
- `audio.py <out_dir>/cues.json <out_dir>/assets/mix.wav`: synthesizes the music bed and the sound effects locked to the visual cues. No music files or licenses. Shared code: `lib/synthlib.py` (numpy + scipy) and `lib/beds.py`. The bed is different for every video: each template has a pool of styles in `beds.py` (trap, drill, half-time, boom-bap, house, synthwave, drumline, news desk), and the episode picks the style, tempo, key, chord loop, drum variation and lead line (`render.sh` passes the episode as `$BB_SPEC`). The same episode always gets the same bed. Beds are mixed in at one loudness so the sound effects sit the same in every style. To drop a style from a template, remove it from that template's list in `POOLS`. `master()` finishes every mix at about -14 LUFS under a -1.5 dBFS true-peak ceiling, checked against the exact AAC encode the video carries, and `lib/mux.py` (last step of `render.sh`) swaps that track into the rendered video. Reason: the renderer's own audio encode turned every mix down by 3 to 7 dB, a different amount per video, whenever its encoder overshot on a clipped drum hit. Needs ffmpeg (already required for rendering); without it the plain master is used and the renderer's audio is kept.
- `example.json`: the real data from the approved sample episode (NFL 2026, through week 14).
- `template.json`: what it shows, the fields, and where each field should come from in the app.

One command does all of it:

```bash
social/templates/render.sh <template-id> [episode.json] [out.mp4]
```

It runs build.py and audio.py, fills missing images with placeholders (`lib/placeholders.py`), then `npx hyperframes@0.10.45 render <dir> --quality delivery --fps 30`. Last, `lib/mux.py` swaps the mastered sound in (the picture is copied untouched). Animation is GSAP 3.15 (loaded from jsDelivr); fonts are HyperFrames' bundled fonts. No app login needed. On a 2-CPU box a 19 s episode takes about 1 minute.

This differs from the Post Agent contract (`index.html` reading `window.__POST__`): HyperFrames timelines are built from the data at build time, so the "fill" step is `build.py` taking the episode JSON. Wrapping that in the contract shape is a thin layer.

## Images

The samples used ESPN headshots. They are NOT in the repo (copyright on a brand account). The templates still have `<img>` slots for them; `lib/placeholders.py` fills them with a plain badge so a render never shows a broken image. Next step: swap those slots for team-color + jersey-number art (nfl_players.number, nfl_team).

## Known gaps

- Some text in the builders is still per-sample (for example the 17-0 ending line "Lost 27-24 at Kansas City", the "Next: can a random NBA roster go 82-0?" tease, and partial team-color tables in blind-rank and the bracket). These should become fields.
- Guess the Player clues need draft year/round/pick and college. nfl_players does not have them; the sample used nflverse players.csv.
- No still (4:5) export yet; these are video only.
- No safe-zone or data checks are wired into a job yet. Manual checks used: `npx hyperframes check --json --safe-zone tiktok` and `npx hyperframes snapshot`.

### App Spotlight (Dec 23, 2026): one a day

| id | series | length |
| --- | --- | --- |
| app-spotlight | One feature of the app being played (17 of them: nine games, eight tools) | ~12-22 s |

The screens are the live app, recorded signed out by the render job right before the video is made: `scripts/post-render/capture.mjs` (Playwright, photos blocked so jersey tiles show). Words, order and looks: `src/lib/post-agent-videos/app-spotlight.ts` (one feature a day through the whole list, next sport each time round; five backdrops, three endings). If a screen changes and can't be recorded, the second failed try switches the post to that day's spare feature. Only features anyone can open signed out. `example.json` + `sample/` is one saved recording, for tests and Video sample.

### Openings (Dec 23, 2026)

The informative videos used to open on a black title card and lost most viewers inside two seconds. Rule now: frame 0 is already the content. Full team color, one huge thing to read, one question, and the answer lands inside two seconds or so. Shared code: `opener`, `open_script` and `OPEN_CSS` in `lib/info.py`. Never add a title card back.

### Informative (Dec 18, 2026; one a day since Dec 23)

Built from the app's own data with the checks in `src/lib/post-agent-videos/info.ts` (playing this week, game not started by post time, every reason a real number). Shared layout: `lib/info.py`. Schedule in `src/lib/post-agent.ts` INFO_WEEK: Game Day Breakdown three hours before each game night's last kickoff, start/sit Friday and Sunday, waivers Tuesday, intel Wednesday.

| id | series | length |
| --- | --- | --- |
| game-day | Game Day Breakdown | ~25-35 s |
| intel-report | Intel Report (3 things to know) | ~26 s |
| start-sit | Start/Sit in 30 Seconds | ~30 s |
| waiver-wire | Waiver Wire Rundown | ~29 s |

### Random Week Bracket, second version (Jan 2, 2027)

Cory's best TikTok so far, and "it keeps throwing people on bye". The draw (`playBracket`, `drawBracket` in `src/lib/post-agent.ts`): a week both really played, no week twice, and in one bracket of five a single matchup of the first round in which one of them didn't; the video then says ON BYE, WAS OUT or NO STATS, whichever is true. Nothing in the draw looks at who would win.

The look: a gold reel that is already spinning in the first picture and stops hard, two team panels that fill with the points, the bracket filling below down to TikTok's bar. A close matchup runs slowly, a blowout is short, and before the final there is one pause to call it. The ending is `lib/outro.py` ("All this and more in").

The two random brackets share one look, `lib/bracket.py`. Week: the eight best seasons at the position by points a game with at least 8 games, hurt now or not (`bracketEight`); one bracket in five has one missed week, in the first round. Year: eight all-time names since 1999, season totals (`src/lib/post-agent-years.ts`).

The ending with the coin goes only on templates in `lib/outro/words.json` under `approved`: Cory says yes to each one. Those under `strip` draw the app's name themselves, a small strip under a last picture that stays sharp.

## The panel look (Jan 2, 2027)

The daily videos speak the brackets' language: team-colored panels with a shirt and a large name, something moving in picture one, a question with a count, the answer held back, the app's name as a strip at the end. All of it is in `lib/bold.py` (`panel`, `head`, `run_up`, `hit`, `enter`, `app_strip`, `panel_css`); each video only has its own accent color and its own idea. All eleven older ones are redone in it. `spot` (one man held back behind a gray shirt), `boxes`, `table` and `say` are there too.

Which videos are off is a list in `src/lib/post-agent-rotation.ts` (`OFF_TEMPLATES`).
