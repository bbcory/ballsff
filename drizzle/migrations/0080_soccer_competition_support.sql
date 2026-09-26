ALTER TABLE public.sport_games ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
ALTER TABLE public.sport_standings ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
ALTER TABLE public.game_plays ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
ALTER TABLE public.sport_month_sync ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
ALTER TABLE public.game_alert_prefs ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
ALTER TABLE public.sports_follows ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
ALTER TABLE public.sport_moments ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS sport_games_competition_date_idx ON public.sport_games (sport, competition, game_date);
CREATE INDEX IF NOT EXISTS sport_games_competition_status_idx ON public.sport_games (sport, competition, status);
CREATE INDEX IF NOT EXISTS sport_standings_competition_idx ON public.sport_standings (sport, competition, season, group_name, position);
CREATE INDEX IF NOT EXISTS game_plays_competition_game_idx ON public.game_plays (sport, competition, external_game_id, sequence DESC);
CREATE INDEX IF NOT EXISTS sport_month_sync_competition_idx ON public.sport_month_sync (sport, competition, month);
CREATE INDEX IF NOT EXISTS game_alert_prefs_competition_idx ON public.game_alert_prefs (user_id, sport, competition, external_game_id);
CREATE INDEX IF NOT EXISTS sports_follows_competition_idx ON public.sports_follows (user_id, sport, competition);
CREATE INDEX IF NOT EXISTS sport_moments_competition_idx ON public.sport_moments (sport, competition, game_date, detected_at DESC);