-- ============ PLATFORM ============
CREATE TABLE public.leagues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  season_year integer NOT NULL DEFAULT 2026,
  status text NOT NULL DEFAULT 'setup',
  timezone text NOT NULL DEFAULT 'America/New_York',
  invite_code text NOT NULL UNIQUE,
  created_by uuid,
  is_test_league boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leagues TO authenticated;
GRANT ALL ON public.leagues TO service_role;

CREATE TABLE public.league_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_members TO authenticated;
GRANT ALL ON public.league_members TO service_role;

CREATE TABLE public.user_preferences (
  user_id uuid PRIMARY KEY,
  last_active_league_id uuid REFERENCES public.leagues(id) ON DELETE SET NULL,
  theme text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_preferences TO authenticated;
GRANT ALL ON public.user_preferences TO service_role;

-- security definer helpers (avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.is_league_member(_league_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.league_members m
    WHERE m.league_id = _league_id AND m.user_id = _user_id AND m.status = 'active')
$$;

CREATE OR REPLACE FUNCTION public.league_role(_league_id uuid, _user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.role FROM public.league_members m
    WHERE m.league_id = _league_id AND m.user_id = _user_id AND m.status = 'active' LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_league_commish(_league_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.league_role(_league_id, _user_id) IN ('commissioner','co_commissioner')
$$;

ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read leagues" ON public.leagues FOR SELECT TO authenticated
  USING (public.is_league_member(id, auth.uid()));
CREATE POLICY "users create leagues" ON public.leagues FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());
CREATE POLICY "commish updates league" ON public.leagues FOR UPDATE TO authenticated
  USING (public.is_league_commish(id, auth.uid()));

ALTER TABLE public.league_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read roster of members" ON public.league_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_league_member(league_id, auth.uid()));
CREATE POLICY "self or commish insert member" ON public.league_members FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_league_commish(league_id, auth.uid()));
CREATE POLICY "commish updates member" ON public.league_members FOR UPDATE TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()));
CREATE POLICY "commish deletes member" ON public.league_members FOR DELETE TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()));

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own prefs" ON public.user_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ============ NFL FEED CACHE (public read) ============
CREATE TABLE public.nfl_state (
  sport text PRIMARY KEY DEFAULT 'nfl',
  season integer NOT NULL,
  week integer NOT NULL,
  season_type text NOT NULL DEFAULT 'regular',
  raw_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  pulled_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nfl_state TO authenticated, anon;
GRANT ALL ON public.nfl_state TO service_role;
ALTER TABLE public.nfl_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read nfl state" ON public.nfl_state FOR SELECT TO authenticated, anon USING (true);

CREATE TABLE public.nfl_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_source text NOT NULL DEFAULT 'sleeper',
  external_id text NOT NULL,
  full_name text NOT NULL,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  search_name text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  nfl_team text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  injury_status text NOT NULL DEFAULT '',
  headshot_url text,
  number integer,
  years_exp integer,
  age integer,
  search_rank integer,
  is_active boolean NOT NULL DEFAULT true,
  is_fantasy boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (external_source, external_id)
);
CREATE INDEX nfl_players_search_idx ON public.nfl_players (search_name);
CREATE INDEX nfl_players_pos_idx ON public.nfl_players (position, search_rank);
GRANT SELECT ON public.nfl_players TO authenticated;
GRANT ALL ON public.nfl_players TO service_role;
ALTER TABLE public.nfl_players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read players" ON public.nfl_players FOR SELECT TO authenticated USING (true);

CREATE TABLE public.player_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  season_type text NOT NULL DEFAULT 'regular',
  stats_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  pts_std numeric NOT NULL DEFAULT 0,
  pts_half_ppr numeric NOT NULL DEFAULT 0,
  pts_ppr numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, season, week, season_type)
);
GRANT SELECT ON public.player_stats TO authenticated;
GRANT ALL ON public.player_stats TO service_role;
ALTER TABLE public.player_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read stats" ON public.player_stats FOR SELECT TO authenticated USING (true);

CREATE TABLE public.player_projections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  season_type text NOT NULL DEFAULT 'regular',
  stats_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  proj_std numeric NOT NULL DEFAULT 0,
  proj_half_ppr numeric NOT NULL DEFAULT 0,
  proj_ppr numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, season, week, season_type)
);
GRANT SELECT ON public.player_projections TO authenticated;
GRANT ALL ON public.player_projections TO service_role;
ALTER TABLE public.player_projections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read projections" ON public.player_projections FOR SELECT TO authenticated USING (true);

