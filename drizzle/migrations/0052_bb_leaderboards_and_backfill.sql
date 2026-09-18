CREATE INDEX IF NOT EXISTS player_game_scores_sport_score_idx
  ON public.player_game_scores (sport, bb_score DESC);
CREATE INDEX IF NOT EXISTS player_game_scores_sport_date_score_idx
  ON public.player_game_scores (sport, game_date DESC, bb_score DESC);
CREATE INDEX IF NOT EXISTS player_game_scores_sport_athlete_idx
  ON public.player_game_scores (sport, athlete_id);

CREATE OR REPLACE FUNCTION public.bb_leader_averages(
  _sport text,
  _from date,
  _min integer,
  _limit integer,
  _offset integer DEFAULT 0
)
RETURNS TABLE (
  athlete_id text,
  athlete_name text,
  team_code text,
  pos text,
  games bigint,
  avg_score numeric,
  best_score numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT s.athlete_id,
         max(s.athlete_name) AS athlete_name,
         max(s.team_code) AS team_code,
         max(s.position) AS pos,
         count(*) AS games,
         round(avg(s.bb_score)::numeric, 1) AS avg_score,
         max(s.bb_score)::numeric AS best_score
    FROM public.player_game_scores s
   WHERE s.sport = _sport
     AND (_from IS NULL OR s.game_date >= _from)
   GROUP BY s.athlete_id
  HAVING count(*) >= _min
   ORDER BY avg(s.bb_score) DESC
   LIMIT greatest(1, least(_limit, 200))
  OFFSET greatest(0, _offset);
$$;

REVOKE EXECUTE ON FUNCTION public.bb_leader_averages(text, date, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bb_leader_averages(text, date, integer, integer, integer) TO service_role;

CREATE TABLE IF NOT EXISTS public.bb_backfill_state (
  sport text PRIMARY KEY,
  start_date date NOT NULL,
  end_date date NOT NULL,
  cursor_date date NOT NULL,
  status text NOT NULL DEFAULT 'idle',
  days_done integer NOT NULL DEFAULT 0,
  games_done integer NOT NULL DEFAULT 0,
  graded integer NOT NULL DEFAULT 0,
  last_error text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.bb_backfill_state TO service_role;

ALTER TABLE public.bb_backfill_state ENABLE ROW LEVEL SECURITY;