# Compact BB Score-ranked box scores

## Goal
Make every game’s player box score easier to scan on a phone: best performances first, less wasted height, and stronger visual hierarchy without changing the established BB Sports style.

## Changes

1. **Rank each player section by BB Score**
   - Add the player’s stable athlete ID to the existing box-score response so rows can be matched to the correct game grade without relying on similar names.
   - Load the existing live BB Scores alongside the box score and sort each team/category section from highest to lowest BB Score.
   - Keep each sport’s existing sections and columns intact—passing stays passing, batting stays batting, and so on.
   - When a grade is not available yet, place graded players first, then use a sport-aware fallback: minutes for basketball/hockey where present, otherwise the section’s primary production stat, then preserve feed order for ties.
   - Refresh the ordering as live grades update, without making rows jump for insignificant ties.

2. **Put BB Score on each player row**
   - Add a small score badge at the upper-right of each player row using the existing BB Score color tiers.
   - Keep the badge visually secondary to the player name and primary stat, and omit it cleanly for sports or players without a grade.
   - Retain the dedicated BB Scores tab for the full ranked game view and explanation.

3. **Compact and polish the player cards**
   - Tighten vertical padding, avatar size, section headers, and stat spacing so more players fit on one phone screen.
   - Keep headshots, names, positions, starters, team tabs, totals, and all sport-specific columns readable.
   - Strengthen detail with restrained team/accent trim, clearer primary-stat emphasis, subtle rank treatment, and cleaner dividers—no oversized cards, gradients, or decorative clutter.
   - Preserve horizontal safety for categories with many columns and respect the selected appearance color.

4. **Verify behavior**
   - Add focused tests for ID-based grade matching, descending BB Score order, missing-grade fallback order, and stable ties.
   - Check live and final games across football, basketball, baseball, and hockey at phone width, including long names and wide stat groups.
   - Confirm no horizontal page overflow and that live refreshes do not disturb the selected team tab.

## Technical scope
Frontend presentation plus the existing box-score response shape. Reuse the current BB Score query and grading data; no scoring-formula, database, provider, fantasy-rule, or UFC data changes.
