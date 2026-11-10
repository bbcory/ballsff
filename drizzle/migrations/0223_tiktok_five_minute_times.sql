-- TikTok Studio only schedules on 5-minute marks: move upcoming, not-yet-scheduled TikToks to the nearest mark.
UPDATE public.content_calendar
SET post_at = to_timestamp(round(extract(epoch FROM post_at) / 300) * 300),
    post_time = to_char(to_timestamp(round(extract(epoch FROM post_at) / 300) * 300) AT TIME ZONE 'America/New_York', 'HH24:MI'),
    reminded_at = NULL,
    updated_at = now()
WHERE platform <> 'x'
  AND status IN ('planned', 'ready', 'submitted', 'approved')
  AND post_at > now()
  AND extract(minute FROM post_at)::int % 5 <> 0;
