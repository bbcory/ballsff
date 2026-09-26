ALTER TYPE public.live_activity_sport ADD VALUE IF NOT EXISTS 'soccer';

ALTER TABLE public.live_activity_preferences ADD COLUMN IF NOT EXISTS soccer boolean NOT NULL DEFAULT true;

ALTER TABLE public.sport_games DROP CONSTRAINT IF EXISTS sport_games_sport_external_id_key;
ALTER TABLE public.sport_games ADD CONSTRAINT sport_games_sport_competition_external_id_key UNIQUE (sport, competition, external_id);

ALTER TABLE public.game_plays DROP CONSTRAINT IF EXISTS game_plays_sport_external_game_id_sequence_key;
ALTER TABLE public.game_plays ADD CONSTRAINT game_plays_sport_competition_game_sequence_key UNIQUE (sport, competition, external_game_id, sequence);

ALTER TABLE public.sport_standings DROP CONSTRAINT IF EXISTS sport_standings_sport_season_group_name_team_code_key;
ALTER TABLE public.sport_standings ADD CONSTRAINT sport_standings_sport_competition_season_group_team_key UNIQUE (sport, competition, season, group_name, team_code);

ALTER TABLE public.sport_month_sync DROP CONSTRAINT IF EXISTS sport_month_sync_pkey;
ALTER TABLE public.sport_month_sync ADD CONSTRAINT sport_month_sync_pkey PRIMARY KEY (sport, competition, month);

ALTER TABLE public.game_alert_prefs DROP CONSTRAINT IF EXISTS game_alert_prefs_user_id_sport_external_game_id_key;
ALTER TABLE public.game_alert_prefs ADD CONSTRAINT game_alert_prefs_user_sport_competition_game_key UNIQUE (user_id, sport, competition, external_game_id);