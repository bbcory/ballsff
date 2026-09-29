# Make live play cards the center of every sport

## Goal
Rebuild each live game screen around three priorities, in this order:

1. Score, clock, and game state
2. Newest live play cards
3. The sport-specific visual

Box scores, leaders, stats, and other details remain available, but no longer push the live feed down the screen.

## What the audit confirmed
- The current screen places the sport visual, leaders, momentum chart, and analysis ahead of the play feed.
- “Why it matters,” “Game control,” “Game outlook,” and the standalone momentum chart are separate blocks today.
- Player achievements currently appear as separate feed cards and can also trigger a floating live-achievement banner.
- Baseball’s current live game is receiving league-fed play data, including 30 stored plate-appearance cards, but the current hierarchy and presentation do not make those cards reliably visible as the main experience.
- Baseball already updates one stable plate-appearance record as each pitch arrives, which is the right foundation for grouped pitch cards.

## Screen hierarchy
- Keep the pinned same-day game strip and compact score header.
- Move the play feed directly beneath the score header for live games.
- Show the newest cards immediately, without requiring a tab change or scrolling past analysis.
- Place each sport’s visual immediately after the newest live-play area, then keep box score, leaders, and deeper details below or behind the existing tabs.
- Remove the standalone “Why it matters,” game-control/outlook, and momentum sections from game screens.
- Preserve pregame information before games and useful final-game details after the feed.

## Shared live-card behavior
- Keep one shared play-card system, with sport-aware grouping rather than separate screens.
- Animate newly inserted or updated cards subtly so plays feel immediate without covering controls or interrupting scrolling.
- Prioritize the play outcome, player headshot/name, score state, time/period, and concise supporting detail.
- Keep full source detail expandable when useful.
- Continue real-time updates with short polling as fallback, and verify inserts and updates target the currently open sport, competition, and game.

## Sport-specific grouping
- **Football / college football:** one card per snap; scoring and major defensive plays carry player milestones when triggered.
- **Basketball:** group a player’s connected free throws into one card; retain individual possessions for shots, turnovers, rebounds, and major events.
- **Baseball:** one live card per plate appearance; update that same card pitch by pitch with count, pitch result/type/speed, batter, pitcher, outs, bases, and final result.
- **Hockey:** one card per meaningful event, with shots, saves, penalties, and goals presented distinctly.
- **Soccer:** one card per meaningful event, with goals, cards, substitutions, saves, VAR, and major chances prioritized.
- **UFC:** keep round and result events in the same card language, using the richer fight center as supporting detail because a reliable strike-by-strike public feed is not available.

## Achievements inside plays
- Remove floating achievement banners, separate achievement cards, and achievement rails from the live game screen.
- Match each detected milestone to its triggering play and decorate that play card instead.
- Examples include a fiery fifth-touchdown treatment, a hat-trick goal card, a grand slam or multi-homer treatment, a basketball scoring threshold or triple-double treatment, and a hockey hat-trick or goalie milestone.
- Use sport-specific visual treatments, concise milestone labels, and restrained animation; the underlying play remains readable and primary.
- Keep achievements elsewhere in the app, including profiles and badge collections, unchanged.

## Baseball reliability check
- Trace the exact live game from stored league feed through the game response and rendered feed to explain why available baseball cards are not visible.
- Ensure active plate appearances render before completion and update in place on every new pitch.
- Preserve completed at-bat cards, prevent duplicate general-feed rows, and keep finished-game fallback behavior.
- Test team-code mapping and league game IDs so every scheduled MLB game attaches to its live feed.

## Validation
- Test an active or replayed baseball game for pitch-by-pitch in-place card updates.
- Test representative football, basketball, hockey, soccer, and UFC games for card ordering and sport-specific treatment.
- Verify no achievement overlay or standalone achievement row appears during live play.
- Verify the score, newest play cards, and visual fit naturally on a 402×725 mobile screen without overlap.
- Verify smooth same-day game swiping, feed filters, finished games, reduced-motion behavior, and a clean build.
