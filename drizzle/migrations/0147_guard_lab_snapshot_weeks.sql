CREATE OR REPLACE FUNCTION public.guard_lab_snapshot_weeks()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE old_w int; new_w int;
BEGIN
  IF coalesce(OLD.intel->>'season','') <> coalesce(NEW.intel->>'season','') THEN
    RETURN NEW;
  END IF;
  SELECT max((e->>'w')::int) INTO old_w
    FROM jsonb_each(coalesce(OLD.intel->'usage','{}'::jsonb)) u, jsonb_array_elements(u.value) e
    WHERE jsonb_typeof(u.value) = 'array';
  SELECT max((e->>'w')::int) INTO new_w
    FROM jsonb_each(coalesce(NEW.intel->'usage','{}'::jsonb)) u, jsonb_array_elements(u.value) e
    WHERE jsonb_typeof(u.value) = 'array';
  IF old_w IS NOT NULL AND (new_w IS NULL OR new_w < old_w) THEN
    RETURN NULL; -- never replace a snapshot with one missing newer recorded weeks
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_lab_snapshot_weeks ON public.public_lab_snapshots;
CREATE TRIGGER guard_lab_snapshot_weeks
BEFORE UPDATE ON public.public_lab_snapshots
FOR EACH ROW EXECUTE FUNCTION public.guard_lab_snapshot_weeks();