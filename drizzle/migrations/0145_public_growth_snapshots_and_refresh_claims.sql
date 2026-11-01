CREATE TABLE public.public_lab_snapshots (
 preset text PRIMARY KEY CHECK (preset IN ('ppr','half','std','sf','tep')),
 pool jsonb NOT NULL,
 intel jsonb NOT NULL,
 built_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.public_lab_snapshots TO anon, authenticated;
GRANT ALL ON public.public_lab_snapshots TO service_role;
ALTER TABLE public.public_lab_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public preset advice snapshots" ON public.public_lab_snapshots FOR SELECT TO anon, authenticated USING (true);
COMMENT ON TABLE public.public_lab_snapshots IS 'Public sports-only preset advice; no league, manager, roster, account or admin HQ data. Only scheduled server writes.';
CREATE TABLE public.live_refresh_claims (
 key text PRIMARY KEY,
 next_at timestamptz NOT NULL
);
GRANT ALL ON public.live_refresh_claims TO service_role;
ALTER TABLE public.live_refresh_claims ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.claim_live_refresh(p_key text, p_interval_ms integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF length(p_key) > 240 OR p_interval_ms < 1000 OR p_interval_ms > 900000 THEN RETURN false; END IF;
 INSERT INTO public.live_refresh_claims(key, next_at)
 VALUES(p_key, clock_timestamp() + make_interval(secs => p_interval_ms / 1000.0))
 ON CONFLICT(key) DO UPDATE SET next_at = EXCLUDED.next_at
 WHERE live_refresh_claims.next_at <= clock_timestamp();
 RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_live_refresh(text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_live_refresh(text, integer) TO service_role;