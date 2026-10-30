# League Lore: Expanded History Hub

The History page becomes a tabbed hub. Everything works for any league using BB's own data. Big Balls also gets its imported ESPN seasons (2023–2025, plus any earlier season ESPN still has) mixed in.

## What members will see (History page tabs)

1. **Timeline**: the current commissioner-written entries stay here, unchanged.
2. **Record Book**: all-time highest and lowest scores, biggest blowouts, closest games, longest win and loss streaks, most points in a season, playoff records. Every record links to the game.
3. **Trophy Room**: a champion banner for each season, runner-up, regular-season #1, and last place. The newest champion also shows as a banner on the league home page.
4. **Seasons**: one recap page per year with final standings, playoff bracket, champion, best and worst weeks, the draft, trades, and that season's superlatives.
5. **Managers**: a career page for each franchise. Shows all-time record, win %, points, playoff trips, titles, best season, rivalries, draft history, and trades. Former members get their own page under their saved label.
6. **Head-to-Head**: choose any two managers to see every game they've played each other. Tapping a game opens the full box score: every starter and bench player with points, in the same compact style as the matchup screen.
7. **Drafts**: every season's draft board, plus the best late-round steals and biggest early busts, judged by season points.
8. **Trades**: every trade from every season. Each one shows the Then/Now value. Each team also gets a **"record with no trades"** line, worked out the same way as for current seasons: replay each week with the roster as it would have been, set the best lineup, and compare.
9. **Superlatives**: pick any season or **All-Time**. All-Time adds career awards, such as most titles, best trader, best drafter, unluckiest (most points against), and most heartbreaks.

## Big Balls import additions (admin, one time)

- The importer adds weekly box scores (every player on every roster, every week), draft results, and transactions for each imported season.
- A "Try earlier seasons" button checks back to 2010 and keeps whatever ESPN still has. If nothing exists before 2023, that's fine.
- Names come from the franchise mapping you already saved, so people who left or renamed stay correct.

## Future leagues

All tabs are built from BB's own seasons, games, rosters, drafts and trades. A brand-new league fills its history automatically as seasons finish. The ESPN tools appear only for Big Balls.

## Technical details

- New tables (members read, admins write): `league_history_rosters` (season, week, espn team, player espn id, slot, points), `league_history_drafts`, `league_history_trades` (items rebuilt from week-to-week roster snapshots, following existing trade-history rules).
- Importer views added: `mBoxscore`/`mRoster` for each scoring period, `mDraftDetail`, `mTransactions2`. Runs one season at a time so each call stays short.
- Pure module `src/lib/league-lore.ts` combines BB seasons (schedule_matchups, team_week_scores, draft_picks_v2, league_trades) and imported history into one game/roster/draft/trade shape, keyed by resolved franchise (team id or `former:` label). It computes records, streaks, trophies, career stats, H2H, steals and busts, and all-time superlatives. Tests cover each rule.
- The "record with no trades" calculation reuses the trade-retro and best-lineup logic. Results are cached per league and season in `lab_cache`, since past seasons don't change.
- `superlatives.ts` gains a season selector and an all-time combiner. The existing current-season output stays the same.
- `history.tsx` is restructured into tabs driven by search params. New routes: `history_.season.$year.tsx`, `history_.manager.$franchise.tsx`, `history_.game.$id.tsx` (box score). Each has its own head metadata.
- Only Big Balls sees the ESPN import controls (the league has saved credentials).
