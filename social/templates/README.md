# BB Sports TikTok video templates

Five episode templates for 9:16 TikTok videos (1080x1920, 30 fps, H.264 + AAC). They are the samples Cory approved in Dec 2026 ("17-0" was the favorite). The Post Agent owns topic picking, writing, scheduling and posting (through Buffer); these folders are only the video side.

| id | series | sample length |
| --- | --- | --- |
| challenge-17-0 | Can a random roster go 17-0? | 40.8 s |
| guess-the-player | Guess the Player | 26.0 s |
| blind-rank | Blind Rank | 33.6 s |
| fleece-or-fair | Fleece or Fair (trade verdict) | 19.3 s |
| random-week-bracket | Random Week Bracket | 31.3 s |

## How a template renders

Each folder has:

- `build.py <out_dir> [episode.json]`: checks the episode data and writes a HyperFrames project (index.html, compositions/, cues.json). Timings are worked out from the data. Bad data (wrong number of picks, a bracket winner that doesn't match the scores, a roster that doesn't fill QB/RB/WR/WR/TE) stops the build with an error.
- `audio.py <out_dir>/cues.json <out_dir>/assets/mix.wav`: synthesizes the beat and the sound effects locked to the visual cues. No music files or licenses. Shared code: `lib/synthlib.py` (numpy + scipy).
- `example.json`: real data from the approved sample episode (NFL 2026, through week 14).
- `template.json`: what it shows, every field (type + note) and where each should come from in the app.

Shared: `lib/common.py` (read the episode, write the project), `lib/art.py` (32 team color sets and the jersey badge), `lib/gate.py` (quality gate).

One command:

```bash
social/templates/render.sh <template-id> [episode.json] [out.mp4]
CHECK_ONLY=1 social/templates/render.sh <template-id> [episode.json]    # build + gate, no video
```

It builds, makes the audio, runs `hyperframes check --safe-zone tiktok`, and stops with a non-zero exit if any lint, runtime, layout or audio error comes back (broken script, missing audio, text cut off, text under TikTok's buttons or caption). Only then does it run `npx hyperframes@0.10.45 render <dir> --quality delivery --fps 30`. Output: 1080x1920, 30 fps, H.264 + AAC MP4. About 1 minute per 20 s of video on 2 CPUs.

This differs from the Post Agent contract (`index.html` reading `window.__POST__`): HyperFrames timelines are built from the data, so the "fill" step is `build.py` taking the episode JSON. Write the episode JSON, call render.sh.

## Images

No headshots (copyright on a brand account). Players are drawn as jersey badges: team color, jersey number with team trim, team code (`lib/art.py`). Guess the Player hides the badge behind a drawn silhouette.

## Known gaps

- Guess the Player clues need draft year/round/pick and college. nfl_players does not have them; the sample used nflverse players.csv.
- No still (4:5) export yet; video only.
- The gate checks layout and the data shape, not whether the numbers are true. The Post Agent must take every number from app data.
- Craft notes from the check (small type in dense rows, some lines held under the read-time floor) print but do not fail the run.
