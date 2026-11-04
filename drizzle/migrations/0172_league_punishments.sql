-- Last-place punishment: one per league per season, with the loser's photo proof for the Hall of Shame.
CREATE TABLE IF NOT EXISTS public.league_punishments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 3 AND 500),
  set_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  loser_team_id uuid REFERENCES public.teams_v2(id) ON DELETE SET NULL,
  loser_name text,
  proof_path text,
  proof_caption text CHECK (proof_caption IS NULL OR char_length(proof_caption) <= 300),
  proof_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, season)
);

ALTER TABLE public.league_punishments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "League members read punishments" ON public.league_punishments;
CREATE POLICY "League members read punishments" ON public.league_punishments
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
REVOKE ALL ON public.league_punishments FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.league_punishments FROM authenticated;
GRANT SELECT ON public.league_punishments TO authenticated;
GRANT ALL ON public.league_punishments TO service_role;
