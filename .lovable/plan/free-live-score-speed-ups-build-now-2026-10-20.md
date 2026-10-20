# Free live-score speed-ups (build now)

Paid sources for NFL, college and soccer are on hold while you look into them. This plan covers only free changes.

## What changes
1. **Scores show up the moment they're saved.** When a score changes, open screens update right away instead of waiting for the next 3–4 second refresh. This saves about 1–3 seconds on every sport.
2. **The game you're watching gets priority.** While a game page is open and the game is live, that one game (score, plays and box score) gets pulled straight from its source every few seconds, separate from the league-wide refresh. This applies to MLB, NHL and NBA through their official feeds, and to NFL, college and soccer through ESPN.
3. **Lighter refresh passes.** After the first pass each minute, only sports and dates with a game in progress are pulled again, with a shorter wait between passes. Each run still finishes well inside its time limit.
4. **Accurate freshness label.** The fantasy live strip currently says "updating every 12 seconds". It will show the real rate instead.

## Kept the same
- Background tabs stay paused, ESPN stays the backup source, and the slow jobs stay separate.
- There are no changes to the data or the look of any screen.

## Check
- Time how long it takes a new play to appear on a live game before and after the change. If no game is on during the build, check against a recent one.

## Technical details
- `live-realtime.ts`: apply changed `sport_games` rows to the cached scoreboard and game queries using `setQueryData` instead of invalidating them.
- Game page priority pull: a deduped server function that calls the existing `fast-live` single-game fetchers. It runs only while the game status is "in", throttled per game on the server so many viewers share one fetch.
- `refresh-scores.ts`: narrow the follow-up passes to live sports and dates (already partly done) and shorten the wait from 1.5 sec to 1 sec, keeping the 18 sec budget and the lease.
- `live-status-bar.tsx`: change the label text only.
