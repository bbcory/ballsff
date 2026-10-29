DROP POLICY IF EXISTS "Signed-in read" ON public.pff_weekly;
DROP POLICY IF EXISTS "Signed-in read" ON public.pff_team_weekly;
DROP POLICY IF EXISTS "Signed-in read" ON public.pff_season_cache;
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname, tablename FROM pg_policies WHERE schemaname='public' AND tablename IN ('pff_weekly','pff_team_weekly','pff_season_cache') LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP; END $$;
REVOKE ALL ON public.pff_weekly, public.pff_team_weekly, public.pff_season_cache FROM anon, authenticated;
GRANT ALL ON public.pff_weekly, public.pff_team_weekly, public.pff_season_cache TO service_role;