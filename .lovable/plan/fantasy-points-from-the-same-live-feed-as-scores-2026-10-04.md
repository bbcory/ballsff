# Fantasy points from the same live feed as Scores

## Short answer
Yes. Right now fantasy and Scores pull from two different places:
- **Scores** reads the live game feed every 2.5 seconds during football games.
- **Fantasy points** come from a separate stats service that updates on its own (often minutes behind), and the app re-pulls it only on a 15-minute schedule or when someone opens a lineup.

That's why a touchdown can show on the Scores page well before it shows up in your matchup. Switching fantasy to the same feed means one source of truth and points that move at the same time as the play cards.

## What changes for you
- Matchup scores, player points and the win-chance timeline update within seconds of a play, the same as Scores.
- A player's points always match his stat line in the box score.
- After games end, the old stats service is still checked once as a backup to catch official stat corrections (for example a catch changed to a run). If the two disagree, the official correction wins.
- Nothing changes in how leagues score; the same scoring settings are applied to the new stats.

## Rollout
1. Football first (NFL), since that's where the delay is most noticeable.
2. Basketball next, using the same approach.
3. Other sports follow once football and basketball are confirmed.

## Technical details
- Link players: store each player's live-feed athlete ID on `nfl_players` (new nullable `espn_id` column). The current player sync already receives `espn_id` from the existing player list; backfill it there, with a team + name + position fallback for anyone missing.
- Live stat ingest: when the live game sync stores a box score (already running at 2.5s for live NFL), also map each athlete's line into the fantasy stat keys (pass/rush/rec yds, TDs, receptions, INT, fumbles lost, 2-pt, kicking FG/XP by distance, DST points allowed/sacks/turnovers/TDs) and upsert into `player_stats` for that season/week, using the existing fingerprint check so only changed rows are written.
- Source flag: add `source` (`live` | `official`) to `player_stats` rows. Live rows are written during games; the existing 15-minute job keeps pulling the official feed and overwrites with `official` once a game is final.
- Matchup screens: shorten the live matchup refresh to ~10s while a rostered player's game is live (back to current cadence otherwise). Reads stay on our own database, so phone count doesn't increase upstream calls.
- Win-chance timeline and lineup "what changed" reasons keep working since they read the same `player_stats` table.
- Verify on a finished game: compute points from the live feed and compare to the official feed for every rostered player; differences flagged before switching on.
- Record the single-source rule in AGENTS.md.
