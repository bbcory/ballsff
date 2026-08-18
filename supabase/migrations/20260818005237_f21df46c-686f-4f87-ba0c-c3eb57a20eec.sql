DO $$
DECLARE removed uuid[];
BEGIN
  SELECT array_agg(id) INTO removed FROM public.teams
   WHERE coalesce(trim(owner_name), '') = '';

  IF removed IS NULL THEN RETURN; END IF;

  DELETE FROM public.roster_players WHERE team_id = ANY(removed);
  DELETE FROM public.draft_picks WHERE original_team_id = ANY(removed);
  UPDATE public.draft_picks SET current_team_id = original_team_id
   WHERE current_team_id = ANY(removed);
  DELETE FROM public.power_ranking_entries WHERE team_id = ANY(removed);
  DELETE FROM public.trade_items WHERE trade_id IN (
    SELECT id FROM public.trades
     WHERE team_a_id = ANY(removed) OR team_b_id = ANY(removed));
  DELETE FROM public.trades WHERE team_a_id = ANY(removed) OR team_b_id = ANY(removed);
  DELETE FROM public.teams WHERE id = ANY(removed);

  WITH ranked AS (
    SELECT id, row_number() OVER (ORDER BY sort_order) AS rn FROM public.teams
  )
  UPDATE public.teams t SET sort_order = ranked.rn FROM ranked WHERE t.id = ranked.id;
END $$;