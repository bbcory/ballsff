CREATE TABLE public.espn_rank_snapshots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  snapshot_date DATE NOT NULL UNIQUE,
  week INTEGER NOT NULL DEFAULT 1,
  ranks JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
GRANT SELECT ON public.espn_rank_snapshots TO anon;
GRANT SELECT ON public.espn_rank_snapshots TO authenticated;
GRANT ALL ON public.espn_rank_snapshots TO service_role;
ALTER TABLE public.espn_rank_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read espn rank snapshots" ON public.espn_rank_snapshots FOR SELECT TO anon, authenticated USING (true);