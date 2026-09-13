-- Players on waivers per league (recently dropped). Absent row = free agent.
CREATE TABLE public.league_waiver_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  waiver_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, player_id)
);

GRANT SELECT ON public.league_waiver_players TO authenticated;
GRANT ALL ON public.league_waiver_players TO service_role;
ALTER TABLE public.league_waiver_players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read waiver players" ON public.league_waiver_players
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE INDEX league_waiver_players_league_idx ON public.league_waiver_players (league_id, waiver_until);

-- Pending waiver claims.
CREATE TABLE public.waiver_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  drop_player_id uuid REFERENCES public.nfl_players(id) ON DELETE SET NULL,
  bid numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  result_note text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.waiver_claims TO authenticated;
GRANT ALL ON public.waiver_claims TO service_role;
ALTER TABLE public.waiver_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read claims" ON public.waiver_claims
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE INDEX waiver_claims_pending_idx ON public.waiver_claims (league_id, status, created_at);

-- Cached per-player news headlines.
CREATE TABLE public.player_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id)
);

GRANT SELECT ON public.player_news TO authenticated;
GRANT ALL ON public.player_news TO service_role;
ALTER TABLE public.player_news ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read player news" ON public.player_news
  FOR SELECT TO authenticated USING (true);

-- Last time each league processed waivers, so the scheduler is idempotent.
ALTER TABLE public.league_settings ADD COLUMN IF NOT EXISTS waivers_processed_at timestamptz;