# Cleaner My Team screen

## Goal
Rework My Team into a compact, mobile-first lineup sheet where every starter is visible together, without losing useful roster detail or lineup controls.

## What will change
- Combine the team identity, week selector, live score, projection, and remaining players into one compact top area.
- Replace the current roomy starter presentation with the selected precision-density rows: each starter and bench player keeps their headshot or team mark alongside position, player, opponent/status, current score, and projection.
- Keep injury, matchup, live-game, and empty-slot warnings visible without adding bulky cards.
- Move secondary player actions behind row expansion so they do not consume permanent space.
- Keep Add player, Best lineup, and Save lineup easy to reach in a compact action area.
- Add a small depth snapshot that highlights strong, thin, and injured position groups.
- Add a restrained roster-only news preview, sourced from news already available for players on that team.
- Place Bench and IR below the starters in compact expandable sections.

## Behavior to preserve
- Lineup editing, eligibility checks, pending add/drop flows, commissioner override, draft-grade popup, live scoring, and weekly selection.
- Football and basketball use the same screen and shared data flow, with only sport-required slot differences.
- Existing league isolation: no players, news, or settings may leak between leagues.

## Verification
- Check the signed-in My Team screen at phone size and confirm the complete starting lineup is visible together.
- Confirm lineup moves, Best lineup, Save lineup, player expansion, Bench/IR, depth, and news all behave correctly.
- Run the focused automated checks and confirm the preview has no build or runtime errors.
