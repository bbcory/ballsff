# Swipe between games, Real-style

Today, opening a game is a dead end: you tap a game, read it, then hit back to pick another. This makes the game screen behave like a deck of cards — swipe left/right to move to the next or previous game of that day, with no reload flash.

## What you get

- **Swipe left/right** anywhere on the game screen to move to the next/previous game in the same league and date, in the same order shown on the scoreboard (favorites, then live, then upcoming, then finals).
- **Live-motion feel**: the outgoing game slides off and the new one slides in, following your finger, snapping when you let go.
- **Position indicator** at the top: "3 of 12" plus small arrows, so you always know where you are and can tap instead of swipe.
- **Instant, not loading**: the neighbouring games on both sides are pre-loaded in the background, so the next game is already filled in when it arrives.
- **Nothing hijacked**: horizontal swipes only when a horizontal gesture is clear; vertical scrolling through plays, the shot chart tap-to-switch, and the box-score team tabs keep working as they do now.
- **Back still works**: leaving a game returns you to the scoreboard, and the game you ended on is the one highlighted.

## Technical notes

- `src/routes/live.$gameId.tsx` reads the day's ordered game list from the existing `scoreboardQuery(sport, date)` cache (same sorting helper the board uses) and derives `prevId` / `nextId` around the current `gameId`. If that cache is cold (deep link / reload), it fetches the scoreboard for that sport+date first; until then the pager is inert and the screen behaves exactly as today.
- New `src/components/live/game-pager.tsx`: a touch/pointer wrapper measuring `touchstart`/`touchmove` deltas, committing when horizontal travel exceeds ~60px and out-paces vertical travel by ~1.5x; otherwise it releases the gesture to the scroller. Renders the translate transform and the header strip (`chevron  •  3 of 12  •  chevron`).
- Navigation uses `navigate({ to: "/live/$gameId", params, search: { sport, date }, replace: true })` so the whole swipe run collapses into one history entry and the existing step-by-step back behaviour is preserved.
- Prefetch: `queryClient.prefetchQuery(scoreGameQuery(sport, neighbourId))` for both neighbours whenever `gameId` changes.
- Realtime/presence hooks (`useGameFeedRealtime`, `useWatchGame`) already key off `gameId`, so they re-subscribe on change; the viewer count follows the game you're actually on.
- Body content stays in the existing `GameCenterPage`; the pager only wraps it, so situation panel, shot chart, play feed, box score and grades are untouched.
