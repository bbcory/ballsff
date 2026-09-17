ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS daily_picks boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS playoffs boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS weekly_recap boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS draft_reminders boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.notification_log TO service_role;

ALTER TABLE public.notification_log ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS notification_log_created_idx ON public.notification_log (created_at);