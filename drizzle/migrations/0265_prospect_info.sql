/* Scouting: extra details per prospect (college athlete id, scouting grade,
   height/weight, headshot) from the same draft board import. */
ALTER TABLE public.draft_prospects ADD COLUMN IF NOT EXISTS info jsonb NOT NULL DEFAULT '{}'::jsonb;
