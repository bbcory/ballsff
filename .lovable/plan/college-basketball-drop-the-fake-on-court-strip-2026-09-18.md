# College basketball: drop the fake on-court strip

## Status recap (no work needed)

- College men's (ncaam) and women's (ncaaw) basketball are live as full sports in Scores.
- Playoff brackets work for NFL, NBA, NHL, MLB and both March Madness tournaments (`/live/postseason/$sport`).
- The basketball on-court strip exists and is accurate for NBA (real on-floor players, bonus, timeouts).
- Still outstanding from the earlier plan: college hoops team/player profiles, conference standings, stat leaders; March Madness pick game with leaderboards and upset alerts.

## The change

ESPN's college basketball feed never says who is on the floor, so the strip currently shows "starters sorted by points" dressed up as on-court players. Per the rule "if it can't work fully for college, don't do it at all":

1. In `src/lib/live-situation.server.ts`, the ESPN college basketball adapter stops filling `onCourt` (return empty arrays) instead of the starters-by-points stand-in. NBA keeps its real `oncourt === "1"` data untouched.
2. The UI (`OnCourtRow` in `src/components/live/situation.tsx`) already hides itself when both lists are empty, so college games simply won't show the strip — no UI changes needed.
3. While in there: college `bonus` is hardcoded `false` and `timeouts` hardcoded `null` — confirm the UI hides those when absent (it already only renders bonus badges when true and shows "-" for null timeouts; leave as-is if so).

## Verification

- `bunx tsgo --noEmit` clean, build OK.
- Spot-check a college game panel: no on-court rows; NBA game panel unchanged.
