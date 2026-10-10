# Site Admin: Big Balls Trade Lab + Rankings Gap Report

Two new Site Admin tabs, visible only to you (server-checked admin role). Nothing changes in the league Trade Hub or Trade Calculator members use.

## 1. Trade Lab (Big Balls only)

A private calculator locked to the Big Balls league. Same core formula as the member calculator, upgraded, and it **ignores your hand-made rankings**.

**Its own independent value source**, rebuilt fresh from:
- Our projection engine (rest-of-season weekly projections, bye weeks, injury return timing)
- Consensus market (Sleeper ADP/rank + ESPN rank + stored market values), blended
- Real production so far (points per game, usage trend: carries/targets/snap share over the last 4 weeks)
- Big Balls scoring settings and roster/lineup slots

**What makes it more advanced**
- Value Grade (1–99) for every player and pick, plus a confidence band (low / likely / high) instead of one number
- Breakdown per player: season-long value, playoff-weeks value (weeks your league's playoffs run), injury risk, usage trend arrow, schedule strength rest of season
- Team-fit view for both sides: starting lineup points before vs after, weekly win-probability change, playoff odds change, positional depth before vs after
- "Sell high / buy low" flag when the market rates a player much higher or lower than our model (the Ashton Jeanty case)
- Fairness verdict with a suggested balancing piece from either roster
- Draft picks valued by projected finish of the team that owns them
- Both rosters chosen freely (any two Big Balls teams), plus free agents for what-if adds

## 2. Rankings Gap Report

Compares your rankings with outside sources, **only for players you've actually ranked**.

- Per position table: your rank, our model's rank, Sleeper, ESPN, consensus average, and the gap (yours vs consensus)
- Biggest differences highlighted: "you're higher" and "you're lower" lists
- Summary: average gap per position, how closely you match consensus overall
- Filters: position, weekly vs season, minimum gap
- Optional: how your past rankings did against actual results (accuracy score), if enough weeks are done

## Technical details
- New routes `src/routes/_league/admin_.trade-lab.tsx` and `admin_.rank-gaps.tsx`; tabs added to `AdminTabs`.
- `src/lib/admin-trade-lab.server.ts`: independent valuation pipeline reusing `trade-scale`/`trade-value` math but feeding from projections + `market_values` + Sleeper/ESPN snapshots + `player_stats` usage, never `ranking_board_entries`. Big Balls league resolved server-side.
- `src/lib/admin-rank-gaps.server.ts`: joins admin board entries with `weekly_player_rankings`, `espn_rank_snapshots`, `market_values`.
- `admin-trade-lab.functions.ts` with `has_role` admin check before any admin-client reads.
- Unit tests for confidence band, playoff-weeks weighting and gap math.
