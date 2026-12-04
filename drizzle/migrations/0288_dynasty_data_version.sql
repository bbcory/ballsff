-- Dynasty HQ reads saved copies tied to the league's data version (0275). Taxi squads,
-- rookie pick assets and the dynasty season stage change what it shows, so they bump
-- the version too. Same trigger function and rules as 0275.
DO $$
DECLARE
  t text;
BEGIN
  IF to_regprocedure('public.bump_league_data_version()') IS NULL THEN
    RETURN;
  END IF;
  FOREACH t IN ARRAY ARRAY['taxi_spots', 'dynasty_pick_assets', 'dynasty_seasons']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_data_version_ins_del', t);
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bump_league_data_version()', t || '_data_version_ins_del', t);
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_data_version_upd', t);
      EXECUTE format('CREATE TRIGGER %I AFTER UPDATE ON public.%I FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION public.bump_league_data_version()', t || '_data_version_upd', t);
    END IF;
  END LOOP;
END $$;
