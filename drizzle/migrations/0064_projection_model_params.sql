CREATE TABLE public.projection_model_params (
  season integer NOT NULL,
  week integer NOT NULL,
  position text NOT NULL,
  prior_strength numeric NOT NULL DEFAULT 3.5,
  matchup_weight numeric NOT NULL DEFAULT 0.4,
  total_weight numeric NOT NULL DEFAULT 1,
  bias numeric NOT NULL DEFAULT 0,
  stretch numeric NOT NULL DEFAULT 1,
  window_weeks integer NOT NULL DEFAULT 0,
  sample_size integer NOT NULL DEFAULT 0,
  baseline_mae numeric,
  fitted_mae numeric,
  accepted boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, week, position)
);

GRANT ALL ON public.projection_model_params TO service_role;

ALTER TABLE public.projection_model_params ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service role manages projection params"
ON public.projection_model_params
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);