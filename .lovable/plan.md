# Live Player Moments and Achievements

## Goal
Add Real-style live player moments across every supported sport. When a notable play, single-game feat, career milestone, or multi-game streak happens, show a brief broadcast-style overlay, preserve it as a decorated feed item, and make its full context available from the game, player, and Scores home screens.

This is a visual information feature only: no points, rewards, or collectibles.

## Experience

### During a live game
- Show a short, non-blocking overlay for newly detected moments, using the athlete headshot, team identity, achievement title, live stat, and a sport-specific visual treatment.
- Keep the celebration brief, queue simultaneous moments, never replay the same event on refresh, and respect reduced-motion settings.
- Convert the corresponding play row into a permanent compact “moment” row that can be tapped for details.
- Use three importance levels so routine feats receive a restrained highlight while rare records and historic milestones receive the strongest presentation.

### Moment details
Tapping a moment opens a mobile sheet containing:
- what happened and the exact live stat line;
- when it happened, opponent, score, period/inning, and the triggering play when available;
- why it is notable, including the threshold or streak history;
- recent games contributing to a streak;
- links to the player and game.

### Places to revisit moments
- **Game details:** a compact Moments section above the normal play feed, with all achievements retained chronologically.
- **Player pages:** recent moments, active streaks, season highs, and milestone progress.
- **Scores home:** a small “Live moments” rail prioritizing currently live and most important achievements without crowding the scoreboard.

## Sport catalogs
Create one shared rule engine with sport-specific catalogs, not separate UI systems.

- **NFL / NCAAF:** multi-touchdown games and streaks, 100/150/200-yard rushing or receiving games, 300/400-yard passing, sacks, interceptions, pick-sixes, return touchdowns, field-goal distance, comeback/game-winning drives, and position-relevant records.
- **NBA / NCAAM / NCAAW:** scoring runs such as 10–0 or 12–0, individual hot streaks, double-doubles, triple-doubles, 30/40/50-point games, high assist/rebound/block/steal totals, clutch shots, and consecutive-game streaks.
- **MLB:** home-run and multi-home-run games, hitting streaks, multi-hit/RBI games, grand slams, strikeout totals, scoreless innings, shutouts, no-hit/perfect-game progress, walk-offs, and save streaks.
- **NHL:** goals, hat tricks, multi-point games, assist/point streaks, goalie save milestones, shutout progress, power-play/short-handed goals, overtime winners, and team scoring runs.
- **UFC:** knockdowns, takedown and significant-strike milestones, control-time dominance, submission attempts, round pace, finishes, and multi-fight win/finish streaks where reliable history exists.

Thresholds will account for sport, level, player position/role, game state, and rarity so normal production is not mislabeled as exceptional. College thresholds can differ from professional thresholds.

## Detection and data
- Add a shared achievement definition registry describing the sport, trigger type, threshold, importance, display copy, graphic treatment, and detail payload.
- Evaluate live play events for immediate moments and repeated team/player runs.
- Evaluate updated box-score snapshots for cumulative in-game feats that a single play cannot prove, such as a triple-double or 10th strikeout.
- Evaluate finalized player-game history for consecutive-game streaks and personal/season highs.
- Store each detected moment once with a deterministic key so polling, reconnecting, and stat corrections cannot create duplicates.
- Store the evidence used for the result, its current status, and correction metadata. If provider data is corrected, update or retract the moment rather than leaving false information.
- Persist player streak state and season totals for fast live evaluation instead of repeatedly scanning full history.
- Extend live-detail ingestion where current coverage is thin. Existing play data covers NFL, NCAAF, NBA, MLB, NHL, and limited UFC; college basketball will use live box-score snapshots first and gain play-level detection where the provider supplies dependable events.
- Use the existing scheduled score refresh to run small incremental achievement passes after new plays and player stats are stored. Historical backfill runs separately in bounded batches so live scores stay prioritized.

## Visual system
- Reuse the existing sport-aware play cues, player headshots, team logos/colors, badge reveal layering, sheets, and reduced-motion patterns.
- Give each sport its own recognizable motion language:
  - football: field-line sweep and end-zone pulse;
  - basketball: shot arc/net snap and run counter;
  - baseball: base-diamond trace and stat stamp;
  - hockey: rink trail and goal-light flash;
  - UFC: round-card strike and finish stamp.
- Keep layouts compact and readable in the current phone WebView, with no full-screen interruption for normal moments.
- Use semantic design tokens and existing controls throughout.

## Reliability and controls
- Make detection server-authoritative; the client only presents stored moments.
- Add rate limits and priority rules so several achievements from one play combine into one overlay rather than stacking noisily.
- Do not send push notifications as part of this feature.
- Provide an admin-only diagnostics view showing the triggering data, matched rule, deduplication key, corrections, and detection time.
- Allow individual rules to be disabled or threshold-adjusted without changing the shared presentation system.

## Technical details
- Add public-read, server-write tables for achievement definitions, detected game moments, and player streak/aggregate state. Each new public table receives explicit role grants, row-level security, indexes, and policies in the same migration.
- Add normalized DTOs and queries for game moments, player moments, and the Scores home rail.
- Subscribe live game screens to moment inserts/updates using the existing realtime path; acknowledge viewed overlays locally so a reload does not replay them.
- Keep historical/player queries bounded and indexed by sport, athlete, game, season, importance, and detected time.
- Record the shared cross-sport moment architecture in the project’s technical decisions.

## Validation
- Unit-test every rule family with qualifying, near-miss, duplicate, correction, and cross-game streak cases.
- Verify representative live/replayed games for all eight supported sports.
- Test simultaneous moments, reconnects, delayed stats, stat corrections, and finalized-game backfills.
- Test overlay queueing, detail sheets, game/player/home placement, and reduced motion at phone size.
- Confirm live score refresh performance remains prioritized and existing play feeds, score cards, alerts, and fantasy screens are unaffected.
