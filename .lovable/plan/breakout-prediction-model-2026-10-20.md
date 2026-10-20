# Breakout Prediction Model

## Goal
Swap the current weak breakout list (just "his recent trend is up 1.5+ points") for a real model that makes bold calls, like "Parker Washington is ranked WR40 but plays like a WR20." It runs in every sport, puts picks in Safe / Bold / Long shot tiers with a confidence %, and makes two kinds of calls: next few weeks and rest of season.

## How it decides (football)
Each player gets a Breakout Score from 0 to 100, built from signals that tend to show up before the points do:

1. **Opportunity growth**: snap %, route share, target share, carry share and red-zone looks, rising over his last 3 games compared with earlier games.
2. **Efficiency under the surface**: yards per target, EPA per target or carry, explosive plays and catch %. Strong efficiency with only modest playing time means the upside goes unused.
3. **Points he should have scored vs. points he did score**: expected points from targets, air yards and red-zone looks, compared with his real points. Players who scored less than they should have get a boost.
4. **Path to more work**: an injured teammate, a traded or cut starter, a depth-chart change, or a weak player ahead of him. This uses our Status data and roster data.
5. **Environment**: implied team totals, how pass-heavy the offense is, and upcoming schedule strength (next 3 weeks, or rest of season).
6. **Profile**: age and years in the league (2nd and 3rd-year receivers break out most often), draft spot when we have it, and his best single-game high.
7. **Gap to his ranking**: how far below his model score his consensus or ESPN rank sits. This is what makes a "WR40 who should be WR20" pick possible.

Signals are compared within each position, then weighted into a score. We tune the weights against the 2024 and 2025 seasons: what did the model say after Week 4, and who actually broke out later? We report its real hit rate.

## Tiers
- **Safe**: big role already, numbers about to catch up. Confidence is usually 60% or higher.
- **Bold**: growing role or strong efficiency on limited work. About 35–60%.
- **Long shot**: depends on something changing (an injury ahead of him, a new starter). Under 35%, labeled clearly.

Each pick shows:
- the target rank ("WR40 now → WR20 ceiling")
- the 2–3 signals behind the call, in plain words
- what would make it fail
- a small chart of his playing time and usage trend

## Two modes
- **Next 3 weeks**: leans on recent usage, upcoming schedule and openings in the depth chart.
- **Rest of season**: leans on deeper usage, the profile signals and the gap to his ranking.

## Other sports (simpler versions)
- **Basketball**: minutes trend, usage rate, injured teammates, per-36 production, recent games.
- **Baseball**: lineup spot, plate appearances, hard-contact numbers when the feed has them, and for pitchers strikeouts and innings trend.
- **Hockey**: ice time, power-play time, shots trend, line changes.

Any signal the feed doesn't provide shows a dash and is left out of the score. Nothing is invented.

## Where it shows up
- **Lab**: a new **Breakouts** tool with sport buttons, the two mode tabs, tier sections, and a "Show long shots" switch. It is listed on the Lab home and in search. Tapping a player opens his Scores page. Players on Waivers get a small "Breakout" tag.
- **Admin Fantasy HQ**: a Breakouts tab built on your private, stronger values. It adds league-specific "available in your league" flags and suggested FAAB bids.
- **Track record**: each week's calls are saved, so the Lab can show a "Last week's calls" list with hits and misses. This keeps the model honest.

## Technical details
- Pure math lives in `src/lib/breakout-model.ts`: feature builders for each sport family, normalization within each position, a weighted score, a tier/confidence map and reason strings. Vitest tests cover tier thresholds, the expected-vs-actual points gap, the opening-in-the-depth-chart boost, and skipping missing signals.
- Server data: `src/lib/breakout.server.ts` reuses lab-intel (nflverse snaps/red zone/EPA by ESPN id), player_stats weekly rows, the Status/injury_stints roster openings, ESPN rostered %, and lab-totals implied totals. Daily sports reuse hoops.server/daily-feeds data.
- A tuning script fits weights on 2024–2025 player_stats and stores them as constants, with the hit rate noted in comments.
- A new table, `breakout_calls` (season, week, sport, player id, tier, score, mode), is public-read and filled by the Tuesday rankings job using `requireJobToken`/`runJob`. RLS and grants go in the same migration.
- Public Lab uses member values only and never imports the private HQ model. The HQ version passes private values into the same pure function.
- New route `src/routes/lab.breakouts.tsx` (with `?sport=`); new HQ tab inside fantasy-hq.tsx; registered in lab-tools.ts. The old `breakouts()` in lab.ts is replaced.
