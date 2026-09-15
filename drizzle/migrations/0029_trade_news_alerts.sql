CREATE TABLE IF NOT EXISTS public.trade_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  trade_id uuid,
  headline text NOT NULL,
  summary text NOT NULL,
  verdict text NOT NULL,
  favors text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS trade_news_league_created_idx ON public.trade_news (league_id, created_at DESC);

GRANT SELECT ON public.trade_news TO authenticated;
GRANT ALL ON public.trade_news TO service_role;

ALTER TABLE public.trade_news ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "League members read trade news" ON public.trade_news;
CREATE POLICY "League members read trade news"
ON public.trade_news FOR SELECT TO authenticated
USING (public.is_league_member(league_id, auth.uid()));