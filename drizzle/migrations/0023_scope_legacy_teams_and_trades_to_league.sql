ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS league_id UUID REFERENCES public.leagues(id) ON DELETE CASCADE;
ALTER TABLE public.trades ADD COLUMN IF NOT EXISTS league_id UUID REFERENCES public.leagues(id) ON DELETE CASCADE;

UPDATE public.teams SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;
UPDATE public.trades SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;

CREATE INDEX IF NOT EXISTS teams_league_idx ON public.teams(league_id);
CREATE INDEX IF NOT EXISTS trades_league_idx ON public.trades(league_id);