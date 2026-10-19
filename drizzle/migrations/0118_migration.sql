CREATE TABLE public.injury_stints (
  sport text NOT NULL,
  athlete_id text NOT NULL,
  started_on date NOT NULL,
  name text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  injury_key text,
  region text,
  reason text NOT NULL DEFAULT '',
  worst_level text NOT NULL DEFAULT '',
  last_seen timestamptz NOT NULL DEFAULT now(),
  returned_on date,
  source text NOT NULL DEFAULT 'status',
  PRIMARY KEY (sport, athlete_id, started_on)
);
CREATE INDEX injury_stints_key_idx ON public.injury_stints (sport, injury_key);
CREATE INDEX injury_stints_region_idx ON public.injury_stints (sport, region);
GRANT SELECT ON public.injury_stints TO anon, authenticated;
GRANT ALL ON public.injury_stints TO service_role;
ALTER TABLE public.injury_stints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Injury history is public" ON public.injury_stints FOR SELECT TO anon, authenticated USING (true);