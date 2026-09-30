CREATE TABLE public.league_waiver_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  asset_sport text NOT NULL,
  player_key text NOT NULL,
  waiver_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, asset_sport, player_key)
);
GRANT SELECT ON public.league_waiver_assets TO authenticated;
GRANT ALL ON public.league_waiver_assets TO service_role;
ALTER TABLE public.league_waiver_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read waiver assets" ON public.league_waiver_assets
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
CREATE INDEX league_waiver_assets_due_idx ON public.league_waiver_assets (league_id, asset_sport, waiver_until);

CREATE TABLE public.league_waiver_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  asset_sport text NOT NULL,
  player_key text NOT NULL,
  drop_player_key text,
  bid numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  result_note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  CHECK (status IN ('pending','won','lost','failed','cancelled'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_waiver_claims TO authenticated;
GRANT ALL ON public.league_waiver_claims TO service_role;
ALTER TABLE public.league_waiver_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read their pending waiver claims" ON public.league_waiver_claims
  FOR SELECT TO authenticated USING (
    public.is_league_member(league_id, auth.uid())
    AND (status <> 'pending' OR created_by = auth.uid())
  );
CREATE UNIQUE INDEX league_waiver_claims_pending_uidx
  ON public.league_waiver_claims (league_id, team_id, asset_sport, player_key)
  WHERE status = 'pending';
CREATE INDEX league_waiver_claims_process_idx
  ON public.league_waiver_claims (league_id, asset_sport, status, created_at);

INSERT INTO public.league_waiver_assets (league_id, asset_sport, player_key, waiver_until, created_at)
SELECT league_id, 'nfl', player_id::text, waiver_until, created_at
FROM public.league_waiver_players
ON CONFLICT (league_id, asset_sport, player_key) DO NOTHING;

INSERT INTO public.league_waiver_claims (
  id, league_id, team_id, asset_sport, player_key, drop_player_key, bid,
  status, result_note, created_by, created_at, processed_at
)
SELECT id, league_id, team_id, 'nfl', player_id::text, drop_player_id::text, bid,
  status, result_note, COALESCE(created_by, '00000000-0000-0000-0000-000000000000'::uuid), created_at, processed_at
FROM public.waiver_claims
ON CONFLICT (id) DO NOTHING;

COMMENT ON TABLE public.league_waiver_players IS 'DEPRECATED: replaced by sport-aware league_waiver_assets.';
COMMENT ON TABLE public.waiver_claims IS 'DEPRECATED: replaced by sport-aware league_waiver_claims.';