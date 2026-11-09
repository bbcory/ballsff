-- Full app audit fixes (Nov 2026): chat photo privacy, chat identity, site settings
-- allowlist, rate limits, removed league members, time zones for quiet hours,
-- server-timed "follow a live game" points, feedback replies and locked-out requests.

-- 1. Chat photos: readable only by the uploader or by people who can read the
--    message carrying the photo (the subqueries run under the reader's own RLS,
--    so league chat photos need league membership and DM photos need the thread).
DROP POLICY IF EXISTS "Members read chat images" ON storage.objects;
DROP POLICY IF EXISTS "Readers of the message read chat images" ON storage.objects;
CREATE POLICY "Readers of the message read chat images" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'chat-images' AND (
      owner = auth.uid()
      OR EXISTS (SELECT 1 FROM public.chat_messages m WHERE m.image_path = objects.name)
      OR EXISTS (SELECT 1 FROM public.dm_messages d WHERE d.image_path = objects.name)
    )
  );

DROP POLICY IF EXISTS "Owner or commish deletes chat images" ON storage.objects;
DROP POLICY IF EXISTS "Owner or league commish deletes chat images" ON storage.objects;
CREATE POLICY "Owner or league commish deletes chat images" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'chat-images' AND (
      owner = auth.uid()
      OR public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.chat_messages m
        WHERE m.image_path = objects.name AND m.league_id IS NOT NULL AND public.is_league_commish(m.league_id, auth.uid())
      )
    )
  );

CREATE INDEX IF NOT EXISTS chat_messages_image_path_idx ON public.chat_messages (image_path) WHERE image_path IS NOT NULL;
CREATE INDEX IF NOT EXISTS dm_messages_image_path_idx ON public.dm_messages (image_path) WHERE image_path IS NOT NULL;

-- 2. Chat identity: the name and team shown on a message come from the sender's
--    profile and team, never from what the phone sent. Server inserts (service
--    role: "Draft Lottery", "Expansion Draft") keep their labels.
CREATE OR REPLACE FUNCTION public.chat_message_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pname text;
  tname text;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;
  SELECT COALESCE(NULLIF(p.display_name, ''), NULLIF(p.username, ''))
    INTO pname FROM public.profiles p WHERE p.user_id = NEW.user_id;
  NEW.display_name := COALESCE(pname, 'Member');
  IF TG_TABLE_NAME = 'chat_messages' THEN
    IF NEW.league_id IS NOT NULL THEN
      SELECT t.name INTO tname FROM public.teams_v2 t
        WHERE t.league_id = NEW.league_id AND t.owner_user_id = NEW.user_id
        ORDER BY t.created_at LIMIT 1;
      IF tname IS NULL THEN
        SELECT t.name INTO tname FROM public.team_managers tm JOIN public.teams_v2 t ON t.id = tm.team_id
          WHERE tm.league_id = NEW.league_id AND tm.user_id = NEW.user_id LIMIT 1;
      END IF;
    END IF;
    NEW.team_name := COALESCE(tname, '');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.chat_message_identity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS chat_messages_identity ON public.chat_messages;
CREATE TRIGGER chat_messages_identity BEFORE INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.chat_message_identity();
DROP TRIGGER IF EXISTS dm_messages_identity ON public.dm_messages;
CREATE TRIGGER dm_messages_identity BEFORE INSERT ON public.dm_messages
  FOR EACH ROW EXECUTE FUNCTION public.chat_message_identity();

-- 3. Site settings: signed-out visitors and members only read public switches.
--    New settings are private unless they're added here or start with "public_".
DROP POLICY IF EXISTS "Public flags readable" ON public.site_settings;
CREATE POLICY "Public flags readable" ON public.site_settings
  FOR SELECT TO anon, authenticated USING (
    key IN ('app_design', 'formulas_published', 'pff_public', 'predict_enabled', 'projection_accuracy_published', 'feedback_enabled')
    OR key LIKE 'public\_%'
    OR public.has_role(auth.uid(), 'admin')
  );

