CREATE INDEX IF NOT EXISTS idx_player_stats_season_week ON public.player_stats (season, week, season_type);
CREATE INDEX IF NOT EXISTS idx_player_projections_season_week ON public.player_projections (season, week, season_type);
CREATE INDEX IF NOT EXISTS idx_nfl_players_external_id ON public.nfl_players (external_id);