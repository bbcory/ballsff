CREATE TABLE public.weekly_recaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season integer NOT NULL,
  week integer NOT NULL,
  headline text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  matchup_home text NOT NULL DEFAULT '',
  matchup_away text NOT NULL DEFAULT '',
  matchup_note text NOT NULL DEFAULT '',
  awards jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, week)
);
GRANT SELECT ON public.weekly_recaps TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_recaps TO authenticated;
GRANT ALL ON public.weekly_recaps TO service_role;
ALTER TABLE public.weekly_recaps ENABLE ROW LEVEL SECURITY;