CREATE TABLE public.player_ranking_snapshots (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  label text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT '',
  player_count integer NOT NULL DEFAULT 0,
  players jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.player_ranking_snapshots TO anon;
GRANT SELECT ON public.player_ranking_snapshots TO authenticated;
GRANT ALL ON public.player_ranking_snapshots TO service_role;

ALTER TABLE public.player_ranking_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view ranking snapshots"
ON public.player_ranking_snapshots FOR SELECT
USING (true);