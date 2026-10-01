# Trade Finder Percentage and Personalized Analysis

## Goal
Make every trade result explain more than a verdict. The finder will show a clear value split and a concise, deal-specific summary, followed by a tailored takeaway for each team.

## What will change

### 1. Replace the verdict-only result with a value split
- Keep the familiar Fair / Slight edge / Clear win / Lopsided label as a secondary shorthand.
- Lead with a two-sided percentage such as **Team Ben 53% · Team Berto 47%**.
- Calculate each team’s percentage from the value it receives, not the value it sends, so the stronger percentage always agrees with the favored team.
- Label the percentage as the trade-value share, not win probability or certainty.
- Handle perfectly even and near-zero packages safely without showing misleading percentages.

### 2. Add one personalized overall summary
- Show a short overall read directly beneath the percentage.
- Build it from the actual trade facts: team names, headline players, value gap, projected weekly starter change, strongest position gained, consolidation versus depth, injury context, roster-limit warnings, and dynasty/playoff context when available.
- Lead with the most meaningful consequence of that specific deal rather than repeating the grade label.
- Keep the wording concise enough for the clean mobile layout.

### 3. Add a tailored takeaway for each team
- Give both teams their own compact analysis covering what they gain, what they give up, and what must happen for the trade to work.
- Call out differences such as a starter upgrade, depth loss, positional need, stronger single asset, multiple usable pieces, injury risk, or an unchanged starting lineup.
- Use player and team names naturally so the two sides do not read like mirrored copy.
- Keep the deeper player-value rows and lineup-impact numbers available below the summaries.

### 4. Make the writing varied but dependable
- Expand the shared narrative helper with fact-driven sentence selection and several structures for each situation.
- Keep output deterministic: the same trade and league context produce the same analysis.
- Do not add live AI calls, loading delays, usage limits, or summaries that can invent unsupported details.
- Use football and basketball wording through the same sport-aware grading path.

### 5. Apply it everywhere the shared grade appears
- Use the enhanced result in both the Trade Calculator and Trade Hub’s shared builder.
- Preserve the same analysis for completed-trade grade stories so a posted grade does not contradict the calculator.
- Keep balancing suggestions, proposal flow, headshots, and current valuation math unchanged.

## Technical details
- Extend the shared trade-grade result with a clearly named received-value percentage for each team and richer overall/per-team narrative fields.
- Build the percentage from the existing blended league and market values; do not change player values or verdict thresholds.
- Expand the narrative inputs only with context already available to the grader, adding small derived facts such as headliner, position swing, package shape, and injury count.
- Update the shared trade result panel to make the percentage the visual headline and place the overall plus per-team summaries above the detailed value breakdown.
- Add focused tests for even trades, a clear edge, one-for-many consolidation, depth-heavy packages, lineup gains, injuries, roster warnings, and sparse/zero-value data.

## Verification
- The favored team and the larger percentage always agree.
- Percentages total 100% and remain stable for the same trade.
- Different player/package/lineup combinations produce materially different summaries.
- No summary claims facts missing from the grade data.
- Trade Calculator, Trade Hub, and completed-trade stories remain consistent on football and basketball.
- Mobile and desktop layouts remain clean, with detailed analysis expandable rather than overwhelming the builder.
