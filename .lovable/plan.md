# Trade Calculator and Offer Builder Rework

## Goal
Turn the calculator and Trade Hub offer builder into one consistent, mobile-first trade workspace. Keep both team rosters visible, make selecting players obvious, add headshots throughout, and place the grade beside the trade being built instead of separating analysis from action.

## What will change

### 1. One shared trade builder
- Replace the calculator’s separate implementation with the same shared builder used in Trade Hub.
- Support two modes:
  - **Analyze:** any two league teams can be compared.
  - **Offer:** when one side is the user’s team, the completed trade can be proposed directly.
- Preserve links between Trade Hub and the full calculator without resetting selected players.
- Keep dynasty draft-pick selection available in leagues that use picks.

### 2. Cleaner two-roster trade construction
- Keep both rosters visible as requested, stacking them cleanly on phones and showing them side by side on wider screens.
- Give each side a clear team selector, selected count, total value, and “sends” label.
- Use headshot-first player rows with position, pro team, injury status, rank/value, and selected state.
- Add compact search and position filters independently to each roster.
- Sort each roster by trade value by default, with selected players pinned so they do not disappear while filtering.
- Prevent choosing the same team on both sides and clearly mark unavailable or untouchable players.
- Make deselection possible from either the roster row or the selected-player summary.

### 3. Trade package summary
- Place a compact package summary between/above the roster lists showing exactly who and what each team sends.
- Use headshots in the selected package, not text-only chips.
- Show empty slots as clear “Choose players” prompts.
- Keep Reset available without competing with the primary action.

### 4. Balanced, detail-oriented analysis
- Lead with one readable verdict: Fair, Slight edge, Strong edge, or Lopsided, including which team benefits.
- Show a proportional value bar and both package totals.
- Present three compact analysis areas together:
  - **Lineup impact:** projected weekly starter change for each team.
  - **Roster fit:** depth gained/lost, position effects, roster-limit warnings, and injury context.
  - **Player value:** league value, market comparison, role, rest-of-season projection, replacement value, and ranking context.
- Keep detailed player calculations expandable so the initial screen stays clean.
- Retain balancing-package suggestions and make them one-tap additions with headshots.
- Replace the long technical explanation with a short expandable “How this grade works” section.

### 5. Proposal workflow
- When the user’s team is involved, show a clear final review with optional note and **Send offer** action.
- Disable sending until both sides contain a valid package, and explain what is missing inline.
- When neither side is the user’s team, keep full analysis available but label it as comparison-only.
- After sending, return to Trade Hub Offers and refresh the offer list and grades.

### 6. Mobile fit and visual consistency
- Reuse the app’s existing headshot, position, injury, button, surface, border, and semantic color treatments.
- Keep rows comfortably tappable without returning to oversized cards.
- Avoid floating controls that cover roster content.
- Keep Bench/IR-level visual density: strong dividers, readable metadata, and stable row dimensions.
- Verify the builder at the current 402×725 phone size and a desktop width.

## Technical details
- Refactor `OfferBuilder` into the shared trade-building surface rather than maintaining two separate selection and grading implementations.
- Extend its inputs for analysis mode, initial team/player selections, and optional proposal capability.
- Keep the existing league-aware grading and proposal functions; no new database tables are needed.
- Use current roster and trade-hub data for headshots, rankings, block status, dynasty picks, and values.
- Preserve football and basketball behavior through the existing sport-aware queries and grading engine.
- Add focused tests for team selection constraints, package validity, and shared builder state where practical.

## Verification
- Typecheck and fantasy tests pass.
- Trade Calculator and Trade Hub render the same builder and grading language.
- Player headshots, filters, selected summaries, value totals, expandable analysis, and proposal submission work on mobile.
- No roster list, action area, or bottom navigation overlaps another element.
