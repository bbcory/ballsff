ALTER TABLE public.league_trades ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'app';
ALTER TABLE public.league_trades ADD COLUMN IF NOT EXISTS external_key text;
ALTER TABLE public.league_trades ADD COLUMN IF NOT EXISTS effective_week integer;
CREATE UNIQUE INDEX IF NOT EXISTS league_trades_external_key_idx ON public.league_trades(league_id, external_key) WHERE external_key IS NOT NULL;

CREATE TABLE public.trade_retros (
  trade_id uuid PRIMARY KEY REFERENCES public.league_trades(id) ON DELETE CASCADE,
  league_id uuid NOT NULL,
  week integer NOT NULL,
  narrative text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trade_retros TO authenticated;
GRANT ALL ON public.trade_retros TO service_role;
ALTER TABLE public.trade_retros ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read trade retros" ON public.trade_retros FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE public.league_draft_results (
  league_id uuid NOT NULL,
  season integer NOT NULL,
  overall_pick integer NOT NULL,
  round integer NOT NULL,
  pick_in_round integer NOT NULL,
  team_id uuid NOT NULL,
  player_id uuid,
  player_name text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'espn',
  PRIMARY KEY (league_id, season, overall_pick)
);
GRANT SELECT ON public.league_draft_results TO authenticated;
GRANT ALL ON public.league_draft_results TO service_role;
ALTER TABLE public.league_draft_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read draft results" ON public.league_draft_results FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));