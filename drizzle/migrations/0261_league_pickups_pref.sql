-- League wire: every add/drop goes to members in the app; this switch adds a push (off by default).
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS league_pickups boolean NOT NULL DEFAULT false;
