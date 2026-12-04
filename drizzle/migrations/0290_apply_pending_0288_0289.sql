-- lovable-cron-fallback-reviewed: prospect pages are pulled a few per run in bounded batches from ESPN (no webhook); other always-on jobs already keep the database active
DO $$
DECLARE
  t text;
BEGIN
  IF to_regprocedure('public.bump_league_data_version()') IS NULL THEN
    RETURN;
  END IF;
  FOREACH t IN ARRAY ARRAY['taxi_spots', 'dynasty_pick_assets', 'dynasty_seasons']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_data_version_ins_del', t);
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bump_league_data_version()', t || '_data_version_ins_del', t);
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_data_version_upd', t);
      EXECUTE format('CREATE TRIGGER %I AFTER UPDATE ON public.%I FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION public.bump_league_data_version()', t || '_data_version_upd', t);
    END IF;
  END LOOP;
END $$;
CREATE TABLE IF NOT EXISTS public.prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  draft_year integer NOT NULL,
  espn_id text NOT NULL,
  athlete_id text,
  name text NOT NULL,
  position text NOT NULL DEFAULT '',
  school text NOT NULL DEFAULT '',
  board_rank integer,
  on_board boolean NOT NULL DEFAULT true,
  info jsonb NOT NULL DEFAULT '{}'::jsonb,
  bio jsonb NOT NULL DEFAULT '{}'::jsonb,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  game_log jsonb NOT NULL DEFAULT '{}'::jsonb,
  stats_at timestamptz,
  tried_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, draft_year, espn_id)
);
CREATE INDEX IF NOT EXISTS prospects_class_idx ON public.prospects (sport, draft_year, board_rank);
CREATE INDEX IF NOT EXISTS prospects_tried_idx ON public.prospects (tried_at NULLS FIRST);
REVOKE ALL ON public.prospects FROM anon, authenticated;
GRANT ALL ON public.prospects TO service_role;
ALTER TABLE public.prospects ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.prospect_rank_history (
  prospect_id uuid NOT NULL REFERENCES public.prospects(id) ON DELETE CASCADE,
  day date NOT NULL,
  board_rank integer,
  mock_pick integer,
  mock_team text,
  PRIMARY KEY (prospect_id, day)
);
CREATE INDEX IF NOT EXISTS prospect_rank_history_day_idx ON public.prospect_rank_history (day);
REVOKE ALL ON public.prospect_rank_history FROM anon, authenticated;
GRANT ALL ON public.prospect_rank_history TO service_role;
ALTER TABLE public.prospect_rank_history ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.prospect_pff (
  prospect_id uuid NOT NULL REFERENCES public.prospects(id) ON DELETE CASCADE,
  season integer NOT NULL,
  pff_id bigint NOT NULL,
  matched_by text NOT NULL,
  games integer NOT NULL DEFAULT 0,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (prospect_id, season)
);
REVOKE ALL ON public.prospect_pff FROM anon, authenticated;
GRANT ALL ON public.prospect_pff TO service_role;
ALTER TABLE public.prospect_pff ENABLE ROW LEVEL SECURITY;
SELECT cron.unschedule('refresh-prospects') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-prospects');
SELECT cron.schedule('refresh-prospects', '6,16,26,36,46,56 * * * *', $c$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-prospects',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 110000
  );
$c$);
SELECT cron.unschedule('refresh-pff-ncaa') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-pff-ncaa');
SELECT cron.schedule('refresh-pff-ncaa', '24 10 * * *', $c$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-pff?league=ncaa&weeks=3',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 290000
  );
$c$);