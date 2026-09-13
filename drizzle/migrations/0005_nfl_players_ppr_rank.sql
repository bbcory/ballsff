ALTER TABLE public.nfl_players
  ADD COLUMN IF NOT EXISTS ppr_rank integer,
  ADD COLUMN IF NOT EXISTS proj_ppr numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS adp_ppr numeric;

CREATE INDEX IF NOT EXISTS nfl_players_ppr_rank_idx ON public.nfl_players (ppr_rank NULLS LAST);