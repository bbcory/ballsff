ALTER TABLE public.game_plays ADD COLUMN IF NOT EXISTS athlete_id text;
ALTER TABLE public.game_plays ADD COLUMN IF NOT EXISTS athlete_name text;
ALTER TABLE public.game_plays ADD COLUMN IF NOT EXISTS athlete_role text;

CREATE INDEX IF NOT EXISTS game_plays_game_seq_idx
  ON public.game_plays (sport, external_game_id, sequence DESC);

ALTER TABLE public.game_plays REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_plays;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;