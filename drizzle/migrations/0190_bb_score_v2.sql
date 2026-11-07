/* BB Score v2: version + position group on every grade, and a safe way to move
   Card XP already granted onto the new scores. Idempotent. */

ALTER TABLE public.player_game_scores ADD COLUMN IF NOT EXISTS bb_version integer NOT NULL DEFAULT 1;
ALTER TABLE public.player_game_scores ADD COLUMN IF NOT EXISTS pos_group text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS player_game_scores_version_idx ON public.player_game_scores (sport, bb_version, id);

-- Re-grade Card XP rows: [{card_id, game_id, bb_score, xp}]. Moves each card's XP by
-- the difference and recomputes its best game from the log. Returns cards touched.
CREATE OR REPLACE FUNCTION public.bb_regrade_xp(_rows jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb; old_xp numeric; touched uuid[] := '{}'; cid uuid;
BEGIN
  FOR r IN SELECT * FROM jsonb_array_elements(COALESCE(_rows, '[]'::jsonb)) LOOP
    cid := (r->>'card_id')::uuid;
    SELECT xp INTO old_xp FROM card_xp_log WHERE card_id = cid AND external_game_id = r->>'game_id' FOR UPDATE;
    IF old_xp IS NULL THEN CONTINUE; END IF;
    UPDATE card_xp_log SET bb_score = COALESCE((r->>'bb_score')::numeric, bb_score), xp = GREATEST(0, COALESCE((r->>'xp')::numeric, xp))
    WHERE card_id = cid AND external_game_id = r->>'game_id';
    UPDATE user_cards SET xp = GREATEST(0, xp + GREATEST(0, COALESCE((r->>'xp')::numeric, old_xp)) - old_xp) WHERE id = cid;
    touched := array_append(touched, cid);
  END LOOP;
  UPDATE user_cards u SET
    best_score = b.bb_score, best_game_id = b.external_game_id, best_game_date = b.game_date
  FROM (
    SELECT DISTINCT ON (card_id) card_id, bb_score, external_game_id, game_date
    FROM card_xp_log WHERE card_id = ANY(touched) ORDER BY card_id, bb_score DESC, game_date ASC
  ) b
  WHERE u.id = b.card_id;
  RETURN COALESCE(array_length(touched, 1), 0);
END $$;

REVOKE ALL ON FUNCTION public.bb_regrade_xp(jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bb_regrade_xp(jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
