ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS banner_path text,
  ADD COLUMN IF NOT EXISTS profile_accent text NOT NULL DEFAULT 'blue',
  ADD COLUMN IF NOT EXISTS display_density text NOT NULL DEFAULT 'compact',
  ADD COLUMN IF NOT EXISTS favorite_teams jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS preferred_sports text[] NOT NULL DEFAULT ARRAY['nfl','ncaaf','nba','ncaam','ncaaw','mlb','nhl','ufc']::text[],
  ADD COLUMN IF NOT EXISTS featured_players jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS social_visibility text NOT NULL DEFAULT 'friends',
  ADD COLUMN IF NOT EXISTS leagues_visibility text NOT NULL DEFAULT 'friends',
  ADD COLUMN IF NOT EXISTS activity_visibility text NOT NULL DEFAULT 'friends';

CREATE TABLE public.user_follows (
  follower_id uuid NOT NULL,
  followed_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followed_id),
  CONSTRAINT user_follows_not_self CHECK (follower_id <> followed_id)
);
GRANT SELECT, INSERT, DELETE ON public.user_follows TO authenticated;
GRANT ALL ON public.user_follows TO service_role;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view follows" ON public.user_follows FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members follow as self" ON public.user_follows FOR INSERT TO authenticated WITH CHECK (auth.uid() = follower_id);
CREATE POLICY "Members unfollow as self" ON public.user_follows FOR DELETE TO authenticated USING (auth.uid() = follower_id);
CREATE INDEX user_follows_followed_idx ON public.user_follows(followed_id, created_at DESC);
CREATE INDEX user_follows_follower_idx ON public.user_follows(follower_id, created_at DESC);

INSERT INTO public.user_follows (follower_id, followed_id, created_at)
SELECT requested_by,
       CASE WHEN requested_by = user_low THEN user_high ELSE user_low END,
       created_at
FROM public.friendships
ON CONFLICT DO NOTHING;

INSERT INTO public.user_follows (follower_id, followed_id, created_at)
SELECT CASE WHEN requested_by = user_low THEN user_high ELSE user_low END,
       requested_by,
       COALESCE(responded_at, created_at)
FROM public.friendships
WHERE status = 'accepted'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.are_friends(_a uuid, _b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_follows a
    JOIN public.user_follows b
      ON b.follower_id = a.followed_id AND b.followed_id = a.follower_id
    WHERE a.follower_id = _a AND a.followed_id = _b
  )
$$;
REVOKE ALL ON FUNCTION public.are_friends(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.are_friends(uuid, uuid) TO authenticated, service_role;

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
      SELECT 1 FROM public.profiles
      WHERE user_id = _other AND allow_messages_from = 'anyone'
    )
$$;
REVOKE ALL ON FUNCTION public.can_message(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_message(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Read profile banners" ON storage.objects;
CREATE POLICY "Read profile banners" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'profile-banners');
DROP POLICY IF EXISTS "Upload own profile banners" ON storage.objects;
CREATE POLICY "Upload own profile banners" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'profile-banners' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Update own profile banners" ON storage.objects;
CREATE POLICY "Update own profile banners" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'profile-banners' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'profile-banners' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Delete own profile banners" ON storage.objects;
CREATE POLICY "Delete own profile banners" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'profile-banners' AND (storage.foldername(name))[1] = auth.uid()::text);