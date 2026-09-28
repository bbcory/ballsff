CREATE TABLE public.ufc_rankings_snapshot (
  id int PRIMARY KEY DEFAULT 1,
  data jsonb NOT NULL,
  source text NOT NULL DEFAULT 'ufc.com',
  fetched_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);
GRANT SELECT ON public.ufc_rankings_snapshot TO anon, authenticated;
GRANT ALL ON public.ufc_rankings_snapshot TO service_role;
ALTER TABLE public.ufc_rankings_snapshot ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read UFC rankings" ON public.ufc_rankings_snapshot FOR SELECT TO anon, authenticated USING (true);

SELECT cron.schedule('refresh-ufc-rankings', '15 */4 * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-ufc-rankings',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$);