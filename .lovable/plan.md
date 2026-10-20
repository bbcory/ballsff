# Graphs across the app

Look: a mix of three styles. Mostly **sleek glow** (dark cards, smooth lines with a soft teal/blue glow, gentle draw-in animation) and **bold sporty** (thick bars, team colors, scoreboard-style numbers). The **clean minimal** style shows up in the thin grid lines, muted labels and roomy spacing. Every graph lets you tap for the exact number and game. Where it makes sense, you can switch the range (Last 3 / Last 5 / Season) and compare two players on the same chart.

## 1. One shared graph kit (built first)
Every graph uses the same set of pieces, so they all look and work alike:
- Trend line (glowing line, faded fill, game dots, dashed projection line)
- Bars (thick, team-colored, for actual vs projected; bye and missed weeks shown as gaps)
- Stacked share bars (target, carry and snap share)
- Range band (a typical range with a marker for "you are here")
- Radar or skill shape (profile across 5–6 stats, used for comparisons)
- Gauge or win-chance meter (matchups, playoff odds, confidence)
- Heat strip (strength of schedule, week by week)
- Standard tap tooltip, range switch, "Compare" picker with a second color, and a dash or empty message when data is missing (no invented points)
- Phone-first: full width, readable at 400 px, light on the processor

## 2. Player pages (Scores player page and fantasy card)
- Fantasy points by week: bars for actual, a line for projected, team colors
- Usage trend: snap %, target share and carry share over the season
- Season vs recent form, with a skill-shape comparison against another player
- Basketball, baseball and hockey: points per game and minutes or playing-time trend

## 3. Lab tools
- Rankings: tier chart (value drop-off curve, with tier breaks marked)
- Risers/Fallers: small trend lines in each row; tap to open a full chart
- Leaders and Combine stats: scatter plot (for example target share vs snap %) with the player you picked highlighted
- Breakouts: usage chart that grows into a full chart, plus a calibration chart for the track record (predicted vs actual hit rate)
- Trade check: rest-of-season points over time for each side, plus the fairness meter
- Start/Sit: two players' projected ranges (floor, median, ceiling) side by side
- Boom/Bust: weekly spread chart (already exists, will be restyled with the kit)
- Totals: implied vs actual score bars per game
- Strength of schedule: heat strip upgraded to the shared style
- Handcuffs: starter vs backup share of the work

## 4. Status / injuries
- Recovery timeline: range band (typical / fast / slow) with the player's day count marked
- Production before → while hurt → back: a three-part bar chart from similar cases
- Body map page: a bar chart of injuries by body region, next to the 3D view

## 5. Fantasy HQ and league
- Team projected points by week, plus a standings-over-time line
- Playoff odds trend and a matchup win-chance meter (updates live)
- Roster strength by position compared with the league average (radar chart)
- Restyle the existing win-history chart to match the kit

## 6. Keep it clean, not clunky
The new deep stats (Next Gen separation, yards after catch and rushing yards vs expected, expected points, drops, broken tackles, yards after contact, air yards, WOPR, EPA, CPOE and the rest) get a cleanup pass on every screen that shows them: Leaders, Combine stats, Breakouts cards, HQ player cards and player pages.
- Group them into a few plain sections (Usage, Efficiency, "Due for more", Toughness) instead of long lists of numbers.
- Show each stat as a percentile bar against his position, with the raw number second and a plain label ("Gets open: 82nd pct").
- Breakout cards show the top 3 reasons up front. Everything else sits behind "All signals."
- Leaders keeps the stat picker compact (a grouped sheet, not a long row of chips).
- Layouts can change where needed. If a page gets crowded, it will be reorganized instead of having more stacked on top.
- One main graph per section. Smaller graphs go behind a tap ("See chart"), into collapsible panels, or into a swipeable chart carousel.
- Tiny trend lines go in list rows. Full charts only open on tap, so lists stay easy to scan.
- Spacing, card sizes, headers and number styles are consistent everywhere. Each graph has at most 2–3 colors and one clear takeaway line ("Usage up 12% last 3 weeks").
- Remove or merge boxes the graphs replace, so the same info doesn't show twice.
- Before and after phone screenshots of every page that changes. Anything that looks busy gets trimmed.

## Order of work
1. Shared kit and styles  2. Player pages  3. Lab  4. Status  5. HQ and league  6. Phone-size screenshot pass on every new graph

## Technical details
- Uses recharts, which the app already has, wrapped in the existing ui/chart.tsx. New code goes in `src/components/charts/` (trend, bars, share, band, radar, gauge, heat strip, scatter, compare picker, range tabs).
- New design tokens in styles.css: chart-1…6, glow filters, grid/muted colors. Team colors are passed in as props.
- Charts are loaded lazily on the page, use `isAnimationActive` only on first draw, and use responsive containers with fixed heights.
- Data comes from the existing server functions and loaders (player_stats, nfl_advanced_weekly, injury_stints, breakout_calls, league scores). Only small extensions are added where a series is missing. No new tables.
- Public Lab still never imports the private HQ model. Missing values break the line instead of being filled in.
