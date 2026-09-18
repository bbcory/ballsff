-- Friendships (request + accept), stored once per pair
CREATE TABLE public.friendships (
  user_low uuid NOT NULL,
  user_high uuid NOT NULL,
  requested_by uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  PRIMARY KEY (user_low, user_high),
  CONSTRAINT friendships_status_check CHECK (status IN ('pending','accepted')),
  CONSTRAINT friendships_order_check CHECK (user_low < user_high)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.friendships TO authenticated;
GRANT ALL ON public.friendships TO service_role;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "See own friendships" ON public.friendships
  FOR SELECT TO authenticated
  USING (auth.uid() = user_low OR auth.uid() = user_high);

CREATE POLICY "Request friendship" ON public.friendships
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = requested_by AND (auth.uid() = user_low OR auth.uid() = user_high) AND status = 'pending');

CREATE POLICY "Respond to friendship" ON public.friendships
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_low OR auth.uid() = user_high)
  WITH CHECK (auth.uid() = user_low OR auth.uid() = user_high);

CREATE POLICY "Remove friendship" ON public.friendships
  FOR DELETE TO authenticated
  USING (auth.uid() = user_low OR auth.uid() = user_high);

CREATE INDEX friendships_high_idx ON public.friendships (user_high);
CREATE INDEX friendships_status_idx ON public.friendships (status);

CREATE OR REPLACE FUNCTION public.are_friends(_a uuid, _b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE f.status = 'accepted'
      AND f.user_low = LEAST(_a, _b)
      AND f.user_high = GREATEST(_a, _b)
  );
$$;
REVOKE EXECUTE ON FUNCTION public.are_friends(uuid, uuid) FROM anon;

-- Who may start a conversation with whom
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS allow_messages_from text NOT NULL DEFAULT 'friends';
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_allow_messages_from_check CHECK (allow_messages_from IN ('friends','anyone'));

CREATE OR REPLACE FUNCTION public.can_message(_me uuid, _other uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _me = _other
    OR public.are_friends(_me, _other)
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = _other AND p.allow_messages_from = 'anyone'
    );
$$;
REVOKE EXECUTE ON FUNCTION public.can_message(uuid, uuid) FROM anon;

-- Group chats reuse the direct-message tables
ALTER TABLE public.dm_threads ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'dm';
ALTER TABLE public.dm_threads ADD CONSTRAINT dm_threads_kind_check CHECK (kind IN ('dm','group'));
ALTER TABLE public.dm_threads ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE public.dm_threads ADD COLUMN IF NOT EXISTS created_by uuid;
ALTER TABLE public.dm_threads ALTER COLUMN user_low DROP NOT NULL;
ALTER TABLE public.dm_threads ALTER COLUMN user_high DROP NOT NULL;

CREATE TABLE public.dm_participants (
  thread_id uuid NOT NULL REFERENCES public.dm_threads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  added_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.dm_participants TO authenticated;
GRANT ALL ON public.dm_participants TO service_role;
ALTER TABLE public.dm_participants ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_dm_participant(_thread_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.dm_threads t
    WHERE t.id = _thread_id AND (t.user_low = _user_id OR t.user_high = _user_id)
  ) OR EXISTS (
    SELECT 1 FROM public.dm_participants p
    WHERE p.thread_id = _thread_id AND p.user_id = _user_id
  );
$$;

CREATE POLICY "Read own thread members" ON public.dm_participants
  FOR SELECT TO authenticated
  USING (public.is_dm_participant(thread_id, auth.uid()));

CREATE POLICY "Add thread members" ON public.dm_participants
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = added_by
    AND (
      public.is_dm_participant(thread_id, auth.uid())
      OR EXISTS (SELECT 1 FROM public.dm_threads t WHERE t.id = thread_id AND t.created_by = auth.uid())
    )
  );

CREATE POLICY "Leave or remove thread members" ON public.dm_participants
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.dm_threads t WHERE t.id = thread_id AND t.created_by = auth.uid())
  );

DROP POLICY IF EXISTS "Own threads" ON public.dm_threads;
CREATE POLICY "Own threads" ON public.dm_threads
  FOR SELECT TO authenticated
  USING (auth.uid() = user_low OR auth.uid() = user_high OR public.is_dm_participant(id, auth.uid()));

DROP POLICY IF EXISTS "Start own thread" ON public.dm_threads;
CREATE POLICY "Start own thread" ON public.dm_threads
  FOR INSERT TO authenticated
  WITH CHECK (
    (kind = 'dm'
      AND (auth.uid() = user_low OR auth.uid() = user_high)
      AND public.can_message(auth.uid(), CASE WHEN auth.uid() = user_low THEN user_high ELSE user_low END))
    OR (kind = 'group' AND created_by = auth.uid())
  );

DROP POLICY IF EXISTS "Touch own thread" ON public.dm_threads;
CREATE POLICY "Touch own thread" ON public.dm_threads
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_low OR auth.uid() = user_high OR public.is_dm_participant(id, auth.uid()));

CREATE INDEX dm_participants_user_idx ON public.dm_participants (user_id);