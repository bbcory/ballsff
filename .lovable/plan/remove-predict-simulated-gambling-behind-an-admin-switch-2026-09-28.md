# Remove Predict (simulated gambling) behind an admin switch

Yes — staking points on game outcomes, spreads, totals and props counts as simulated gambling to Apple, even with free points. Removing it lets you change the App Store rating to "None" for simulated gambling and resubmit as an individual.

## What gets hidden (not deleted)
- Predict tab/section: Board, Games, My picks, Boards, How points work
- Pregame "Your picks" panel on live game pages, live props, Daily Five / Pick Five
- Picks leaderboard, prediction record cards on profile/roster/home
- Predict-sourced badges (hexagon) and any "Predict" entry in the world switcher
- Grading/settlement jobs for picks pause (no wasted server work)
- All predict pages redirect to Scores while off; existing data is kept

## Admin switch
- New "Predict (hidden)" toggle in Admin settings, off by default, site-admin only
- Turning it on restores everything exactly as it was

## Points rework (fills the gap)
Points stay free, earn-only, spent only in the Shop. New earn sources:
- Fantasy: daily check-in (moved to Shop/Profile), set a full lineup, weekly win, high score of the week, completed trade, draft completed
- Live Scores: following teams/players, opening games, watching a game live, earning a live achievement
- Same daily cap (400) so the economy stays balanced

## Badges rework
- Remove hexagon (predictions) badges from view
- Add new fantasy (shield) badges: lineup streaks, win streaks, blowout wins, comeback wins, trade maker, waiver hawk, draft grade A
- Add new live (circle) badges: game streaks watched, follow collector, witness live achievements, sports explorer (games in 5+ sports)

## Store wording
- Remove "picks", "lines", "props" copy from Shop, Terms, Help and walkthrough while off

## Technical details
- `site_settings.predict_enabled` flag (default false) read via a shared `usePredictEnabled` query; server fns in predict/predictions/live-props/mini refuse writes when off
- `beforeLoad` redirect on `predict.*` routes and `live.leaderboard` when off
- Conditionally render PredictionPanel, LiveProps, PickFive, PredictionRecordCard, world-toggle entry
- refresh-grading and settle-predict skip predict steps when off
- New earn events added to points.functions via existing award path with dedupe keys; new badges added to badges catalog; badge-bits filters predict source when off
