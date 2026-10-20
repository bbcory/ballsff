-- Skip UPDATEs that change nothing but bookkeeping timestamps. Background
-- refreshes re-save identical rows millions of times; this keeps the data the
-- same while removing the wasted writes. Arg 0: comma list of columns to ignore
-- when comparing; arg 1: heartbeat seconds — still let the write through when
-- updated_at would advance by at least this much (freshness checks rely on it).
CREATE OR REPLACE FUNCTION public.skip_unchanged_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  ignore_cols text[] := string_to_array(coalesce(TG_ARGV[0], ''), ',');
  heartbeat integer := coalesce(nullif(TG_ARGV[1], '')::integer, 0);
  n jsonb := to_jsonb(NEW);
  o jsonb := to_jsonb(OLD);
BEGIN
  IF (n - ignore_cols) IS DISTINCT FROM (o - ignore_cols) THEN
    RETURN NEW;
  END IF;
  IF heartbeat > 0 AND (n->>'updated_at') IS NOT NULL AND (o->>'updated_at') IS NOT NULL
     AND (n->>'updated_at')::timestamptz - (o->>'updated_at')::timestamptz >= make_interval(secs => heartbeat) THEN
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER skip_unchanged BEFORE UPDATE ON public.game_plays
  FOR EACH ROW EXECUTE FUNCTION public.skip_unchanged_update('created_at,wallclock', '0');
CREATE TRIGGER skip_unchanged BEFORE UPDATE ON public.player_game_scores
  FOR EACH ROW EXECUTE FUNCTION public.skip_unchanged_update('updated_at', '0');
CREATE TRIGGER skip_unchanged BEFORE UPDATE ON public.sport_games
  FOR EACH ROW EXECUTE FUNCTION public.skip_unchanged_update('updated_at', '60');
CREATE TRIGGER skip_unchanged BEFORE UPDATE ON public.player_projections
  FOR EACH ROW EXECUTE FUNCTION public.skip_unchanged_update('updated_at', '3600');
CREATE TRIGGER skip_unchanged BEFORE UPDATE ON public.player_projections_app
  FOR EACH ROW EXECUTE FUNCTION public.skip_unchanged_update('updated_at', '3600');
CREATE TRIGGER skip_unchanged BEFORE UPDATE ON public.nfl_player_weeks
  FOR EACH ROW EXECUTE FUNCTION public.skip_unchanged_update('updated_at', '0');

-- Lookup that the HQ/Lab stat reads lean on.
CREATE INDEX IF NOT EXISTS player_stats_season_type_week_idx ON public.player_stats (season, season_type, week, player_id);
CREATE INDEX IF NOT EXISTS nfl_player_weeks_season_ext_idx ON public.nfl_player_weeks (season, external_id);
