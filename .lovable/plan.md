# Projection accuracy: us vs. the big sites

## What you get

A new panel in Site admin called **Projection accuracy**. One button — "Run comparison" — scores every completed week of the season and tells you, in plain numbers, how close our projections landed versus Sleeper's for the same players and the same week.

For each source you see:

- Average miss per player, in points (lower is better)
- How often the projection landed within 3 points
- Which source was closer that week, and by how much
- A season-to-date line combining every graded week

A run takes a few seconds and saves a snapshot, so the panel still shows the last result when you come back. Re-running refreshes it.

Below the numbers, a **Publish to leagues** switch. Off by default. Nothing appears anywhere for members until you flip it on, and flipping it off hides it again immediately.

## What members see once published

A small card on the formulas page in every league: "Our projections have been closer than Sleeper's in 6 of 9 weeks — average miss 4.1 pts vs 4.6." Tapping it opens a week-by-week page showing both sources for each completed week, plus the season line. Read-only, no formula details, no positional breakdown.

While the switch is off, neither the card nor the detail page exists for members.

## How the comparison is fair

- Only players both sources actually projected that week, so neither side gets credit for players the other skipped.
- Only players who were on an NFL roster and recorded a real stat line, so bye weeks and inactives don't dilute the result.
- Only projections at or above a small floor (roughly startable players), since everyone is accurate about a player projected for one point.
- Scored on the same PPR basis our league uses.

## ESPN

ESPN's weekly projections aren't collected anywhere today. The panel is built so a third column drops in without rework, and I'll attempt an ESPN weekly pull as part of this work. If their feed turns out unreliable, the ESPN column simply won't appear rather than showing numbers I don't trust.

## Technical detail

- Migration: `projection_accuracy_runs` (season, week, source, sample_size, mae, rmse, hit_rate_3, avg_bias, computed_at) with a unique key on season/week/source, plus GRANTs and RLS — service role writes, `authenticated` read only via the published-state check. Second site_settings key `projection_accuracy_published`.
- `src/lib/projection-accuracy.server.ts`: joins `player_projections_app.points_ppr` (ours), `player_projections.proj_ppr` (Sleeper) and `player_stats.pts_ppr` (actual) per season/week/player, applies the inclusion filters, computes the metrics, and upserts one row per source per week.
- `src/lib/projection-accuracy.functions.ts`: `runProjectionAccuracy` (site-admin gated, same `has_role` check as `setFormulasPublished`), `getProjectionAccuracy` (reads snapshots; refuses unless the caller is site admin or the published flag is on), `setAccuracyPublished`.
- Admin panel component mounted in `src/routes/_league/admin.tsx` beside `ProjectionEnginePanel`; member card on `src/routes/_league/formulas.tsx` gated on the published flag, with a new `/_league/projection-accuracy` detail route.
- ESPN attempt lives behind a separate source key (`espn`) written by the same run when the fetch succeeds; the UI renders whichever sources have rows.

## Out of scope

Positional breakdowns, per-player drilldowns, changes to the projection model itself, and any non-NFL sport.
