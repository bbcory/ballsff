ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS walkthrough_v1_seen boolean NOT NULL DEFAULT false;