-- ============ LEAGUE ENGINE ============
CREATE TABLE public.league_settings (
  league_id uuid PRIMARY KEY REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_count integer NOT NULL DEFAULT 10,
  roster_slots_json jsonb NOT NULL DEFAULT '[{"slot":"QB","count":1},{"slot":"RB","count":2},{"slot":"WR","count":2},{"slot":"TE","count":1},{"slot":"FLEX","count":1},{"slot":"DEF","count":1},{"slot":"K","count":1},{"slot":"BN","count":6},{"slot":"IR","count":1}]'::jsonb,
  scoring_json jsonb NOT NULL DEFAULT '{"preset":"ppr"}'::jsonb,
  draft_json jsonb NOT NULL DEFAULT '{"type":"snake","rounds":15,"seconds_per_pick":90}'::jsonb,
  waiver_json jsonb NOT NULL DEFAULT '{"type":"rolling","lock_weekday":"wed","lock_time":"03:00"}'::jsonb,
  trade_json jsonb NOT NULL DEFAULT '{"veto":"commissioner","review_hours":24}'::jsonb,
  schedule_json jsonb NOT NULL DEFAULT '{"regular_season_weeks":14,"playoff_teams":6,"playoff_weeks":[15,16,17]}'::jsonb,
  lock_lineups_at text NOT NULL DEFAULT 'nfl_game_start',
  week_lock_time text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_settings TO authenticated;
GRANT ALL ON public.league_settings TO service_role;
ALTER TABLE public.league_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read settings" ON public.league_settings FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "commish writes settings" ON public.league_settings FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

CREATE TABLE public.teams_v2 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  owner_user_id uuid,
  name text NOT NULL,
  abbr text NOT NULL DEFAULT '',
  logo_url text,
  draft_slot integer,
  waiver_priority integer NOT NULL DEFAULT 0,
  faab_balance numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX teams_v2_slot_idx ON public.teams_v2 (league_id, draft_slot) WHERE draft_slot IS NOT NULL;
CREATE INDEX teams_v2_league_idx ON public.teams_v2 (league_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams_v2 TO authenticated;
GRANT ALL ON public.teams_v2 TO service_role;
ALTER TABLE public.teams_v2 ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read teams" ON public.teams_v2 FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "owner or commish updates team" ON public.teams_v2 FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_league_commish(league_id, auth.uid()));
CREATE POLICY "commish inserts team" ON public.teams_v2 FOR INSERT TO authenticated
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));
CREATE POLICY "commish deletes team" ON public.teams_v2 FOR DELETE TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()));

CREATE TABLE public.drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'snake',
  status text NOT NULL DEFAULT 'not_started',
  rounds integer NOT NULL DEFAULT 15,
  seconds_per_pick integer NOT NULL DEFAULT 90,
  current_overall_pick integer NOT NULL DEFAULT 1,
  current_team_id uuid,
  pick_expires_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX drafts_league_idx ON public.drafts (league_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.drafts TO authenticated;
GRANT ALL ON public.drafts TO service_role;
ALTER TABLE public.drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read draft" ON public.drafts FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "commish writes draft" ON public.drafts FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

CREATE TABLE public.draft_picks_v2 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL REFERENCES public.drafts(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  round integer NOT NULL,
  pick_in_round integer NOT NULL,
  overall_pick integer NOT NULL,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id uuid REFERENCES public.nfl_players(id) ON DELETE SET NULL,
  picked_at timestamptz,
  is_autopick boolean NOT NULL DEFAULT false,
  forced_by_commissioner boolean NOT NULL DEFAULT false,
  UNIQUE (draft_id, overall_pick)
);
CREATE INDEX draft_picks_v2_league_idx ON public.draft_picks_v2 (league_id);
CREATE INDEX draft_picks_v2_draft_idx ON public.draft_picks_v2 (draft_id, overall_pick);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.draft_picks_v2 TO authenticated;
GRANT ALL ON public.draft_picks_v2 TO service_role;
ALTER TABLE public.draft_picks_v2 ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read picks" ON public.draft_picks_v2 FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE public.draft_queues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  rank integer NOT NULL DEFAULT 0,
  UNIQUE (team_id, player_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.draft_queues TO authenticated;
GRANT ALL ON public.draft_queues TO service_role;
ALTER TABLE public.draft_queues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own queue" ON public.draft_queues FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND (t.owner_user_id = auth.uid() OR public.is_league_commish(t.league_id, auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND (t.owner_user_id = auth.uid() OR public.is_league_commish(t.league_id, auth.uid()))));

CREATE TABLE public.roster_spots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  acquisition text NOT NULL DEFAULT 'draft',
  acquired_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, player_id)
);
CREATE INDEX roster_spots_team_idx ON public.roster_spots (team_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roster_spots TO authenticated;
GRANT ALL ON public.roster_spots TO service_role;
ALTER TABLE public.roster_spots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read rosters" ON public.roster_spots FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));

-- chat gains league scoping (nullable so existing rows/screens keep working)
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS league_id uuid REFERENCES public.leagues(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS chat_messages_league_idx ON public.chat_messages (league_id, created_at);