CREATE TABLE public.trade_block_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id text NOT NULL,
  status text NOT NULL DEFAULT 'shopping',
  note text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trade_block_status_chk CHECK (status IN ('shopping','listening','untouchable')),
  CONSTRAINT trade_block_entries_unique UNIQUE (league_id, player_id)
);
CREATE INDEX trade_block_entries_team_idx ON public.trade_block_entries(league_id, team_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trade_block_entries TO authenticated;
GRANT ALL ON public.trade_block_entries TO service_role;
ALTER TABLE public.trade_block_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read block" ON public.trade_block_entries FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "owners write block" ON public.trade_block_entries FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()));

CREATE TABLE public.trade_block_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  pick_id uuid NOT NULL REFERENCES public.dynasty_pick_assets(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'shopping',
  note text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trade_block_picks_status_chk CHECK (status IN ('shopping','listening','untouchable')),
  CONSTRAINT trade_block_picks_unique UNIQUE (league_id, pick_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trade_block_picks TO authenticated;
GRANT ALL ON public.trade_block_picks TO service_role;
ALTER TABLE public.trade_block_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read block picks" ON public.trade_block_picks FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "owners write block picks" ON public.trade_block_picks FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()));

CREATE TABLE public.trade_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id text NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trade_targets_unique UNIQUE (league_id, team_id, player_id)
);
CREATE INDEX trade_targets_player_idx ON public.trade_targets(league_id, player_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trade_targets TO authenticated;
GRANT ALL ON public.trade_targets TO service_role;
ALTER TABLE public.trade_targets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read targets" ON public.trade_targets FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "owners write targets" ON public.trade_targets FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()));

CREATE TABLE public.trade_wants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  positions text[] NOT NULL DEFAULT '{}',
  rounds integer[] NOT NULL DEFAULT '{}',
  note text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trade_wants_unique UNIQUE (league_id, team_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trade_wants TO authenticated;
GRANT ALL ON public.trade_wants TO service_role;
ALTER TABLE public.trade_wants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read wants" ON public.trade_wants FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "owners write wants" ON public.trade_wants FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()));

INSERT INTO public.trade_block_entries (league_id, team_id, player_id, status)
SELECT rs.league_id, rs.team_id, rs.player_id, 'shopping'
FROM public.roster_spots rs
WHERE rs.trade_block = true
ON CONFLICT (league_id, player_id) DO NOTHING;