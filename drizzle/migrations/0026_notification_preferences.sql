CREATE TABLE public.notification_preferences (
  user_id UUID PRIMARY KEY,
  chat_all BOOLEAN NOT NULL DEFAULT false,
  chat_mentions BOOLEAN NOT NULL DEFAULT true,
  direct_messages BOOLEAN NOT NULL DEFAULT true,
  trades BOOLEAN NOT NULL DEFAULT true,
  waivers BOOLEAN NOT NULL DEFAULT true,
  player_news BOOLEAN NOT NULL DEFAULT true,
  roster_moves BOOLEAN NOT NULL DEFAULT true,
  draft BOOLEAN NOT NULL DEFAULT true,
  lineup_reminders BOOLEAN NOT NULL DEFAULT true,
  matchup_results BOOLEAN NOT NULL DEFAULT true,
  league_announcements BOOLEAN NOT NULL DEFAULT true,
  push_enabled BOOLEAN NOT NULL DEFAULT true,
  quiet_hours_enabled BOOLEAN NOT NULL DEFAULT false,
  quiet_start SMALLINT NOT NULL DEFAULT 22,
  quiet_end SMALLINT NOT NULL DEFAULT 8,
  timezone_offset_minutes SMALLINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own prefs select" ON public.notification_preferences
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own prefs insert" ON public.notification_preferences
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own prefs update" ON public.notification_preferences
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own prefs delete" ON public.notification_preferences
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();