-- Two reads were scanning whole tables (found in the database's own timing, Dec 28, 2026), which slowed every other read:
--   * games looked up by their feed id alone (166,000 calls at 66 ms each: no index started with external_id);
--   * the day's top finished performances (1,069 calls at 4.7 s each, on a 1 GB table: no index without the sport first).
CREATE INDEX IF NOT EXISTS sport_games_external_id_idx ON public.sport_games (external_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS player_game_scores_final_day_score_idx ON public.player_game_scores (game_date, bb_score DESC) WHERE is_final;
