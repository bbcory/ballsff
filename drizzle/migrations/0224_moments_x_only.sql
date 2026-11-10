-- Big-moment posts are X only now: drop any TikTok big-moment posts that haven't gone out.
UPDATE public.content_calendar
SET status = 'skipped', updated_at = now()
WHERE kind = 'app_moment' AND platform <> 'x' AND status IN ('planned', 'ready', 'submitted', 'approved');
