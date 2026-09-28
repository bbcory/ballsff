# Refine the complete BB Sports Live experience

## Goal
Polish the existing BB Sports Live section without copying or referencing another app. Preserve the current BB Sports identity, information depth, controls, sport-specific behavior, and page structure while making everything easier to scan, less cramped, and more visually engaging.

## Design direction
- The existing BB Sports design is the only visual baseline. The previously attached outside-app screenshot will not influence the implementation.
- Keep the current dark BB Sports palette and Bebas Neue + Barlow typography.
- Keep all current game facts and controls; improve hierarchy, spacing, wrapping, summaries, and progressive disclosure instead of removing information.
- Use balanced presentation throughout: richer team/player imagery and clearer sections without sacrificing data density.
- Motion intensity: energetic but controlled (4/5), with reduced-motion support.

## 1. Compact, resilient game scoreboard
- Make the scoreboard shorter so the sport visual and current action appear sooner.
- Preserve teams, logos, records, scores, game state, period/clock, viewers, follow, alerts/live activity, refresh, and matchup swiping.
- Use stable grid sizing and wrapping so long names, overtime labels, large scores, and controls never clip at narrow widths.
- Strengthen the visual distinction between the score, controls, and the content below without adding decorative clutter.

## 2. Sport visual directly below the score
Every sport keeps a distinct, always-visible compact live-state visual:
- Football: field position, possession, down/distance, red zone, drive state.
- Basketball: court state, possession/run context, period, bonus/fouls, active players where available.
- Baseball: diamond, runners, inning half, count, outs, batter/pitcher state.
- Hockey: rink state, strength, possession/action area, penalties and goalie context.
- Soccer: pitch state, possession/action area, cards, corners and current shape/context.
- UFC: fight state, round/time, fighters and available live fight context.

Tapping the visual expands it in place. The expanded state emphasizes live location and participants first, then reveals all supporting situational facts. Nothing currently available is discarded.

## 3. Larger, clearer play cards
- Increase routine play cards by about 25%, including roughly 52–56px imagery where available.
- Choose imagery by event: a player face for player-led action; a team logo for team events, penalties, timeouts, or plays without a clear player; use a polished fallback when imagery is unavailable.
- Keep score, period, clock, event type, participants, assists, field/location context, impact labels, and all sport-specific metadata.
- Show the key outcome and two readable description lines by default. Tapping expands the card in place to reveal the complete provider description and secondary details.
- Use clear spacing and dividers so adjacent plays no longer run together.

## 4. Strong sport-specific event hierarchy
Major events receive stronger imagery, borders, color cues, and restrained animation while routine events remain calm and readable.
- Football: touchdowns, turnovers, sacks, fourth-down stops, explosive plays and field goals.
- Basketball: scoring runs, lead changes, clutch shots, dunks, blocks and fouling milestones.
- Baseball: home runs, scoring plays, strikeouts, extra-base hits, double plays and pitching milestones.
- Hockey: goals, power plays, penalties, saves and empty-net situations.
- Soccer: goals, cards, substitutions, major chances, saves and VAR decisions.
- UFC: knockdowns, submissions, takedowns, round swings and results.
- Existing live achievements become chronological items within the play feed rather than a separate rail. They retain their details and tap behavior while reading naturally alongside the action.

## 5. Feed navigation without losing chronology
Add a compact three-way feed control:
- **Every play:** complete chronological feed.
- **Recent plays:** the latest action, optimized for following a live game.
- **Key plays:** major events and achievements only.

Changing views must not alter the underlying data. The final-game top-play behavior will be folded into this shared control rather than creating competing filters.

## 6. Clear section rhythm and complete details
- Add unmistakable transitions between scoreboard, controls, sport visual, deeper game situation, feed controls, plays, and box score.
- Preserve every current sport-specific panel and data point, including leaders, timeouts, drives, lineups, foul trouble, splits, strike zone, shots, penalties, formations, and fight context where available.
- Summarize only long secondary prose by default; use explicit tap-to-expand behavior to expose the complete text.
- Keep box-score table contents and calculations unchanged while improving their surrounding spacing and horizontal-scroll affordance.

## 7. Full Live section consistency
Apply the same BB Sports visual system across Scores, standings, stats, teams, player pages, and leaderboards:
- Modestly larger team logos and player faces where useful.
- Clearer headers, row groups, separators, selected states, and empty/loading states.
- Preserve compact sport navigation, soccer competition switching, date controls, favorites, ordering, and all current data.
- Fix narrow-screen clipping and wrapping without making lists unnecessarily tall.
- Keep each screen data-rich and scannable rather than turning every row into a large card.

## 8. Interaction and accessibility
- Keep horizontal game swiping and vertical feed scrolling from interfering with one another.
- Give expandable cards and visuals clear focus, pressed, and expanded states.
- Preserve safe-area handling inside the mobile app and browser.
- Respect reduced-motion preferences while retaining immediate state feedback.
- Use semantic controls and accessible labels for icon-only actions.

## Verification
- Test at 360px, 390px, and 430px widths with mobile safe areas.
- Check pregame, live, halftime/intermission, overtime, delayed, and final states where data is available.
- Check long team/player names, large scores, missing images, long play descriptions, and empty feeds.
- Verify every sport visual in compact and expanded states.
- Verify Every play, Recent plays, and Key plays; play expansion; achievement details; tabs; follow; alerts; refresh; game swiping; vertical scrolling; and box-score horizontal scrolling.
- Confirm standings, stats, teams, players, and leaderboards retain their existing information and actions.
- Check the build, runtime errors, and mobile screenshots before completion.

## Boundaries
- Presentation and interaction only: no changes to scoring, providers, schedules, alerts, follows, background jobs, or stored game data.
- No Predict content, betting language, social reactions, comments, or copied branding/layouts.
- No removal of current Live information and no reduction in sport-specific depth.
