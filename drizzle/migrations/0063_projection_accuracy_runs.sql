CREATE TABLE public.projection_accuracy_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season integer NOT NULL,
  week integer NOT NULL,
  source text NOT NULL,
  sample_size integer NOT NULL DEFAULT 0,
  mae numeric NOT NULL DEFAULT 0,
  rmse numeric NOT NULL DEFAULT 0,
  hit_rate_3 numeric NOT NULL DEFAULT 0,
  avg_bias numeric NOT NULL DEFAULT 0,
  computed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, week, source)
);

GRANT ALL ON public.projection_accuracy_runs TO service_role;

ALTER TABLE public.projection_accuracy_runs ENABLE ROW LEVEL SECURITY;

-- Reads go through server functions with the service role, which enforce the
-- site-admin check or the published flag. No direct client access.
CREATE POLICY "service role manages accuracy runs"
ON public.projection_accuracy_runs
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);