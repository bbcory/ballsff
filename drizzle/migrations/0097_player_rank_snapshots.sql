CREATE TABLE public.player_rank_snapshots (
  season integer NOT NULL,
  week integer NOT NULL,
  player_id text NOT NULL,
  position text NOT NULL DEFAULT '',
  source_rank integer,
  engine_rank integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, week, player_id)
);
GRANT SELECT ON public.player_rank_snapshots TO authenticated;
GRANT ALL ON public.player_rank_snapshots TO service_role;
ALTER TABLE public.player_rank_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read rank snapshots" ON public.player_rank_snapshots
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));