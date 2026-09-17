-- 1. Lock down publicly readable user data ---------------------------------
DROP POLICY IF EXISTS "daily_pick_entries public read" ON public.daily_pick_entries;
CREATE POLICY "daily_pick_entries member read" ON public.daily_pick_entries
  FOR SELECT TO authenticated USING (true);
REVOKE SELECT ON public.daily_pick_entries FROM anon;

DROP POLICY IF EXISTS "daily_pick_selections public read" ON public.daily_pick_selections;
CREATE POLICY "daily_pick_selections member read" ON public.daily_pick_selections
  FOR SELECT TO authenticated USING (true);
REVOKE SELECT ON public.daily_pick_selections FROM anon;

DROP POLICY IF EXISTS "Predictions are publicly readable" ON public.game_predictions;
CREATE POLICY "Predictions readable by members" ON public.game_predictions
  FOR SELECT TO authenticated USING (true);
REVOKE SELECT ON public.game_predictions FROM anon;

-- 2. Mock draft rooms: secret tokens must never leave the server ------------
DROP POLICY IF EXISTS "Anyone can view mock rooms" ON public.mock_rooms;
DROP POLICY IF EXISTS "Anyone can view mock room seats" ON public.mock_room_seats;
DROP POLICY IF EXISTS "Anyone can view mock room picks" ON public.mock_room_picks;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.mock_rooms FROM anon, authenticated;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.mock_room_seats FROM anon, authenticated;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.mock_room_picks FROM anon, authenticated;
GRANT ALL ON public.mock_rooms TO service_role;
GRANT ALL ON public.mock_room_seats TO service_role;
GRANT ALL ON public.mock_room_picks TO service_role;

-- 3. Global chat room: league members only ----------------------------------
DROP POLICY IF EXISTS "Members read chat" ON public.chat_messages;
CREATE POLICY "Members read chat" ON public.chat_messages
  FOR SELECT TO authenticated
  USING (league_id IS NOT NULL AND public.is_league_member(league_id, auth.uid()));

-- 4. Helper function execution ----------------------------------------------
REVOKE EXECUTE ON FUNCTION public.apply_ppr_ranks(jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_dm_participant(uuid, uuid) FROM anon;

-- 5. Profile columns for store readiness ------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS username_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hide_profile_details boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hide_public_picks boolean NOT NULL DEFAULT false;

-- Existing names that break the new 4-12 rule must be changed on next open.
UPDATE public.profiles
   SET username_locked = true
 WHERE username IS NULL
    OR char_length(btrim(username)) < 4
    OR char_length(btrim(username)) > 12
    OR btrim(username) !~ '^[A-Za-z0-9]+( [A-Za-z0-9]+)*$';

-- 6. Blocking and reporting (app store safety requirement) ------------------
CREATE TABLE IF NOT EXISTS public.blocked_users (
  user_id uuid NOT NULL,
  blocked_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, blocked_user_id)
);
GRANT SELECT, INSERT, DELETE ON public.blocked_users TO authenticated;
GRANT ALL ON public.blocked_users TO service_role;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own blocks" ON public.blocked_users;
CREATE POLICY "own blocks" ON public.blocked_users
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  league_id uuid,
  message_id uuid,
  message_kind text NOT NULL DEFAULT 'chat',
  reported_user_id uuid,
  body_snapshot text,
  reason text NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid,
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS content_reports_status_idx ON public.content_reports (status, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.content_reports TO authenticated;
GRANT ALL ON public.content_reports TO service_role;
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "report own insert" ON public.content_reports;
CREATE POLICY "report own insert" ON public.content_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);
DROP POLICY IF EXISTS "reporter or commish read" ON public.content_reports;
CREATE POLICY "reporter or commish read" ON public.content_reports
  FOR SELECT TO authenticated
  USING (
    auth.uid() = reporter_id
    OR public.has_role(auth.uid(), 'admin')
    OR (league_id IS NOT NULL AND public.is_league_commish(league_id, auth.uid()))
  );
DROP POLICY IF EXISTS "commish resolve" ON public.content_reports;
CREATE POLICY "commish resolve" ON public.content_reports
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (league_id IS NOT NULL AND public.is_league_commish(league_id, auth.uid()))
  );