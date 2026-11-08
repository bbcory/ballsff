-- Creator Studio content calendar: every planned social post (X, TikTok, later
-- Instagram), who's assigned to it, its graphic setup and where it stands.
CREATE TABLE IF NOT EXISTS public.content_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  slot integer NOT NULL,
  platform text NOT NULL CHECK (platform IN ('x', 'tiktok', 'instagram')),
  post_time text NOT NULL,
  post_at timestamptz NOT NULL,
  kind text NOT NULL,
  look text NOT NULL DEFAULT 'metal',
  why text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  config jsonb,
  caption text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'ready', 'submitted', 'approved', 'posted', 'skipped', 'failed')),
  assignee uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  image_path text,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  posted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  posted_at timestamptz,
  post_url text,
  error text,
  notes text NOT NULL DEFAULT '',
  reminded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (day, platform, slot)
);
CREATE INDEX IF NOT EXISTS content_calendar_day ON public.content_calendar (day);
CREATE INDEX IF NOT EXISTS content_calendar_due ON public.content_calendar (status, post_at);

ALTER TABLE public.content_calendar ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Studio team reads the calendar" ON public.content_calendar;
CREATE POLICY "Studio team reads the calendar" ON public.content_calendar
  FOR SELECT TO authenticated USING (public.can_access_creator_studio());
REVOKE ALL ON public.content_calendar FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.content_calendar FROM authenticated;
GRANT SELECT ON public.content_calendar TO authenticated;
GRANT ALL ON public.content_calendar TO service_role;

-- Approved graphics wait here until their post time (private; server only).
INSERT INTO storage.buckets (id, name, public) VALUES ('social-posts', 'social-posts', false) ON CONFLICT (id) DO NOTHING;

-- Fill the calendar three weeks ahead, pick players for the next day and a half, remind assignees. Every 30 minutes.
SELECT cron.unschedule('content-plan') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'content-plan');
SELECT cron.schedule('content-plan', '11,41 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/content-plan',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);

-- Publish approved X posts when their time comes. Every 2 minutes (exits at once when nothing is due).
SELECT cron.unschedule('social-publish') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'social-publish');
SELECT cron.schedule('social-publish', '*/2 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/social-publish',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);
