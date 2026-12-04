-- What public coverage says about a prospect, gathered by the research pass and used to
-- write his read (his standing, strengths, concerns, context, and the pages it came from).
-- Service-role only.
CREATE TABLE IF NOT EXISTS public.prospect_research (
  prospect_id uuid PRIMARY KEY REFERENCES public.prospects(id) ON DELETE CASCADE,
  body jsonb NOT NULL,
  researched_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.prospect_research ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.prospect_research FROM anon, authenticated;
GRANT ALL ON public.prospect_research TO service_role;
