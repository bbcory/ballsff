ALTER TABLE public.power_ranking_weeks ADD COLUMN IF NOT EXISTS league_id UUID REFERENCES public.leagues(id) ON DELETE CASCADE;
ALTER TABLE public.positional_ranking_editions ADD COLUMN IF NOT EXISTS league_id UUID REFERENCES public.leagues(id) ON DELETE CASCADE;

UPDATE public.power_ranking_weeks SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;
UPDATE public.positional_ranking_editions SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;

CREATE INDEX IF NOT EXISTS power_ranking_weeks_league_idx ON public.power_ranking_weeks(league_id);
CREATE INDEX IF NOT EXISTS positional_ranking_editions_league_idx ON public.positional_ranking_editions(league_id);