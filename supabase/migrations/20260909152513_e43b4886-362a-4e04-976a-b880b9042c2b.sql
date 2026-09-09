ALTER TABLE public.roster_players
  ADD COLUMN IF NOT EXISTS espn_player_id integer,
  ADD COLUMN IF NOT EXISTS lineup_slot text NOT NULL DEFAULT '';