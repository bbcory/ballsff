CREATE TABLE public.league_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  from_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  to_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  note text NOT NULL DEFAULT '',
  proposed_by uuid,
  resolved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_trades TO authenticated;
GRANT ALL ON public.league_trades TO service_role;
ALTER TABLE public.league_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read league trades" ON public.league_trades
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE public.league_trade_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id uuid NOT NULL REFERENCES public.league_trades(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  from_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  to_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_trade_items TO authenticated;
GRANT ALL ON public.league_trade_items TO service_role;
ALTER TABLE public.league_trade_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read league trade items" ON public.league_trade_items
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE public.league_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  kind text NOT NULL,
  team_id uuid REFERENCES public.teams_v2(id) ON DELETE SET NULL,
  other_team_id uuid REFERENCES public.teams_v2(id) ON DELETE SET NULL,
  summary text NOT NULL DEFAULT '',
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_transactions TO authenticated;
GRANT ALL ON public.league_transactions TO service_role;
ALTER TABLE public.league_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read league transactions" ON public.league_transactions
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE INDEX league_trades_league_idx ON public.league_trades(league_id, status);
CREATE INDEX league_trade_items_trade_idx ON public.league_trade_items(trade_id);
CREATE INDEX league_transactions_league_idx ON public.league_transactions(league_id, created_at DESC);