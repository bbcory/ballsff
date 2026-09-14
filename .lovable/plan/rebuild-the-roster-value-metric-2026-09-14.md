# Rebuild the roster value metric

Today a position room is scored off ranking position alone, with the best player counting almost everything. That's why a WR room of #1 / #21 / #23 outranks #3 / #5 / #10 — rank 1 is worth 100, rank 3 is worth 82, and the extra guys barely count. Rank position is the wrong unit: the drop from WR3 to WR5 is small, the drop from WR10 to WR21 is huge, and rank numbers can't see that.

The fix is to stop valuing players by rank and start valuing them by **projected points above a replacement-level player at that position**, calibrated against outside market data, then score a room by the lineup it actually produces.

## How value will be calculated

1. **Points, not rank.** Each player gets a rest-of-season points projection (per-game rate from the cached weekly projections, times games remaining). That is the raw currency, and it naturally has non-linear gaps.
2. **Above replacement.** For each position we compute the replacement level for this league's exact settings (team count, starting slots, flex eligibility, reception scoring, TE premium). A player's value = his projected points minus that replacement baseline, floored at zero. In a 10-team league the ~WR30 is roughly free, so he is worth ~0, while a true WR1 carries a huge surplus.
3. **Your board still sets the order.** Your manual overall/positional board is blended in: where your board and the projections disagree on a player's standing, your board wins on ordering, and the points model supplies the size of the gap. Players you have ranked but who lack projections get a value interpolated from neighbors on your board rather than dropping to the floor.
4. **Market sanity check.** The app fetches free public redraft trade values (FantasyCalc, no account or key needed), caches them, and uses them only to validate and smooth the shape of the value curve — flagging a player whose model value is far off the market. It never overrides your board's order.

## How a position room is scored

- Fill the lineup first: the starters at that position (plus the flex, awarded to whichever RB/WR/TE surplus is highest) are summed at full value.
- Remaining players count as insurance — a sharply diminishing bonus, larger for a genuinely startable backup, near zero for a deep bench body.
- Room strength is then expressed on the familiar 0–100 scale relative to the league, so #1 / #21 / #23 lands behind #3 / #5 / #10.
- Team composite is the sum of the surplus across all positions (QB/RB/WR/TE, with K/DEF a minor factor), not an average of group grades — so a team can't be dragged down by a weight it doesn't actually start.

## Transparency

Position Ranks and Home will show, per room, each player's projected points, his surplus over replacement, whether he counts as a starter / flex / insurance, and how much he contributed to the room's score. Any player whose value is flagged as far from market gets a small marker.

## Technical notes

- New module `src/lib/player-value.ts`: replacement-level solver from `league_settings` (roster slots, team count, scoring), rest-of-season projection from `player_projections` + `nfl_players.proj_ppr`, board blending, lineup-aware room scoring.
- Rewrite the scoring half of `src/lib/rankings.functions.ts` (`rankValue`, `DEPTH_WEIGHTS`, `groupScore`, `autoTeamPositionRanks`) to use it; `compositeFromGroupScores` in `src/lib/positional-composite.ts` switches from weighted average of grades to total surplus.
- New cached table `market_values` (player match by name+position, source, value, fetched_at) with a server function that refreshes from the public FantasyCalc endpoint, plus a manual refresh in admin. Used for the sanity-check flag only.
- Validation pass: print the WR/RB/QB room tables for Big Balls before and after so we can confirm the ordering matches intuition, including the #1/#21/#23 vs #3/#5/#10 case.
- No changes to your board data, positional ranks, or league engine behavior.
