ALTER TABLE public.live_activity_follows ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS live_activity_follows_competition_idx
  ON public.live_activity_follows (user_id, sport, competition, external_event_id, status);
