CREATE TABLE public.lab_cache (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  built_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.lab_cache TO service_role;
ALTER TABLE public.lab_cache ENABLE ROW LEVEL SECURITY;