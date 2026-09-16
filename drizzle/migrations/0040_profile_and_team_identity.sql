ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_path text,
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS favorite_nfl_team text,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS username_changed_at timestamptz;

ALTER TABLE public.teams_v2
  ADD COLUMN IF NOT EXISTS slogan text;

DROP POLICY IF EXISTS "Owners update own team" ON public.teams_v2;
CREATE POLICY "Owners update own team"
ON public.teams_v2
FOR UPDATE
TO authenticated
USING (owner_user_id = auth.uid() OR public.is_league_commish(league_id, auth.uid()))
WITH CHECK (owner_user_id = auth.uid() OR public.is_league_commish(league_id, auth.uid()));
