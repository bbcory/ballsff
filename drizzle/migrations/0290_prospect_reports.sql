-- Written reads on prospects (Rookie Research Center). One current report per prospect,
-- written from our own facts and checked before it is saved. Service-role only.
CREATE TABLE IF NOT EXISTS public.prospect_reports (
  prospect_id uuid PRIMARY KEY REFERENCES public.prospects(id) ON DELETE CASCADE,
  body jsonb NOT NULL,
  facts_hash text NOT NULL,
  model text NOT NULL DEFAULT '',
  written_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.prospect_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.prospect_reports FROM anon, authenticated;
GRANT ALL ON public.prospect_reports TO service_role;
