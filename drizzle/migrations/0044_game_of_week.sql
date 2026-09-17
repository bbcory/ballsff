CREATE TABLE public.game_of_week (
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  week integer NOT NULL,
  home_team_id uuid NOT NULL,
  set_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, week)
);

GRANT SELECT ON public.game_of_week TO authenticated;
GRANT ALL ON public.game_of_week TO service_role;

ALTER TABLE public.game_of_week ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read game of the week"
ON public.game_of_week
FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.league_members m
  WHERE m.league_id = game_of_week.league_id AND m.user_id = auth.uid()
));