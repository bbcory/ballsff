-- Player Cards alerts get their own switch in notification settings
-- (level-ups and new Moment Cards used to ride on "Followed game alerts").
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS cards boolean NOT NULL DEFAULT true;