-- 4. Rate limits (sign-ups, chat pushes, public endpoints). Service role only.
CREATE TABLE IF NOT EXISTS public.rate_limit_hits (
  key text NOT NULL,
  hit_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_limit_hits_key_at ON public.rate_limit_hits (key, hit_at DESC);
ALTER TABLE public.rate_limit_hits ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.rate_limit_hits TO service_role;

CREATE OR REPLACE FUNCTION public.rate_limit_take(_key text, _window_seconds integer, _max integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(_key));
  SELECT count(*) INTO n FROM public.rate_limit_hits
    WHERE key = _key AND hit_at > now() - make_interval(secs => _window_seconds);
  IF n >= _max THEN
    RETURN false;
  END IF;
  INSERT INTO public.rate_limit_hits (key) VALUES (_key);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.rate_limit_take(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rate_limit_take(text, integer, integer) TO service_role;

-- 5. People a commissioner removed can't rejoin with the same code until they're let back in.
CREATE TABLE IF NOT EXISTS public.league_removed_members (
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  removed_by uuid,
  removed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, user_id)
);
ALTER TABLE public.league_removed_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Commissioners see removed members" ON public.league_removed_members;
CREATE POLICY "Commissioners see removed members" ON public.league_removed_members
  FOR SELECT TO authenticated USING (public.is_league_commish(league_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.league_removed_members TO authenticated;
GRANT ALL ON public.league_removed_members TO service_role;

-- 6. Quiet hours follow the real time zone (daylight saving included).
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS time_zone text;

-- 7. "Follow a live game" points are timed on the server.
CREATE TABLE IF NOT EXISTS public.live_watch_starts (
  user_id uuid NOT NULL,
  game_id text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, game_id)
);
ALTER TABLE public.live_watch_starts ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.live_watch_starts TO service_role;

-- 8. Feedback replies (shown to the sender) and signed-out "I can't get in" requests.
ALTER TABLE public.feedback_submissions ADD COLUMN IF NOT EXISTS admin_reply text;
ALTER TABLE public.feedback_submissions ADD COLUMN IF NOT EXISTS replied_at timestamptz;

CREATE TABLE IF NOT EXISTS public.support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'locked_out',
  username text NOT NULL,
  contact text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read support requests" ON public.support_requests;
CREATE POLICY "Admins read support requests" ON public.support_requests
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.support_requests TO authenticated;
GRANT ALL ON public.support_requests TO service_role;

-- 9. Faster cleanup and follow lookups.
CREATE INDEX IF NOT EXISTS user_notifications_created_idx ON public.user_notifications (created_at);

-- 10. Offensive-word filter (mirrors src/lib/word-filter.ts). Chat blocks slurs;
--     public names (profiles, teams, leagues) also block explicit words.
CREATE OR REPLACE FUNCTION public.has_blocked_term(_text text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(t, '[^a-z]', '', 'g') ~ '(n+i+g+g+(e+r+|a+h?)|f+a+g+g+o+t+|w+e+t+b+a+c+k+)'
      OR t ~ '(^|[^a-z])(fag|fags|retard|retards|retarded|kike|kikes|spic|spics|chink|chinks|tranny|trannies|coon|coons|gook|gooks|beaner|beaners|dyke|dykes)([^a-z]|$)'
  FROM (SELECT translate(lower(coalesce(_text, '')), '013457@$!|', 'oieastasii') AS t) n
$$;

CREATE OR REPLACE FUNCTION public.has_blocked_name(_text text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT public.has_blocked_term(_text)
      OR translate(lower(coalesce(_text, '')), '013457@$!|', 'oieastasii') ~ '(^|[^a-z])(cunt|cunts|whore|whores|slut|sluts|rapist|rape|porn|pussy|cock|cocks)([^a-z]|$)'
$$;

CREATE OR REPLACE FUNCTION public.chat_message_filter()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' AND public.has_blocked_term(NEW.body) THEN
    RAISE EXCEPTION 'blocked_terms: That has a word we don''t allow. Try different wording.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS chat_messages_filter ON public.chat_messages;
CREATE TRIGGER chat_messages_filter BEFORE INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.chat_message_filter();
DROP TRIGGER IF EXISTS dm_messages_filter ON public.dm_messages;
CREATE TRIGGER dm_messages_filter BEFORE INSERT ON public.dm_messages
  FOR EACH ROW EXECUTE FUNCTION public.chat_message_filter();

CREATE OR REPLACE FUNCTION public.profile_name_filter()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Server code (ESPN team renames, sign-up) checks names itself; never break a sync.
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.username IS DISTINCT FROM OLD.username OR NEW.display_name IS DISTINCT FROM OLD.display_name)
     AND (public.has_blocked_name(NEW.username) OR public.has_blocked_name(NEW.display_name)) THEN
    RAISE EXCEPTION 'blocked_name: That name has a word we don''t allow. Pick another.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS profiles_name_filter ON public.profiles;
CREATE TRIGGER profiles_name_filter BEFORE INSERT OR UPDATE OF username, display_name ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profile_name_filter();

CREATE OR REPLACE FUNCTION public.plain_name_filter()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Server code (ESPN team renames, sign-up) checks names itself; never break a sync.
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.name IS DISTINCT FROM OLD.name) AND public.has_blocked_name(NEW.name) THEN
    RAISE EXCEPTION 'blocked_name: That name has a word we don''t allow. Pick another.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS teams_v2_name_filter ON public.teams_v2;
CREATE TRIGGER teams_v2_name_filter BEFORE INSERT OR UPDATE OF name ON public.teams_v2
  FOR EACH ROW EXECUTE FUNCTION public.plain_name_filter();
DROP TRIGGER IF EXISTS leagues_name_filter ON public.leagues;
CREATE TRIGGER leagues_name_filter BEFORE INSERT OR UPDATE OF name ON public.leagues
  FOR EACH ROW EXECUTE FUNCTION public.plain_name_filter();

-- 11. Live Activity / badge updates: new notification rows reach the phone over realtime
--     (RLS still limits each person to their own rows), so the app polls far less.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'user_notifications') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;
  END IF;
END $$;

-- 12. Nightly cleanup: old Activity rows, dedupe logs, game alert logs, ended game follows,
--     rate-limit hits and follow-game timers (4:17 AM Eastern = 9:17 UTC).
SELECT cron.unschedule('cleanup-nightly') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-nightly');
SELECT cron.schedule('cleanup-nightly', '17 9 * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/cleanup-nightly',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 110000
  );
$$);
