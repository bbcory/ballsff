ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS game_alerts BOOLEAN NOT NULL DEFAULT true;