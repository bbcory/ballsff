# Pass 4 — Our own projection engine

Today every projected number on the site is Sleeper's projection, re-scored with each
league's rules. This pass builds our own weekly and rest-of-season projections from
usage, opponent strength, game context, betting lines and weather — stored in our own
tables, versioned, explainable, and switchable per league.

## What you'll see when it's done

- Every projected point total (scores, roster, player popup, value, trade calculator)
  comes from our model, with a small "why" breakdown on the player popup: usage,
  matchup, game total, weather, injury.
- Big Balls keeps today's behavior until you flip it, everyone else is on the new engine.
- Admin gets a Projections page: model health, old vs new side by side, backtest
  accuracy, and a manual rebuild button.
- The formulas page gets rewritten to describe the real model, still hidden until you publish.

## Step 1 — Data foundation

Backfill and keep fresh the inputs the model needs.

- Weekly actuals for the current season plus the two prior seasons, from the free
  Sleeper feed, including the usage fields already in the payload: snaps, snap share,
  targets, carries, routes-ish proxies, red-zone touches, air yards where present.
- A derived per-player usage table: rolling 3-week and season-to-date snap share,
  target share, carry share, red-zone share, and points-per-opportunity, refreshed weekly.
- Team context: pace (plays per game), pass rate over expected proxy, points scored,
  and opponent defense strength per position (reuse the existing DvP model, which is
  already calibrated and confidence-scored).
- Betting lines cached per game: game total and spread, giving an implied team total.
  Needs an odds API key — I'll open the secure key form when I get to that step.
- Weather cached per game: temperature, wind, precipitation, dome flag, from a free
  no-key forecast source plus a stadium coordinate table.
- Injury and news status already lives in `nfl_players.injury_status`; questionable/doubtful
  and out-for-teammate bumps are applied at projection time.

## Step 2 — The model

For each player and each remaining week, project a stat line (not just points), then
score it with the league's own rules. That keeps TE premium, reception values and
everything else exact per league.

1. **Baseline opportunity** — blend of rolling recent usage and season usage, with a
   prior pulled toward the player's position/draft-capital expectation. Early season
   leans on the prior, late season on observed usage.
2. **Team volume** — opportunity share times projected team plays, pass attempts and
   rush attempts, driven by pace plus implied team total from the betting line.
3. **Efficiency** — yards per target/carry and touchdown rate, shrunk toward position
   averages so a small hot streak doesn't run away with the projection.
4. **Matchup adjustment** — opponent DvP for that position, scaled by the DvP
   confidence rating so a thin sample moves the number less.
5. **Game context** — spread-driven script (big favorites run more, underdogs throw),
   weather penalties for heavy wind and precipitation on passing and kicking.
6. **Availability** — injury status multiplier and a hard zero for Out/IR/bye, with
   backup bumps when a starter ahead of them is out.
7. **Backtest and calibrate** — fit the blend weights against the two prior seasons,
   and keep the calibration numbers in the database so the model is reproducible.

Rest-of-season is the sum of the remaining weekly projections, which replaces the
current "average weekly projection times weeks left" shortcut.

## Step 3 — Storage, refresh, fallback

- New table for our projections: player, season, week, projected stat line, neutral
  points, model version, confidence, and the input contributions used for the "why".
- Rebuild weekly after the games finish, plus a light refresh when lines, weather or
  injury status change. Runs through the existing scheduled-job pattern.
- Fallback chain: our projection, then Sleeper's cached projection, then the current
  recent-form fallback. A screen never shows a blank number.

## Step 4 — Rollout and controls

- League setting `projection_source`: `app` (default for every league) or `legacy`.
  Big Balls is set to `legacy` so nothing about your league changes today; one switch
  in Admin moves it over whenever you're ready.
- Admin → Projections: model version, last rebuild, coverage, backtest accuracy
  (mean error vs Sleeper's on the same weeks), an old/new comparison table, and a
  rebuild button.
- Formulas page rewritten to describe the real model in plain language, still owner-only
  until you hit Publish.

## Technical notes

- New migration: `player_usage_weekly`, `game_odds`, `game_weather`, `nfl_stadiums`,
  `player_projections_app`, `projection_model_config`. All service-role write,
  authenticated read, with grants and RLS in the same migration.
- New server modules: `src/lib/projection-model.ts` (pure math, unit-testable),
  `src/lib/projection.server.ts` (data loading, rebuild, backtest),
  `src/lib/odds.server.ts`, `src/lib/weather.server.ts`, plus a
  `projectionFor(playerId, week, settings)` resolver used by `lineup.server.ts`,
  `player-value.server.ts`, `player-detail.server.ts` and `trade.functions.ts` so all
  consumers go through one place.
- New hook routes under `src/routes/api/public/hooks/`: `backfill-history`,
  `refresh-odds-weather`, `rebuild-projections`.
- Vitest coverage for the pure model: usage blending, shrinkage, weather and injury
  cases, and a backtest harness asserting the model beats the naive baseline.
- No changes to chat, drafts, waivers, trades UI, or the design system. No PWA work.

## Order of work

1. Migration plus history backfill and usage aggregation.
2. Odds and weather caching (secure key form for the odds provider at this point).
3. Model implementation, calibration, backtest, tests.
4. Wire consumers through the resolver with the fallback chain.
5. League setting, Big Balls set to legacy, Admin projections page.
6. Rewrite the formulas page; verify typecheck, build and phone-width screens.
