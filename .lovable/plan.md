# Live Scores Visual Redesign

## Goal
Make the mobile Live game experience easier to understand at a glance while preserving its sport-specific depth. Use the selected **Balanced hybrid dashboard** direction: a strong score-first header, one concise live snapshot, and larger recent-play cards with clear separation.

## Visual direction
- Use the selected broadcast-dark palette: `#11151D`, `#1C2430`, `#F4F7FB`, `#2F80ED`, and `#EB5757`, translated into the app’s semantic color tokens.
- Keep **Bebas Neue** for scores and sports headings and **Barlow** for readable supporting information.
- Retain BB Sports branding and functionality; borrow only the reference’s hierarchy, spacing, and scanability.
- Use restrained 4–8px rounding, thin dividers, strong contrast, and purposeful event colors rather than making every section look like one continuous block.

## 1. Rebuild the game header
- Give team logos, team names, score, game status, date/clock, and records a stable layout that cannot clip at 360–430px.
- Separate follow, alert, refresh, viewers, and swipe-between-games controls from the score itself so they do not crowd it.
- Keep live, final, and pregame variants concise and visually consistent across every sport.

## 2. Create one summarized live snapshot
- Keep each sport’s current visual information, but show only the most useful state before the feed:
  - Football: possession, down/distance, field position, field graphic, win chance, latest drive note.
  - Basketball: period/clock, current run, bonus/timeouts, compact score-by-period or on-court summary.
  - Baseball: inning/count, outs, bases, batter/pitcher, compact pitch context.
  - Hockey: period/clock, strength, shots, penalties, compact rink context.
  - Soccer: match flow, possession, shots, cards, formations, with lineups behind an explicit reveal.
  - UFC: round/status and the best available fight context without inventing unsupported data.
- Move secondary detail behind a clear expand/collapse control so the main screen stays calm.
- Preserve existing field, court, rink, strike-zone, and win-probability visuals where data exists.

## 3. Enlarge and simplify recent-play cards
- Replace compressed feed rows with larger separated entries using 48–56px player images when available.
- Group score/period/clock/down information into one clean metadata line, then show the play title, player line, and concise outcome.
- Keep sport-specific visual cues for scores, turnovers, first downs, penalties, goals, shots, hits, strikeouts, and other major events.
- Emphasize important plays with restrained borders and accents; ordinary plays remain quieter.
- Show a useful two-line summary by default and reveal the full provider description on tap when longer.
- Keep the newest-play highlight animation subtle and reduced-motion safe.
- Do not add Real’s reactions, comments, markets, or social controls.

## 4. Clarify page structure
- Make Play by Play, Box Score, and BB Scores a stable, readable tab row directly above their content.
- Use unmistakable spacing and dividers between score, live snapshot, achievements, tabs, field/shot visuals, and feed.
- Summarize achievement moments so they complement rather than interrupt the play feed.
- Preserve the current Box Score tables unchanged apart from surrounding spacing.
- Keep game swiping, team links, follows, alerts, live activities, manual refresh, and final-game highlights working as they do now.

## 5. Improve the main Scores screen without expanding scope
- Refine the game tiles and surrounding controls to match the new broadcast hierarchy.
- Prevent labels, scores, status, and action controls from clipping on narrow phones.
- Keep the compact multi-sport selector, soccer competition switcher, date controls, standings, stats, BB Leaders, favorites, and current sorting behavior.

## 6. Responsive and interaction verification
- Test the Scores list and game screen at 360px, 390px, and 430px widths, including safe-area conditions.
- Verify long team names, overtime labels, long play descriptions, missing headshots/logos, and large scores do not clip or overlap.
- Verify live, pregame, and final layouts plus each available sport’s snapshot.
- Verify tab switching, play expansion, follow/alert/refresh controls, game swiping, vertical scrolling, and box-score horizontal scrolling.
- Check build and runtime logs after implementation.

## Boundaries
- Frontend presentation only; no scoring, providers, schedules, alerts, database, or background-job changes.
- No Predict content, betting language, social reactions, or copied Real branding.
- No redesign of fantasy matchup screens or Box Score table internals.
