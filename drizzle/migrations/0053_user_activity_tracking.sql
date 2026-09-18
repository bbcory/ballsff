CREATE TABLE public.user_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  events integer NOT NULL DEFAULT 0,
  platform text NOT NULL DEFAULT 'web',
  user_agent text
);

GRANT SELECT, INSERT, UPDATE ON public.user_sessions TO authenticated;
GRANT ALL ON public.user_sessions TO service_role;

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own sessions insert" ON public.user_sessions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sessions update" ON public.user_sessions
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sessions read" ON public.user_sessions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE INDEX user_sessions_user_idx ON public.user_sessions (user_id, last_seen_at DESC);
CREATE INDEX user_sessions_last_seen_idx ON public.user_sessions (last_seen_at DESC);

CREATE TABLE public.user_activity_events (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL,
  session_id uuid,
  kind text NOT NULL DEFAULT 'screen',
  name text NOT NULL,
  route text,
  league_id uuid,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.user_activity_events TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.user_activity_events_id_seq TO authenticated;
GRANT ALL ON public.user_activity_events TO service_role;
GRANT ALL ON SEQUENCE public.user_activity_events_id_seq TO service_role;

ALTER TABLE public.user_activity_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own activity insert" ON public.user_activity_events
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own activity read" ON public.user_activity_events
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE INDEX user_activity_user_idx ON public.user_activity_events (user_id, created_at DESC);
CREATE INDEX user_activity_created_idx ON public.user_activity_events (created_at DESC);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

CREATE OR REPLACE FUNCTION public.delete_old_activity()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE removed integer;
BEGIN
  DELETE FROM public.user_activity_events WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS removed = ROW_COUNT;
  DELETE FROM public.user_sessions WHERE last_seen_at < now() - interval '90 days';
  RETURN removed;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_old_activity() FROM anon, authenticated;