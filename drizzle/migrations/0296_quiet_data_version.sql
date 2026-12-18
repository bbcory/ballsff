-- Matchup speed (Dec 18, 2026): an UPDATE that changes nothing but a timestamp no longer counts as a
-- league change. The waiver job stamped league_settings.waivers_processed_at on every run and lineup
-- saves stamped lineups.updated_at even when no player moved; each bumped the league's data version,
-- which threw away every saved matchup in the league and made every screen rebuild from scratch.
CREATE OR REPLACE FUNCTION public.bump_league_data_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  lid uuid;
  noise text[] := ARRAY['updated_at', 'edited_at', 'edited_by', 'waivers_processed_at', 'last_seen_at', 'synced_at', 'last_synced_at'];
BEGIN
  IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - noise) = (to_jsonb(OLD) - noise) THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'DELETE' THEN
    lid := OLD.league_id;
  ELSE
    lid := NEW.league_id;
  END IF;
  IF lid IS NOT NULL THEN
    INSERT INTO public.league_data_versions (league_id, version, changed_at)
    VALUES (lid, 1, now())
    ON CONFLICT (league_id) DO UPDATE
      SET version = public.league_data_versions.version + 1, changed_at = now();
  END IF;
  -- A row moved to another league (rare): that league changed too.
  IF TG_OP = 'UPDATE' AND OLD.league_id IS DISTINCT FROM NEW.league_id AND OLD.league_id IS NOT NULL THEN
    INSERT INTO public.league_data_versions (league_id, version, changed_at)
    VALUES (OLD.league_id, 1, now())
    ON CONFLICT (league_id) DO UPDATE
      SET version = public.league_data_versions.version + 1, changed_at = now();
  END IF;
  RETURN NULL;
END;
$function$;
