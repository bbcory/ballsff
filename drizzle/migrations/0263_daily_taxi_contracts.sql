/* Taxi squads and contracts for daily-sport dynasty leagues (basketball, hockey,
   baseball, college). Daily player ids are ESPN ids (text), so contracts and taxi
   rows take text ids; a taxi flag on fantasy_rosters keeps a stashed player owned
   but out of lineups and the roster limit. */
ALTER TABLE public.fantasy_rosters ADD COLUMN IF NOT EXISTS taxi boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS fantasy_rosters_taxi_idx ON public.fantasy_rosters (league_id) WHERE taxi;
ALTER TABLE public.player_contracts ALTER COLUMN player_id TYPE text USING player_id::text;
