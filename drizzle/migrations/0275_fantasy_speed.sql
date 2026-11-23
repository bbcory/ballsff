-- Fantasy speed (docs/fantasy-speed-plan.md). Four pieces, all safe to run twice.
--
-- 1. league_data_versions: a number per league that goes up whenever anything a
--    fantasy screen shows changes in that league (lineups, rosters, teams,
--    schedule, settings, daily lineups). Shared screen copies are tied to it, so
--    a saved lineup or a trade is never shown from an older copy.
-- 2. fantasy_copies: shared, ready-made copies of fantasy screens (team week,
--    home matchup, league board). Server only.
-- 3. fantasy_live_signals: one row per league, touched when its copies are
--    rebuilt. League members get it live, so open screens refresh at once.
-- 4. perf_samples: the stopwatch (server and phone timings) for Site Admin → Health.

CREATE TABLE IF NOT EXISTS public.league_data_versions (
  league_id uuid PRIMARY KEY,
  version bigint NOT NULL DEFAULT 0,
  changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.league_data_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.league_data_versions FROM anon, authenticated;
GRANT ALL ON public.league_data_versions TO service_role;

CREATE OR REPLACE FUNCTION public.bump_league_data_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  lid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    lid := OLD.league_id;
  ELSE
    lid := NEW.league_id;
  END IF;
  IF lid IS NOT NULL THEN
    INSERT INTO public.league_data_versions (league_id, version, changed_at)
    VALUES (lid, 1, now())
    ON CONFLICT (league_id) DO UPDATE
      SET version = public.league_data_versions.version + 1, changed_at = now();
  END IF;
  -- A row moved to another league (rare): that league changed too.
  IF TG_OP = 'UPDATE' AND OLD.league_id IS DISTINCT FROM NEW.league_id AND OLD.league_id IS NOT NULL THEN
    INSERT INTO public.league_data_versions (league_id, version, changed_at)
    VALUES (OLD.league_id, 1, now())
    ON CONFLICT (league_id) DO UPDATE
      SET version = public.league_data_versions.version + 1, changed_at = now();
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bump_league_data_version() FROM PUBLIC, anon, authenticated;

-- Inserts and deletes always count; an update only when the row really changed
-- (jobs that rewrite a row with the same values don't invalidate anything).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['lineup_slots', 'lineups', 'roster_spots', 'teams_v2', 'schedule_matchups', 'league_settings', 'daily_lineups', 'fantasy_rosters', 'hoops_matchups', 'hoops_leagues']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_data_version_ins_del', t);
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bump_league_data_version()', t || '_data_version_ins_del', t);
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_data_version_upd', t);
      EXECUTE format('CREATE TRIGGER %I AFTER UPDATE ON public.%I FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION public.bump_league_data_version()', t || '_data_version_upd', t);
    END IF;
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS public.fantasy_copies (
  key text PRIMARY KEY,
  league_id uuid NOT NULL,
  kind text NOT NULL,
  team_id uuid,
  week integer,
  version bigint NOT NULL DEFAULT 0,
  built_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz NOT NULL DEFAULT now(),
  live boolean NOT NULL DEFAULT false,
  player_ids text[] NOT NULL DEFAULT '{}',
  payload jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS fantasy_copies_read_idx ON public.fantasy_copies (read_at DESC);
CREATE INDEX IF NOT EXISTS fantasy_copies_league_idx ON public.fantasy_copies (league_id, read_at DESC);
CREATE INDEX IF NOT EXISTS fantasy_copies_players_idx ON public.fantasy_copies USING gin (player_ids);
ALTER TABLE public.fantasy_copies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fantasy_copies FROM anon, authenticated;
GRANT ALL ON public.fantasy_copies TO service_role;

CREATE TABLE IF NOT EXISTS public.fantasy_live_signals (
  league_id uuid PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fantasy_live_signals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fantasy_live_signals FROM anon, authenticated;
GRANT SELECT ON public.fantasy_live_signals TO authenticated;
GRANT ALL ON public.fantasy_live_signals TO service_role;
DROP POLICY IF EXISTS "Members read their league signal" ON public.fantasy_live_signals;
CREATE POLICY "Members read their league signal" ON public.fantasy_live_signals FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.league_members m
    WHERE m.league_id = fantasy_live_signals.league_id AND m.user_id = auth.uid() AND m.status = 'active'
  ));
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'fantasy_live_signals') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.fantasy_live_signals;
    END IF;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.perf_samples (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL,
  screen text NOT NULL,
  path text,
  ms integer NOT NULL,
  build_ms integer,
  league_id uuid,
  detail jsonb
);
CREATE INDEX IF NOT EXISTS perf_samples_at_idx ON public.perf_samples (at DESC);
ALTER TABLE public.perf_samples ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.perf_samples FROM anon, authenticated;
GRANT ALL ON public.perf_samples TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.perf_samples_id_seq TO service_role;
