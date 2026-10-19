CREATE TABLE public.lab_usage_extra (
  season int PRIMARY KEY,
  players jsonb NOT NULL DEFAULT '{}'::jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.lab_usage_extra TO authenticated;
GRANT ALL ON public.lab_usage_extra TO service_role;
ALTER TABLE public.lab_usage_extra ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read lab usage" ON public.lab_usage_extra FOR SELECT TO authenticated USING (true);