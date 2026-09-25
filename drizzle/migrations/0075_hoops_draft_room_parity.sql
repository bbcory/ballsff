ALTER TABLE public.hoops_leagues ADD COLUMN IF NOT EXISTS queues jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.hoops_leagues ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;