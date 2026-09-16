CREATE TABLE public.game_predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sport text NOT NULL,
  external_game_id text NOT NULL,
  game_date date NOT NULL,
  kind text NOT NULL,
  prop_key text NOT NULL DEFAULT '',
  selection text NOT NULL,
  line numeric,
  label text NOT NULL DEFAULT '',
  result text NOT NULL DEFAULT 'pending',
  graded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sport, external_game_id, kind, prop_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_predictions TO authenticated;
GRANT SELECT ON public.game_predictions TO anon;
GRANT ALL ON public.game_predictions TO service_role;

ALTER TABLE public.game_predictions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Predictions are publicly readable"
  ON public.game_predictions FOR SELECT USING (true);

CREATE POLICY "Users insert their own predictions"
  ON public.game_predictions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update their own predictions"
  ON public.game_predictions FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete their own predictions"
  ON public.game_predictions FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX idx_game_predictions_game ON public.game_predictions (sport, external_game_id);
CREATE INDEX idx_game_predictions_user ON public.game_predictions (user_id, sport);
CREATE INDEX idx_game_predictions_pending ON public.game_predictions (result, game_date);