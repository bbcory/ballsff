# My Team overhaul: faster and fully redesigned

## Why it's slow today
The screen waits on several things one after another: league info, then the current week, then your team's week, then news and the watchlist. Nothing starts loading until you're already on the page, and it shows blank spots until the slowest piece arrives.

## Speed
- Start loading My Team the moment you touch the tab, not after the screen opens.
- Load the week and your team together instead of one waiting for the other.
- Show your last-seen lineup instantly (saved on the device) and quietly refresh it, so there's never an empty screen.
- Time the server work behind your team's week and cut whatever is slowest (likely projections and live stats being rebuilt on open).
- News, watchlist and depth load after the lineup, so they never hold it up.
- Target: lineup visible in under 1 second on repeat opens, about 2 seconds the first time.

## New look (large visual rework)
- **Top card:** team logo and name, record and standing, this week's opponent with a live score bar, projected total and win chance, and a week switcher. One compact block.
- **Starters:** ESPN-style tight rows that all fit on one phone screen: slot tag, headshot, name, team/opponent and game time or live status, points and projection. Injury and bye flags as small colored marks.
- **Tap a row** to open the swap sheet: only eligible players shown, best option highlighted, one tap to move.
- **Bench and IR** below in collapsible sections, same row style.
- **Sticky action bar** at the bottom: Best lineup, Add player, Save. Unsaved changes are clearly marked.
- **Alerts strip** only when something needs action (starter out, empty slot, player on bye).
- **Below the fold:** position depth snapshot and news about your players only.
- Cleaner spacing, stronger contrast between starters and bench, consistent with the rest of the app's dark style.

## Kept as-is
Lineup rules and locks, add/drop and pending adds, commissioner edits, ESPN lineup sync, Today / Fill week for basketball, Bench/IR, draft-grade popup, live scoring. Same screen for every fantasy sport, with only sport-required slot differences. Nothing leaks between leagues.

## Checks
- Time the screen before and after, first open and repeat open.
- Signed-in phone-size screenshots for football and basketball.
- Try a swap, Best lineup and Save end to end; run existing tests.

## Technical notes
- `src/routes/_league/roster.tsx` (34 KB) split into `components/league/my-team/*` (header, starter row, swap sheet, bench/IR, action bar, depth, news).
- Route `loader` with `ensureQueryData` for bundle + week info + teamWeek; parallelize by resolving week server-side when absent.
- Persist last teamWeek per league/team in localStorage for instant paint (read after hydration).
- Profile `teamWeekQuery` server fn; remove any inline live refresh from the request path.
