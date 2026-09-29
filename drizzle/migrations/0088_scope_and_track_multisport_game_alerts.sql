ALTER TABLE public.game_alert_log
  ADD COLUMN IF NOT EXISTS sport TEXT NOT NULL DEFAULT 'nfl',
  ADD COLUMN IF NOT EXISTS competition TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'sent',
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS sent_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS last_error TEXT;

ALTER TABLE public.game_alert_log
  DROP CONSTRAINT IF EXISTS game_alert_log_external_game_id_kind_ref_key;
CREATE UNIQUE INDEX IF NOT EXISTS game_alert_log_scoped_event_key
  ON public.game_alert_log (sport, competition, external_game_id, kind, ref);
CREATE INDEX IF NOT EXISTS game_alert_log_status_attempted_idx
  ON public.game_alert_log (status, attempted_at DESC);

ALTER TABLE public.game_follows
  ADD COLUMN IF NOT EXISTS competition TEXT NOT NULL DEFAULT '';
ALTER TABLE public.game_follows
  DROP CONSTRAINT IF EXISTS game_follows_user_id_sport_external_game_id_team_code_key;
CREATE UNIQUE INDEX IF NOT EXISTS game_follows_scoped_target_key
  ON public.game_follows (user_id, sport, competition, external_game_id, team_code);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_alert_log TO authenticated;
GRANT ALL ON public.game_alert_log TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_follows TO authenticated;
GRANT ALL ON public.game_follows TO service_role;