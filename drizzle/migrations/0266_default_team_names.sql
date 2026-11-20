-- Default team names follow the manager: "Team 7" becomes "Cory's Team" (display name, else username).
-- Only default names change: "Team <number>", or the previous owner's own default when a team changes hands.
-- Any name a manager or commissioner typed is never touched.

CREATE OR REPLACE FUNCTION public.default_team_name(_user uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN n IS NULL THEN NULL
    WHEN right(n, 1) IN ('s', 'S') THEN left(n, 26) || '''' || ' Team'
    ELSE left(n, 26) || '''s Team'
  END
  FROM (
    SELECT NULLIF(btrim(COALESCE(NULLIF(btrim(p.display_name), ''), p.username)), '') AS n
    FROM public.profiles p WHERE p.user_id = _user
  ) x;
$$;
REVOKE ALL ON FUNCTION public.default_team_name(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.teams_v2_default_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  fresh text;
  was_default boolean;
BEGIN
  IF NEW.owner_user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.owner_user_id IS NOT DISTINCT FROM OLD.owner_user_id THEN RETURN NEW; END IF;
  was_default := NEW.name ~ '^Team [0-9]+$'
    OR (TG_OP = 'UPDATE' AND OLD.owner_user_id IS NOT NULL AND NEW.name = public.default_team_name(OLD.owner_user_id));
  IF NOT was_default THEN RETURN NEW; END IF;
  fresh := public.default_team_name(NEW.owner_user_id);
  IF fresh IS NOT NULL AND NOT public.has_blocked_name(fresh) THEN
    NEW.name := fresh;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.teams_v2_default_name() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS teams_v2_default_name ON public.teams_v2;
CREATE TRIGGER teams_v2_default_name BEFORE INSERT OR UPDATE OF owner_user_id ON public.teams_v2
  FOR EACH ROW EXECUTE FUNCTION public.teams_v2_default_name();

-- Backfill: every claimed team still called "Team <number>".
UPDATE public.teams_v2 t
SET name = public.default_team_name(t.owner_user_id)
WHERE t.owner_user_id IS NOT NULL
  AND t.name ~ '^Team [0-9]+$'
  AND public.default_team_name(t.owner_user_id) IS NOT NULL
  AND NOT public.has_blocked_name(public.default_team_name(t.owner_user_id));
