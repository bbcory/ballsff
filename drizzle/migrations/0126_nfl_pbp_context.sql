CREATE TABLE public.nfl_pbp_context (
  season integer NOT NULL,
  through_week integer NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, through_week)
);
GRANT SELECT ON public.nfl_pbp_context TO authenticated;
GRANT ALL ON public.nfl_pbp_context TO service_role;
ALTER TABLE public.nfl_pbp_context ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read play-by-play context" ON public.nfl_pbp_context FOR SELECT TO authenticated USING (true);