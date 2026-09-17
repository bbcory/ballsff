# Compact Live Experience Redesign

## Goal
Rebuild every Live screen around a dense, fast-scanning sports feed inspired by the recording, while keeping BB Sports visually original. Preserve the existing box-score tables exactly as they are; shorten and reorganize the surrounding scores, game context, BB Scores, Daily Five, mini-games, standings, team pages, stats, and leaderboards.

## Design direction
- Keep BB Sports’ existing dark palette, blue accent, display type, navigation, and sport data.
- Borrow the reference’s useful principles: compact game rows, short section headers, player/avatar strips, immediate status information, and continuous vertical flow.
- Do not copy its branding, icon arrangement, labels, exact spacing, navigation, or card composition.
- Replace large stacked cards with restrained feed sections separated by fine dividers and small headers.
- Keep all important text and controls readable at 360–430px; density will come from layout, not tiny type.
- Avoid nested horizontal snap pages and gesture-heavy carousels. Any short overflow strip will have a clear single-axis boundary and the page must immediately resume vertical scrolling.

## 1. Shared Live frame
- Tighten the sticky Live header and sport navigation so more content is visible before scrolling.
- Keep the current world switch, step-by-step back behavior, safe-area handling, and browser/native behavior.
- Create shared compact section headers, feed rows, status badges, player chips, and “view all” actions so every Live screen feels related.
- Use stable heights and placeholders to prevent sections jumping while live data arrives.

## 2. Main scores screen
- Keep favorites first, then live games, upcoming games, and finals.
- Recompose games into a denser mobile score grid/list modeled on the recording’s scan speed: logos, score, status, record, possession/live state, and essential game context without oversized cards.
- Keep date controls, standings, stats, refresh, Top 25, and league switching, but reduce their vertical footprint.
- Present standings as dense grouped rows with team logos, rank/record, and favorites instead of large blocks.
- Use slim section headings and clear “view all” links rather than wrapping every section in a large panel.

## 3. Daily Five and mini-games
- Replace the long embedded Daily Five player grid with a compact five-slot lineup strip showing selected players, lock state, and current combined BB Score.
- Add one clear “Pick players” / “Edit picks” action that opens a focused mobile picker rather than expanding the main feed.
- In the picker, keep search, all eligible players, optimistic selection, lock rules, game time, matchup, and BB Score information. Make rows full-width and tap-safe so selecting players remains reliable.
- Reword the feature consistently around the user’s intent: choose five players who will go off today; final BB Scores combine for the daily total.
- Convert mini-games into concise question rows with compact choices and a link to standings.
- Show Top BB Scores as a short player strip or ranked feed preview with a path to the full list.
- Preserve all existing scoring, lock times, saved picks, leaderboards, and sign-in requirements.

## 4. Individual game screens
- Preserve the existing score header information and make it more vertically efficient.
- Condense each sport’s live situation into one primary status row plus only the most relevant secondary details:
  - MLB: inning/count, outs, bases, batter/pitcher, recent pitches.
  - NFL/CFB: possession, down/distance, field position, timeouts, latest play.
  - NBA: period/clock, run, bonus, timeouts, hot players.
  - NHL: period/clock, strength, shots, goalies, penalties.
- Keep the live play feed immediately visible after the situation summary.
- Preserve Play by Play, Box Score, and BB Scores tabs.
- **Do not redesign or compress `BoxScore`; its linescore, team-stat, and player-stat table layouts remain as they were.** Only the controls and surrounding spacing may be aligned with the new screen.
- Keep final-game highlights, every-play switching, predictions, follow alerts, team links, and manual refresh.
- Compress pregame venue, TV, start time, probable starters, recent form, players to watch, series, and headlines into short rows or expandable summaries.

## 5. Team profiles, statistics, and leaderboards
- Rework team profiles into a compact identity header followed by dense tab content: overview, roster, stats, schedule, injuries, and news.
- Keep team favorites/alerts and game/team navigation intact.
- Preserve complete stat data and sortable/stat-category behavior while tightening selectors, tables, pagination, and empty states.
- Reformat Daily Five, game-pick, and mini-game leaderboards as compact ranked lists with clearer current-user and score emphasis.
- Keep UFC’s existing basic-feed limitations and messaging; do not invent unsupported stats.

## 6. Motion and scrolling
- Remove layout patterns that compete with vertical swiping or create very tall expanding sections on the main feed.
- Avoid snap scrolling. Keep optional strips short, contained, and nonessential to page navigation.
- Use subtle score-update emphasis and section transitions only; honor reduced-motion settings.
- Preserve scroll position when returning from a game, team, picker, stats, or leaderboard screen where feasible through normal route history.

## 7. Verification
- Test at 360, 390, and 430px widths in both browser and Median-style safe-area conditions.
- Verify vertical swiping after interacting with every compact strip and selector.
- Verify selecting, removing, saving, and locking all five Daily Five players.
- Verify live/upcoming/final ordering, sport-specific start labels, favorites, manual refresh, game/team back navigation, mini-game choices, and leaderboard filters.
- Compare every sport’s game page in pregame, live, and final states where data is available.
- Confirm the box-score tables retain their previous content, layout, horizontal table scrolling, and live refresh behavior.
- Run focused tests and check the final build/runtime logs.

## Boundaries
- No changes to fantasy rules, league data, BB Score formulas, sports providers, auth, notifications, or database schema.
- No PWA or service-worker work.
- No direct clone of the reference app; the result remains recognizably BB Sports.
