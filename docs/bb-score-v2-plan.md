# BB Score v2 — ready to build

Status: BUILT (Nov 7, 2026). Card XP is recomputed onto the new scores (Cory: every count updated). Cory wants all of it,
and every BB Score shown or used anywhere in the app moved to the new scores.

## Findings (current engine, src/lib/bb-score.ts)
- One football curve for every position: a routine QB day (25/35, 300 yd, 2 TD) = 77.7, an elite pass-rush day
  (3 sacks, 2 TFL, FF) = 65.1, a 14-tackle LB game = 47.3, 5/5 FG kicker = 62.4. Defense packs almost never see 88+.
- Curve anchors are hand-set, never checked against real score distributions.
- The clutch/leverage bonus exists but bb-score.server.ts never passes `leverage` (always 0).
- Blowout loss ×0.9 (45-pt night 86 → 81.3); blowout-win garbage time isn't discounted.
- No overtime normalization, no opponent strength, no receiver efficiency (targets unused).

## Plan
1. Quick fixes: defensive weights up (sacks, TFL, PD, QB hits); targets + yards/target for receivers (ESPN key
   `receivingTargets`); softer blowout-loss cut + small blowout-win garbage-time discount; OT scaled toward
   regulation (NBA/NHL/NFL); clutch from play-by-play (scoring share in close + late states).
2. Data-driven calibration: script over 3 seasons of player_game_scores; anchors per sport AND position group
   (NFL: QB, RB, WR/TE, DEF, K) so each score = the same percentile everywhere
   (50 ≈ typical starter, 70 ≈ top 7%, 82 ≈ top 1.5%, 88 ≈ top 0.5%, 92+ ≈ historic). Store anchors as a
   generated constant; tested.
3. Opponent strength: ±6% cap from opponent defensive quality.

## Rollout (keep every consumer consistent)
- Add `bb_version` to player_game_scores; regrade history with the existing bb-backfill job.
- Consumers to move together: card XP (cards.server / cards.ts), Moment drops (≥80), pack finish pools
  (FINISH_POOL_MIN), Set Cards + inserts (card-types thresholds), Top pulls, bb-leaders, box-score share graphic,
  mini-games, daily picks, player history/lines.
- Card XP already granted is stored per game (card_xp_log): decide forward-only vs. recompute (ask Cory).
- Keep thresholds' meaning by calibrating to percentiles; re-check the 88+ supply for Black 1/1 / Superfractor.
