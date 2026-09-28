# Refine the Existing Live Scores Experience

## Goal
Polish the current BB Sports Live game screen without redesigning it into a different app. Keep every existing section, control, sport-specific detail, and data point; make recent plays larger, improve visual separation, prevent clipping, and make dense information easier to read.

## Chosen direction
- Use the selected **Refined feed cards** treatment only for spacing, hierarchy, and play presentation.
- Keep the current BB Sports dark cobalt palette and Bebas Neue/Barlow typography.
- Keep the existing page order: score header, controls, sport-specific live situation, achievements, tabs, and feed.
- Do not reproduce the preview’s invented ticker, reactions, comments, markets, EPA, or bottom controls.

## 1. Larger recent-play cards
- Increase player images from 36px to roughly 52–56px when a headshot is available, with the team/event cue retained.
- Increase play titles and descriptions to comfortable mobile reading sizes.
- Give each play more vertical room and a clearer divider or surface boundary, accepting fewer visible plays per screen.
- Keep all existing score, period, clock, down/distance, field position, event type, player, assist, impact, and latest-play information.
- Keep sport-specific labels and colors for scores, turnovers, first downs, penalties, goals, shots, hits, strikeouts, and other event types.
- Show two readable lines of long provider text by default, with an obvious tap target to reveal the complete description.

## 2. Preserve and clarify the current game header
- Keep both teams, logos, records, scores, game status, viewers, follow, alert/live-activity, refresh, and swipe-between-games controls.
- Adjust the existing layout rather than replacing it.
- Use mobile-safe grid sizing so long team names, overtime labels, large scores, and action controls do not clip or collide.
- Add clearer spacing and dividers so the score, status, and controls do not run together.

## 3. Preserve every sport-specific live panel
- Keep all current content and visuals:
  - Football: possession, down/distance, field position, red zone, timeouts, field, win chance, drive, latest play, leaders.
  - Basketball: run, period scoring, bonus, fouls, timeouts, on-court players, hot players, foul trouble.
  - Baseball: inning, count, outs, bases, batter, pitcher, on-deck, in-hole, pitches, splits, strike zone.
  - Hockey: strength, rink, goalies, shots, penalties.
  - Soccer: possession, shots, cards, corners, formations, lineups.
  - UFC: all currently available fight context.
- Improve internal spacing and wrapping so nothing is cut off.
- Summarize only long secondary text by default and provide an explicit reveal; do not remove underlying details.

## 4. Strengthen section separation
- Make the transitions between score, controls, live situation, achievements, tabs, shot/field visuals, and play feed unmistakable.
- Keep Play by Play, Box Score, and BB Scores in their current role with a more stable, readable tab row.
- Keep achievement moments present but prevent them from visually merging into the feed.
- Leave Box Score table contents and layouts unchanged; only align the surrounding spacing.

## 5. Light polish for the main Scores list
- Preserve the compact sport selector, soccer competition switcher, dates, standings, stats, BB Leaders, favorites, and game ordering.
- Fix narrow-screen clipping and improve separation around game tiles and controls without making the scoreboard substantially taller.

## 6. Verification
- Test at 360px, 390px, and 430px widths with mobile safe areas.
- Check live, pregame, and final states where data is available.
- Check long team names, overtime labels, missing images, large scores, and long play text.
- Verify play expansion, tabs, follow, alert, refresh, game swiping, vertical scrolling, and box-score horizontal scrolling.
- Verify available sport-specific live panels retain their information.
- Check final build and runtime logs.

## Boundaries
- Frontend presentation only; no database, scoring, providers, schedules, alerts, or background-job changes.
- No Predict content, betting language, social reactions, comments, or copied Real branding.
- No removal of current Live detail and no redesign of Box Score internals.
