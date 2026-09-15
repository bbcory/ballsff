CREATE TABLE public.auto_recaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  headline text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  generated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, season, week)
);

CREATE INDEX auto_recaps_league_idx ON public.auto_recaps (league_id, season DESC, week DESC);

GRANT SELECT ON public.auto_recaps TO authenticated;
GRANT ALL ON public.auto_recaps TO service_role;

ALTER TABLE public.auto_recaps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "League members read auto recaps"
ON public.auto_recaps
FOR SELECT
TO authenticated
USING (public.is_league_member(league_id, auth.uid()));