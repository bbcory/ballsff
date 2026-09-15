# Live Scores, rebuilt as its own app inside the app

A full overhaul of the scores area: new look, five leagues, a top toggle between Fantasy and Scores, and a play feed that updates nearly instantly.

## The toggle

A segmented pill at the very top of the header: **Fantasy | Scores**. It shows on both sides, so switching worlds is one tap from anywhere. The tucked-away menu link goes away.

## The scoreboard screen

```text
 NFL  CFB  NBA  MLB  NHL          <- league row
 Sun 14   Mon 15   Tue 16         <- date strip
 -----------------------------------------
 | BUF  24 |   | KC   17 |
 | MIA  10 |   | DEN   7 |        4 boxes per screen,
 | KC  -3.5|   | Q3 4:12 |        slide sideways for more
 -----------------------------------------
```

- Compact box per game, four visible at a time, arranged in a grid.
- Slides sideways smoothly (snapping pages, not a full-screen swipe gesture) with small page dots.
- Each box shows: both team logos, abbreviation beside each logo, and on the right the score. Before kickoff the score column shows each team's **record** instead, plus kickoff time. During the game, live score with quarter/period and clock, a possession dot and a red-zone flag. After, a Final tag.
- Spread and total shown in the footer of the box when we have odds for that game.
- Live games sort to the front; followed games pin above those.

## Tapping a box

Opens the game center: big scoreboard header at top and, right below it, the **latest play** in a highlighted strip with the running feed under it. New plays appear essentially as they land — pushed to the screen rather than waiting on a refresh. Scoring plays and turnovers stand out. Signed-in users still get the star to follow, alerts, and the "my players" filter on NFL games.

## Five leagues

NFL, college football, NBA, MLB and NHL all run through the same screens and the same collector. Per-sport differences handled: periods vs quarters vs innings, basketball/hockey pace needs faster collection, college football needs ranked-team numbers next to the abbreviation.

## Phasing

Built in one pass with three internal stages so nothing is half-wired:
1. Sport-agnostic data layer + collector for all five leagues.
2. New scoreboard UI, toggle, league row, date strip, sliding box grid.
3. Game center overhaul + instant play delivery + alerts extended to the new leagues.

## Technical detail

- **Schema:** new sport-agnostic `sport_games` (sport, league key, external id, start time, status, period, clock, situation, both teams' code/name/logo/record/score, plus spread/total/favourite) and `sport_teams` for codes, names, logo URLs and records. `game_plays` gains the same sport key and a generic `period_label`. Existing `nfl_games` stays untouched and keeps driving fantasy; the NFL collector writes both rows so nothing regresses.
- **Source:** ESPN public scoreboard/summary per sport (`/apis/site/v2/sports/{sport}/{league}/scoreboard` and `/summary`) — same shape across all five, which is why adding leagues is repetition rather than new work. Records and odds come off the scoreboard competition payload. Logos use ESPN's CDN logo URLs stored per team.
- **Collector:** `src/routes/api/public/hooks/refresh-live.ts` becomes sport-aware — live games polled ~6-10s (NBA/NHL at the fast end), pregame every few minutes, final once. Plays upserted by sequence, idempotent.
- **Instant feed:** Realtime on `game_plays` inserts already exists; extend it to append new plays directly into the cached list instead of invalidating and refetching, so a new play paints immediately. Short-interval polling stays as fallback.
- **Client:** `/live` keeps the route; search params carry sport and date (`/live?sport=nba&date=2026-09-15`) so a day is shareable. Sliding grid via CSS scroll-snap columns — no gesture library.
- **Styling:** semantic tokens only; denser type scale, tighter cards, real team colour accents derived from stored team colours.
- **Alerts:** existing follow/alert pipeline extended with the sport key; kickoff/score/close/final logic generalised to period-based sports.

## Not included

No PWA or service worker, no video or streams, no betting placement, no change to fantasy scoring.
