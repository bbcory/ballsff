select cron.schedule('process-waivers-hourly', '5 * * * *', $$
select net.http_post(
  url:='https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/process-waivers',
  headers:=jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')),
  body:='{}'::jsonb) as request_id;
$$);