/* Stat Showdown: a third kind of Games room (rules in src/lib/games/showdown.ts). */
ALTER TABLE public.games_rooms DROP CONSTRAINT IF EXISTS games_rooms_kind_check;
ALTER TABLE public.games_rooms ADD CONSTRAINT games_rooms_kind_check CHECK (kind IN ('spin', 'race', 'showdown'));
