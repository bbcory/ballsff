-- Who last saved a lineup (a manager, a co-manager or a commissioner by hand). Commissioner
-- "best lineup" auto-sets leave it alone, so "untouched" means nobody has set this week's lineup.
ALTER TABLE public.lineups ADD COLUMN IF NOT EXISTS edited_by uuid;
ALTER TABLE public.lineups ADD COLUMN IF NOT EXISTS edited_at timestamptz;
