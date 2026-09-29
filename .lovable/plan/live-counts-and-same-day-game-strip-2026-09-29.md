# Live counts and same-day game strip

## What will change
- Show a small live indicator and count on every sport tile that currently has games in progress, not only the selected sport.
- Add a compact, horizontally scrollable same-day game strip at the top of each game screen.
- Keep the strip visible while reading the game, automatically center the selected game, and update its scores and clocks live.
- Tapping a game in the strip opens it; left/right swiping keeps using the same game order.

## Presentation
- Each strip item shows the matchup, score when underway or final, and clock/period, start time, or “Final.”
- The selected game gets the existing primary accent; live games get a restrained pulsing red cue.
- The strip stays compact and safe-area friendly, matching the current dark score experience rather than copying the reference image.

## Technical details
- Reuse the existing per-sport scoreboard queries and cache so the counts and strip require no new backend tables.
- Extend the shared game-neighbor hook to expose ordered same-day game summaries, ensuring taps, arrows, and swipe gestures remain synchronized.
- Validate on the current phone-sized viewport and confirm the app builds cleanly.
