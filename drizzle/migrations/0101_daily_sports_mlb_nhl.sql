ALTER TABLE public.hoops_game_times ADD COLUMN IF NOT EXISTS sport TEXT NOT NULL DEFAULT 'nba';
ALTER TABLE public.hoops_game_times ADD COLUMN IF NOT EXISTS probables TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS hoops_game_times_sport_date_idx ON public.hoops_game_times(sport, game_date);
CREATE INDEX IF NOT EXISTS fantasy_player_games_sport_date_idx ON public.fantasy_player_games(sport, game_date);

CREATE OR REPLACE FUNCTION public.set_rivalry_matchups(_league_id uuid, _week integer, _pairs jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _sport text;
  _team_count integer;
  _covered_count integer;
  _pair_count integer;
  _max_week integer;
  _daily boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_league_commish(_league_id, auth.uid()) THEN
    RAISE EXCEPTION 'Commissioner only.';
  END IF;
  IF jsonb_typeof(_pairs) <> 'array' THEN
    RAISE EXCEPTION 'Matchups must be a list.';
  END IF;
  SELECT COALESCE(l.sport, 'nfl') INTO _sport FROM public.leagues l WHERE l.id = _league_id;
  IF _sport IS NULL THEN
    RAISE EXCEPTION 'League not found.';
  END IF;
  _daily := _sport IN ('nba', 'mlb', 'nhl');
  SELECT COUNT(*) INTO _team_count FROM public.teams_v2 t WHERE t.league_id = _league_id;
  IF _team_count < 2 OR (_team_count % 2) <> 0 THEN
    RAISE EXCEPTION 'Rivalry Week requires an even number of teams.';
  END IF;
  SELECT COALESCE((ls.schedule_json->>'regular_season_weeks')::integer, 14) INTO _max_week
  FROM public.league_settings ls WHERE ls.league_id = _league_id;
  IF _daily THEN
    SELECT COALESCE(hl.weeks, _max_week, 24) INTO _max_week FROM public.hoops_leagues hl WHERE hl.league_id = _league_id;
  END IF;
  _max_week := COALESCE(_max_week, 14);
  IF _week < 1 OR _week > _max_week THEN
    RAISE EXCEPTION 'Rivalry period is outside the regular season.';
  END IF;
  SELECT COUNT(*) INTO _pair_count FROM jsonb_array_elements(_pairs);
  IF _pair_count <> (_team_count / 2) THEN
    RAISE EXCEPTION 'Every team must have exactly one rival.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(_pairs) p
    WHERE NULLIF(p->>'homeTeamId', '') IS NULL OR NULLIF(p->>'awayTeamId', '') IS NULL OR p->>'homeTeamId' = p->>'awayTeamId'
  ) THEN
    RAISE EXCEPTION 'A team cannot play itself.';
  END IF;
  WITH supplied AS (
    SELECT p->>'homeTeamId' AS team_id FROM jsonb_array_elements(_pairs) p
    UNION ALL SELECT p->>'awayTeamId' FROM jsonb_array_elements(_pairs) p
  )
  SELECT COUNT(DISTINCT supplied.team_id) INTO _covered_count FROM supplied;
  IF _covered_count <> _team_count OR EXISTS (
    WITH supplied AS (
      SELECT p->>'homeTeamId' AS team_id FROM jsonb_array_elements(_pairs) p
      UNION ALL SELECT p->>'awayTeamId' FROM jsonb_array_elements(_pairs) p
    )
    SELECT 1 FROM supplied s
    LEFT JOIN public.teams_v2 t ON t.id::text = s.team_id AND t.league_id = _league_id
    WHERE t.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Every league team must appear exactly once.';
  END IF;
  IF _daily THEN
    DELETE FROM public.hoops_matchups WHERE league_id = _league_id AND week = _week;
    INSERT INTO public.hoops_matchups (league_id, week, team_a, team_b)
    SELECT _league_id, _week, (p->>'homeTeamId')::uuid, (p->>'awayTeamId')::uuid FROM jsonb_array_elements(_pairs) p;
  ELSE
    DELETE FROM public.schedule_matchups WHERE league_id = _league_id AND week = _week;
    INSERT INTO public.schedule_matchups (league_id, week, home_team_id, away_team_id)
    SELECT _league_id, _week, (p->>'homeTeamId')::uuid, (p->>'awayTeamId')::uuid FROM jsonb_array_elements(_pairs) p;
  END IF;
  RETURN _pair_count;
END;
$function$;