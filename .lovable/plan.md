# Make BB Score immediately visible

## Goal
Make BB Score feel like a core part of Live without adding another long section or exposing the private formula.

## Changes

1. **Prominent daily Top 5**
   - Move the existing Top BB Scores module higher on each supported sport’s Scores screen, directly around the main score slate instead of beneath Pick Five.
   - Show exactly the top five performances for the selected sport and day, ranked with player, team, score, and plain-English tier.
   - Keep the module visible before games begin with a short “scores appear once games start” state, so users learn that BB Score exists even when no grades are available.
   - Keep UFC excluded as intended.

2. **Simple BB Score explainer**
   - Add a small info icon beside BB Score headings.
   - Tapping it opens a compact phone-friendly explanation: BB Score is BB Sports’ 0–100 rating of a player’s impact in one game; it updates live, becomes final after the game, 70+ is a standout performance, and 90+ is exceptionally rare.
   - Mention that it considers the full performance and game context without revealing weights, calculations, or proprietary details.

3. **Consistent visibility**
   - Reuse the same info icon on the daily Top 5, the game-level BB Scores tab/view, and the Pick Five explanation.
   - Avoid duplicate Top 5 sections and preserve the current compact score cards and box scores unchanged.

4. **Mobile check**
   - Verify the updated sections at 360–430px widths, including opening and closing the explanation, with no horizontal overflow or new scrolling conflicts.

## Technical scope
Frontend presentation only, using the existing BB Score queries, tiers, and grading data. No database migration, scoring-formula change, provider change, fantasy-rule change, or PWA work.
