# Trade Value Grade 1–99 display

## What will change
- Replace every user-facing raw trade-point number with a **Value Grade** from 1–99.
- Set the highest-valued player in each league to **99** and calculate everyone else from the same underlying trade value model.
- Use a non-linear curve so elite players separate more clearly while useful starters and bench players still retain meaningful grades.
- Show semantic color tiers everywhere the grade appears: green at the top, then yellow, orange, and red at the bottom.
- Update the Trade Calculator, Trade Hub roster lists, My Block, Trade Alerts, package summaries, and expanded player details.

## Scale behavior
- Keep the existing detailed valuation engine unchanged for trade fairness, package totals, roster-fit analysis, and balancing suggestions.
- Convert its internal value to a display grade only; the best player is always 99 and zero-value players display 1.
- Use decimals internally for sorting and package math, but display whole-number grades.
- Reduce ties among elite players through a steeper top-end curve; ties remain acceptable when players are genuinely close.
- Rename visible labels to **Value Grade** and remove “trade pts,” raw package values, and hidden legacy/public-market numbers from the user-facing breakdown.

## Verification
- Add focused tests for the 1–99 bounds, top-player 99, monotonic ordering, low-end floor, and top-end separation.
- Run the trade tests and verify the preview build is clean.
