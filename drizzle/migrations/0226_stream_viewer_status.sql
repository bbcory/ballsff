-- TikTok LIVE desk v2: viewers can follow their own question and see recent calls.
-- Both functions are read-only and SECURITY DEFINER; they never expose notes viewers didn't write
-- beyond Cory's public take on that ticket, and never list pending questions' contents.

-- One ticket's place in line and, once answered, Cory's call. The id is the unguessable uuid the
-- viewer got back from submit_stream_question, so nobody can read someone else's ticket by number.
CREATE OR REPLACE FUNCTION public.stream_ticket_status(ticket_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN s.id IS NULL THEN NULL ELSE jsonb_build_object(
    'ticket', s.ticket,
    'status', s.status,
    'verdict', CASE WHEN s.status = 'answered' THEN s.verdict END,
    'note', CASE WHEN s.status = 'answered' THEN s.creator_note ELSE '' END,
    'answered_at', s.answered_at,
    'ahead', CASE WHEN s.status = 'pending' THEN (
      SELECT count(*) FROM public.stream_submissions o
      WHERE o.status = 'pending' AND o.id <> s.id
        AND (o.is_app_user > s.is_app_user OR (o.is_app_user = s.is_app_user AND o.ticket < s.ticket))
    ) END,
    'waiting', (SELECT count(*) FROM public.stream_submissions w WHERE w.status = 'pending')
  ) END
  FROM (SELECT 1) one LEFT JOIN public.stream_submissions s ON s.id = ticket_id;
$$;
REVOKE ALL ON FUNCTION public.stream_ticket_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stream_ticket_status(uuid) TO anon, authenticated;

-- The last answered calls (last 8 hours, newest first, max 20) and how many are waiting —
-- what the stream already showed on screen, for the Ask page.
CREATE OR REPLACE FUNCTION public.stream_recent_calls()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'waiting', (SELECT count(*) FROM public.stream_submissions WHERE status = 'pending'),
    'calls', coalesce((
      SELECT jsonb_agg(c ORDER BY (c->>'answered_at') DESC) FROM (
        SELECT jsonb_build_object('ticket', ticket, 'handle', viewer_handle, 'mode', mode, 'preset', preset,
          'side_a', side_a, 'side_b', side_b, 'verdict', verdict, 'answered_at', answered_at) AS c
        FROM public.stream_submissions
        WHERE status = 'answered' AND answered_at > now() - interval '8 hours'
        ORDER BY answered_at DESC LIMIT 20
      ) recent
    ), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.stream_recent_calls() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stream_recent_calls() TO anon, authenticated;
