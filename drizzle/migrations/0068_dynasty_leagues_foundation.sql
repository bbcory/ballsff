-- League format
ALTER TABLE public.leagues ADD COLUMN IF NOT EXISTS league_format TEXT NOT NULL DEFAULT 'redraft';
ALTER TABLE public.league_settings ADD COLUMN IF NOT EXISTS dynasty_json JSONB;
ALTER TABLE public.drafts ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'startup';
ALTER TABLE public.drafts ADD COLUMN IF NOT EXISTS season INTEGER;

-- Pick assets
CREATE TABLE IF NOT EXISTS public.dynasty_pick_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season INTEGER NOT NULL,
  round INTEGER NOT NULL,
  original_team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  current_team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  slot INTEGER,
  overall_pick INTEGER,
  used_player_id UUID,
  voided BOOLEAN NOT NULL DEFAULT false,
  lineage JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (league_id, season, round, original_team_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dynasty_pick_assets TO authenticated;
GRANT ALL ON public.dynasty_pick_assets TO service_role;
ALTER TABLE public.dynasty_pick_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read picks" ON public.dynasty_pick_assets FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "commish writes picks" ON public.dynasty_pick_assets FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

-- Offseason stage per season
CREATE TABLE IF NOT EXISTS public.dynasty_seasons (
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season INTEGER NOT NULL,
  stage TEXT NOT NULL DEFAULT 'in_season',
  lottery_json JSONB,
  order_json JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, season)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dynasty_seasons TO authenticated;
GRANT ALL ON public.dynasty_seasons TO service_role;
ALTER TABLE public.dynasty_seasons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read seasons" ON public.dynasty_seasons FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "commish writes seasons" ON public.dynasty_seasons FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

-- Taxi squad
CREATE TABLE IF NOT EXISTS public.taxi_spots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id UUID NOT NULL,
  rookie_season INTEGER,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (league_id, player_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.taxi_spots TO authenticated;
GRANT ALL ON public.taxi_spots TO service_role;
ALTER TABLE public.taxi_spots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read taxi" ON public.taxi_spots FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "commish writes taxi" ON public.taxi_spots FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

-- Contracts
CREATE TABLE IF NOT EXISTS public.player_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id UUID NOT NULL,
  years_remaining INTEGER NOT NULL DEFAULT 1,
  salary NUMERIC NOT NULL DEFAULT 0,
  signed_season INTEGER,
  dead_cap NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (league_id, player_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.player_contracts TO authenticated;
GRANT ALL ON public.player_contracts TO service_role;
ALTER TABLE public.player_contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read contracts" ON public.player_contracts FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "commish writes contracts" ON public.player_contracts FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

-- Rookie class (site-wide, read by everyone signed in)
CREATE TABLE IF NOT EXISTS public.rookie_class (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season INTEGER NOT NULL,
  player_id UUID NOT NULL,
  name TEXT NOT NULL,
  position TEXT,
  nfl_team TEXT,
  class_rank INTEGER,
  tier TEXT,
  source TEXT NOT NULL DEFAULT 'auto',
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (season, player_id)
);
GRANT SELECT ON public.rookie_class TO authenticated;
GRANT ALL ON public.rookie_class TO service_role;
ALTER TABLE public.rookie_class ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read rookies" ON public.rookie_class FOR SELECT TO authenticated USING (true);

-- Dynasty values
CREATE TABLE IF NOT EXISTS public.dynasty_values (
  player_id UUID PRIMARY KEY,
  value NUMERIC NOT NULL DEFAULT 0,
  sf_value NUMERIC NOT NULL DEFAULT 0,
  age NUMERIC,
  position TEXT,
  name TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.dynasty_values TO authenticated;
GRANT ALL ON public.dynasty_values TO service_role;
ALTER TABLE public.dynasty_values ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read values" ON public.dynasty_values FOR SELECT TO authenticated USING (true);

-- Trades can now carry picks
ALTER TABLE public.league_trade_items ALTER COLUMN player_id DROP NOT NULL;
ALTER TABLE public.league_trade_items ADD COLUMN IF NOT EXISTS pick_id UUID REFERENCES public.dynasty_pick_assets(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS dynasty_pick_assets_team_idx ON public.dynasty_pick_assets (league_id, current_team_id, season, round);
CREATE INDEX IF NOT EXISTS rookie_class_season_idx ON public.rookie_class (season, class_rank);
