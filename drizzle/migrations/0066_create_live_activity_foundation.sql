DO $$ BEGIN
  CREATE TYPE public.live_activity_sport AS ENUM ('nfl','nba','mlb','nhl','ncaaf','ncaam','ncaaw','fantasy');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE public.live_activity_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sport public.live_activity_sport NOT NULL,
  external_event_id text,
  league_id uuid REFERENCES public.leagues(id) ON DELETE CASCADE,
  matchup_id uuid REFERENCES public.schedule_matchups(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
  last_state jsonb,
  last_fingerprint text,
  created_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT live_activity_target_check CHECK (
    (sport <> 'fantasy' AND external_event_id IS NOT NULL AND league_id IS NULL AND matchup_id IS NULL)
    OR
    (sport = 'fantasy' AND external_event_id IS NULL AND league_id IS NOT NULL AND matchup_id IS NOT NULL)
  )
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.live_activity_follows TO authenticated;
GRANT ALL ON public.live_activity_follows TO service_role;
ALTER TABLE public.live_activity_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own live activity follows" ON public.live_activity_follows
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE UNIQUE INDEX live_activity_real_active_unique ON public.live_activity_follows(user_id, sport, external_event_id) WHERE status = 'active' AND external_event_id IS NOT NULL;
CREATE UNIQUE INDEX live_activity_fantasy_active_unique ON public.live_activity_follows(user_id, league_id, matchup_id) WHERE status = 'active' AND matchup_id IS NOT NULL;
CREATE INDEX live_activity_follows_worker_idx ON public.live_activity_follows(status, sport, updated_at);

CREATE TABLE public.live_activity_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  follow_id uuid NOT NULL REFERENCES public.live_activity_follows(id) ON DELETE CASCADE,
  activity_id text NOT NULL,
  push_token text NOT NULL,
  platform text NOT NULL DEFAULT 'ios' CHECK (platform = 'ios'),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, activity_id),
  UNIQUE(push_token)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.live_activity_registrations TO authenticated;
GRANT ALL ON public.live_activity_registrations TO service_role;
ALTER TABLE public.live_activity_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own live activity registrations" ON public.live_activity_registrations
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX live_activity_registrations_active_idx ON public.live_activity_registrations(follow_id) WHERE revoked_at IS NULL;

CREATE TABLE public.live_activity_update_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL REFERENCES public.live_activity_registrations(id) ON DELETE CASCADE,
  fingerprint text NOT NULL,
  event_kind text NOT NULL CHECK (event_kind IN ('update','end')),
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(registration_id, fingerprint, event_kind)
);
GRANT SELECT ON public.live_activity_update_log TO authenticated;
GRANT ALL ON public.live_activity_update_log TO service_role;
ALTER TABLE public.live_activity_update_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own live activity updates" ON public.live_activity_update_log
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.live_activity_registrations r
      WHERE r.id = registration_id AND r.user_id = auth.uid()
    )
  );

CREATE TABLE public.live_activity_preferences (
  user_id uuid PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  nfl boolean NOT NULL DEFAULT true,
  nba boolean NOT NULL DEFAULT true,
  mlb boolean NOT NULL DEFAULT true,
  nhl boolean NOT NULL DEFAULT true,
  ncaaf boolean NOT NULL DEFAULT true,
  ncaam boolean NOT NULL DEFAULT true,
  ncaaw boolean NOT NULL DEFAULT true,
  fantasy boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.live_activity_preferences TO authenticated;
GRANT ALL ON public.live_activity_preferences TO service_role;
ALTER TABLE public.live_activity_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own live activity preferences" ON public.live_activity_preferences
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);