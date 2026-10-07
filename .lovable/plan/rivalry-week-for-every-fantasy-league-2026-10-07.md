# Rivalry Week for Every Fantasy League

## What members get

- Commissioners can turn on Rivalry Week and choose which scoring period it uses.
- The setting works through the shared fantasy league system, so football, basketball, and future sports use the same feature.
- During Rivalry Week, the league home screen gets a special broadcast-style takeover that feels important without crowding the matchup.
- Every matchup in the rivalry period is clearly labeled across the home screen, schedule, and scores.

## Commissioner controls

- Add Rivalry Week controls inside League Settings: enabled, scoring period, and an optional short event name.
- Add an “Edit rivalry matchups” action that opens the selected period in the Schedule screen.
- Let the commissioner pair teams using compact team selectors.
- Validate the full set before saving: every team appears exactly once, no team can face itself, and no duplicate matchup is allowed.
- Save all pairings together so a partial edit cannot leave the schedule broken.
- Preserve scores and lineups by blocking matchup edits after the rivalry period has started.

## Rivalry-week presentation

- Give the current matchup panel a layered broadcast treatment using the existing BB Sports surfaces, borders, typography, and semantic colors.
- Add a compact “Rivalry Week” masthead, opposing team crests, series-style versus detail, and a restrained animated accent.
- Carry a smaller rivalry marker into League Pulse, the full schedule, and the weekly scoreboard.
- Respect reduced-motion preferences and keep the existing compact mobile matchup layout.

## Technical details

- Extend the existing league schedule settings with normalized rivalry metadata so older leagues remain unchanged.
- Add one commissioner-only server action that validates membership, period bounds, team ownership within the league, and complete pair coverage before replacing that period’s pairings.
- Reuse `schedule_matchups` rather than creating a parallel rivalry schedule, keeping scoring, standings, win history, and notifications on their existing paths.
- Return rivalry metadata with matchup and schedule reads so every fantasy sport renders the same state from shared queries.
- Invalidate schedule, scoreboard, matchup, and settings caches after edits.

## Verification

- Test valid and invalid pairings, odd-team handling, duplicate teams, self-matchups, and edits after a period starts.
- Verify commissioner and member views, football and basketball leagues, phone layouts, reduced motion, and non-rivalry weeks.
- Confirm standings, scores, lineups, and existing game-of-the-week behavior remain unchanged.