-- Private config for scheduled-job authentication. No anon/authenticated
-- access at all: only service_role (server code) and the table owner (cron)
-- can read the token.
CREATE TABLE public.job_config (
  key text PRIMARY KEY,
  value text NOT NULL
);
GRANT ALL ON public.job_config TO service_role;
ALTER TABLE public.job_config ENABLE ROW LEVEL SECURITY;

INSERT INTO public.job_config (key, value)
VALUES ('job_token', encode(gen_random_bytes(24), 'hex'));

-- Per-job leases + run telemetry. A lease with an expiry in the future means
-- "a run is in progress"; crashes recover automatically when it expires.
CREATE TABLE public.job_locks (
  job text PRIMARY KEY,
  locked_until timestamptz,
  last_run_at timestamptz,
  last_duration_ms integer,
  last_result text
);
GRANT ALL ON public.job_locks TO service_role;
ALTER TABLE public.job_locks ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.acquire_job_lock(p_job text, p_ttl_ms integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO job_locks (job, locked_until)
  VALUES (p_job, now() + make_interval(secs => p_ttl_ms / 1000.0))
  ON CONFLICT (job) DO UPDATE
    SET locked_until = EXCLUDED.locked_until
    WHERE job_locks.locked_until IS NULL OR job_locks.locked_until < now();
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.finish_job_lock(p_job text, p_duration_ms integer, p_result text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE job_locks
  SET locked_until = NULL,
      last_run_at = now(),
      last_duration_ms = p_duration_ms,
      last_result = left(p_result, 500)
  WHERE job = p_job;
$$;

REVOKE ALL ON FUNCTION public.acquire_job_lock(text, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_job_lock(text, integer, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_job_lock(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_job_lock(text, integer, text) TO service_role;

-- Slowest lookup in the app: play-by-play for a set of games, newest first.
CREATE INDEX IF NOT EXISTS game_plays_game_seq_idx
  ON public.game_plays (sport, competition, external_game_id, sequence DESC);