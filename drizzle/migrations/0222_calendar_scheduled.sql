-- TikTok posts scheduled by hand in TikTok Studio: 'scheduled' until their time, then the publisher marks them posted.
ALTER TABLE public.content_calendar DROP CONSTRAINT IF EXISTS content_calendar_status_check;
ALTER TABLE public.content_calendar ADD CONSTRAINT content_calendar_status_check
  CHECK (status IN ('planned', 'ready', 'submitted', 'approved', 'scheduled', 'posting', 'posted', 'skipped', 'failed'));
