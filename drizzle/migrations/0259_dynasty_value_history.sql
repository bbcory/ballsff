-- Daily copy of dynasty values, so the weekly dynasty report can show who rose and fell.
-- Written by refreshDynastyValues (server, service role) once per day; read only by the server.
CREATE TABLE IF NOT EXISTS public.dynasty_value_history (
  day date NOT NULL,
  player_id uuid NOT NULL,
  value numeric NOT NULL DEFAULT 0,
  sf_value numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (day, player_id)
);
CREATE INDEX IF NOT EXISTS dynasty_value_history_player_idx ON public.dynasty_value_history (player_id, day DESC);
ALTER TABLE public.dynasty_value_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "dynasty value history service only" ON public.dynasty_value_history;
CREATE POLICY "dynasty value history service only" ON public.dynasty_value_history FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT ALL ON public.dynasty_value_history TO service_role;
