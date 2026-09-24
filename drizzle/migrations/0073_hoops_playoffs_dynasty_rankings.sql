ALTER TABLE public.hoops_leagues
  ADD COLUMN IF NOT EXISTS draft_kind text NOT NULL DEFAULT 'startup',
  ADD COLUMN IF NOT EXISTS season integer NOT NULL DEFAULT 2026,
  ADD COLUMN IF NOT EXISTS rookie_pick_ids uuid[] NOT NULL DEFAULT '{}';

ALTER TABLE public.hoops_trades
  ADD COLUMN IF NOT EXISTS send_picks uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS receive_picks uuid[] NOT NULL DEFAULT '{}';

CREATE TABLE public.hoops_draft_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  round integer NOT NULL,
  original_team uuid NOT NULL,
  owner_team uuid NOT NULL,
  used boolean NOT NULL DEFAULT false,
  used_player_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, season, round, original_team)
);
GRANT SELECT ON public.hoops_draft_picks TO authenticated;
GRANT ALL ON public.hoops_draft_picks TO service_role;
ALTER TABLE public.hoops_draft_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read hoops picks" ON public.hoops_draft_picks FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE public.nba_rank_board (
  player_id text PRIMARY KEY,
  rank integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nba_rank_board TO anon, authenticated;
GRANT ALL ON public.nba_rank_board TO service_role;
ALTER TABLE public.nba_rank_board ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads nba rank board" ON public.nba_rank_board FOR SELECT USING (true);