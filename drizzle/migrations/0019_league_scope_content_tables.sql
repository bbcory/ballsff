ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS league_id uuid REFERENCES public.leagues(id) ON DELETE CASCADE;
ALTER TABLE public.news_posts ADD COLUMN IF NOT EXISTS league_id uuid REFERENCES public.leagues(id) ON DELETE CASCADE;
ALTER TABLE public.history_entries ADD COLUMN IF NOT EXISTS league_id uuid REFERENCES public.leagues(id) ON DELETE CASCADE;
ALTER TABLE public.rules_sections ADD COLUMN IF NOT EXISTS league_id uuid REFERENCES public.leagues(id) ON DELETE CASCADE;
ALTER TABLE public.weekly_recaps ADD COLUMN IF NOT EXISTS league_id uuid REFERENCES public.leagues(id) ON DELETE CASCADE;

UPDATE public.announcements SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;
UPDATE public.news_posts SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;
UPDATE public.history_entries SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;
UPDATE public.rules_sections SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;
UPDATE public.weekly_recaps SET league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832' WHERE league_id IS NULL;

CREATE INDEX IF NOT EXISTS announcements_league_idx ON public.announcements(league_id);
CREATE INDEX IF NOT EXISTS news_posts_league_idx ON public.news_posts(league_id);
CREATE INDEX IF NOT EXISTS history_entries_league_idx ON public.history_entries(league_id);
CREATE INDEX IF NOT EXISTS rules_sections_league_idx ON public.rules_sections(league_id);
CREATE INDEX IF NOT EXISTS weekly_recaps_league_idx ON public.weekly_recaps(league_id);