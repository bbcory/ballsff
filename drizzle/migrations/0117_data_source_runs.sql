CREATE TABLE public.data_source_runs (
  source text PRIMARY KEY,
  ran_at timestamptz NOT NULL DEFAULT now(),
  used_fallback boolean NOT NULL DEFAULT false,
  rows integer NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.data_source_runs TO authenticated;
GRANT ALL ON public.data_source_runs TO service_role;
ALTER TABLE public.data_source_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read source runs" ON public.data_source_runs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));