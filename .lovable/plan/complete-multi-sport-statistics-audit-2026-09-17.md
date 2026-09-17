# Complete multi-sport statistics audit

## Goal
Make every player-stat category show the correct athletes and values across NFL, college football, NBA, MLB, and NHL, including individual team pages.

## Changes
- Fetch each statistical category with its own meaningful sort metric instead of reusing the provider’s default player page.
- Merge category-specific results into one stable table while preserving category values, pagination, team identity, and current/prior-season fallback behavior.
- Fix team pages so they display only athletes belonging to that team; do not trust the provider’s currently ignored team query parameter.
- Use roster membership as the team filter and retain each sport’s valid category groups:
  - NFL/CFB: passing, rushing, receiving, defense, interceptions, scoring, returns, kicking, punting.
  - NBA: general, offense, defense.
  - MLB: batting, pitching, fielding.
  - NHL: skater offense/penalties and goalie defense.
- Reset the selected category when changing sport or moving between team and league tables, preventing stale tabs and columns.
- Hide rows with no meaningful production in the selected category so quarterbacks do not appear in receiving/defensive leaderboards merely because the feed supplied zero-filled arrays.

## Validation
- Add focused tests for category merging, zero-row filtering, and team roster filtering.
- Probe all five public feeds and verify representative category leaders use the expected positions.
- Check NFL team rushing, receiving, and defensive tabs in the mobile preview, then smoke-test NBA, MLB, NHL, and college football stats.
- Confirm no horizontal page overflow and review the latest build/runtime diagnostics.
