CREATE TABLE public.postseason_cache (
  sport text NOT NULL,
  season integer NOT NULL,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, season)
);

GRANT SELECT ON public.postseason_cache TO anon;
GRANT SELECT ON public.postseason_cache TO authenticated;
GRANT ALL ON public.postseason_cache TO service_role;

ALTER TABLE public.postseason_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cached brackets are public"
  ON public.postseason_cache FOR SELECT
  USING (true);