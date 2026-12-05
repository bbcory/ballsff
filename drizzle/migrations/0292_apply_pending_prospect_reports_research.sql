CREATE TABLE IF NOT EXISTS public.prospect_reports (
  prospect_id uuid PRIMARY KEY REFERENCES public.prospects(id) ON DELETE CASCADE,
  body jsonb NOT NULL,
  facts_hash text NOT NULL,
  model text NOT NULL DEFAULT '',
  written_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.prospect_reports TO service_role;
REVOKE ALL ON public.prospect_reports FROM anon, authenticated;
ALTER TABLE public.prospect_reports ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.prospect_research (
  prospect_id uuid PRIMARY KEY REFERENCES public.prospects(id) ON DELETE CASCADE,
  body jsonb NOT NULL,
  researched_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.prospect_research TO service_role;
REVOKE ALL ON public.prospect_research FROM anon, authenticated;
ALTER TABLE public.prospect_research ENABLE ROW LEVEL SECURITY;