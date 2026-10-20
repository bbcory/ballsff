# Near-constant live refresh, only where it matters

## Short answer
A constant refresh for every game, all the time, would slow the site down and could get us blocked by the free feeds. A constant refresh limited to **live games that someone is actually watching** costs very little. Upstream load grows with the number of live games being watched, not with the number of viewers, because viewers of the same game share one pull.

## What changes
1. **Watched live games refresh about every second.** While at least one person has a live game open, that game's score, clock and newest plays are pulled about once a second. Everyone watching that game shares the same pull.
2. **New plays get pushed to screens.** When a pull finds a new play or score, open screens get it right away. They no longer wait for their own next check, so the phone does less work.
3. **Priority tiers:**
   - Game page open and live: about 1 second
   - Scoreboard open with live games: about 2–3 seconds
   - Game about to start: 8 seconds (same as now)
   - Nobody watching, or game not live: normal background refresh only
4. **Automatic brakes.**
   - Refreshing stops for a game once nobody has watched it for about 20 seconds.
   - Background tabs stay paused.
   - If a feed starts rejecting or slowing our requests, that sport goes back to 3 seconds by itself.
   - On busy nights there's a limit on how many games get the 1-second refresh, and the most-watched games are served first.
5. **No visible changes** to the look of any screen.

## What it won't fix
NFL, college and soccer come from ESPN, which runs about 15–30 seconds behind no matter how often we check. Refreshing faster only helps MLB, NHL and NBA, which already come in almost instantly.

## Check
Open a live MLB, NHL or NBA game next to the real broadcast and time how long new plays take to appear, before and after the change. Then confirm that the site's other pages don't slow down while several games are open.

## Technical details
- Extend `refresh-gate.server.ts` with a per-game "watch heartbeat" (last-seen time) and lower the gate for `fast:` and `plays:` keys to about 1 second when the game is watched and live. Add a global limit on how many hot games run at once.
- The game page sends a cheap heartbeat each time it checks. Client polling for live games becomes about 5 seconds as a fallback, because `live-realtime.ts` already applies `sport_games` changes directly. Add a realtime subscription for that game's new plays so they appear without a refetch.
- Back off when an upstream returns 429 or 5xx, keyed per sport, for 60 seconds.
- The `skip_unchanged` trigger keeps unchanged rows from being written, so database writes stay small.

## Also: blocked shots
In basketball, a blocked shot currently shows only as a missed shot. When the feed's play text says "blocks", the play will show the blocker (for example, "Blocked by Wembanyama") along with a Block tag. Plays already saved get the same treatment, because the tag is added when the play is displayed.

- Technical: in `play-tags.ts` and the play-row display, detect the "<name> blocks <name>'s shot" pattern and attach the blocker from the play participants, matched by athlete ID (never by name alone).

## Also: shot type and distance (basketball)
Each shot play shows a small line with the shot type and distance, for example "Floater · 8 ft" or "Step-back 3 · 26 ft". Types include layup, dunk, floater, hook, jumper, pull-up, step-back, fadeaway, tip-in, alley-oop and three. The type comes from the NBA feed's shot details, with ESPN's play text as a fallback. Distance comes from the NBA feed's own distance or shot coordinates, and is left off when the feed doesn't give it. It is never guessed.

- Technical: map the NBA live play-by-play `subType`/`descriptor`/`shotDistance` fields, or `x`/`y` coordinates converted to feet, into the play's metadata. As a fallback, parse ESPN text. Display it under the play in the existing play-context line.

## Can paying remove the risk of being blocked?
The free MLB, NHL and NBA feeds don't offer a paid version, so there's no subscription that raises their limits. They don't publish limits either. If they block us, it's at their discretion.
- **Paid fix:** switch the second-by-second refresh to a licensed provider, which puts request limits in writing. SportsDataIO real-time costs roughly $500–$1,500 a month per sport. Sportradar usually costs $1k–$5k+ a month per sport. These are public estimates, not quotes.
- **Why we likely don't need it yet:** each game gets pulled about once a second no matter how many people are watching. Even a full night is only about 15–30 requests a second in total, and the brakes slow down any sport whose feed pushes back. Paying becomes worth it once the app is big enough that a block would really hurt.
