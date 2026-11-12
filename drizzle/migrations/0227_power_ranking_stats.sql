-- Power rankings v2: the model's numbers for each team (expected score, luck,
-- schedule so far / rest of season, form) saved with the auto-written entry so
-- the rankings page can show them. Same table and policies as before.
ALTER TABLE public.power_ranking_entries ADD COLUMN IF NOT EXISTS stats jsonb;
