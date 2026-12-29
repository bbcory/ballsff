\set owner '00000000-0000-0000-0000-000000000001'
\set other '00000000-0000-0000-0000-000000000002'
\set boss  '00000000-0000-0000-0000-000000000003'
INSERT INTO auth.users VALUES (:'owner'), (:'other'), (:'boss');

-- A statement that has to be refused.
CREATE FUNCTION public.refused(q text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION WHEN insufficient_privilege THEN RETURN; END;
  RAISE EXCEPTION 'was allowed: %', q;
END $$;
CREATE FUNCTION public.expect(got bigint, want bigint, what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF got IS DISTINCT FROM want THEN RAISE EXCEPTION '%: got %, wanted %', what, got, want; END IF;
  RAISE NOTICE 'ok: %', what;
END $$;

-- The server writes (after its own admin check in the app).
SET ROLE service_role;
INSERT INTO public.career_builds (user_id, sport, slot, career_id, build) VALUES (:'owner', 'nfl', 0, 'a', '{}'), (:'other', 'nba', 1, 'b', '{}');
INSERT INTO public.career_admin_actions (user_id, sport, slot, career_id, summary, ops, admin_id) VALUES (:'owner', 'nfl', 0, 'a', 'x', '[]', :'boss'), (:'other', 'nba', 1, 'b', 'y', '[]', :'boss');
RESET ROLE;

-- A stranger: not signed in.
SET ROLE anon;
SELECT public.refused('SELECT * FROM public.career_builds');
SELECT public.refused('SELECT * FROM public.career_admin_actions');
SELECT public.refused($q$DELETE FROM public.career_builds$q$);
RESET ROLE;

-- The owner, another player, and the admin signed in: each reads only their own, and none of them writes.
CREATE FUNCTION public.try_as(who uuid, own bigint) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', who::text, false);
  PERFORM public.expect((SELECT count(*) FROM public.career_builds), own, who || ' reads own builds only');
  PERFORM public.expect((SELECT count(*) FROM public.career_admin_actions), own, who || ' reads own changes only');
  PERFORM public.refused(format('INSERT INTO public.career_builds (user_id, sport, slot, career_id, build) VALUES (%L, ''nfl'', 2, ''z'', ''{}'')', who));
  PERFORM public.refused($q$UPDATE public.career_builds SET build = '{"ovr":99}'$q$);
  PERFORM public.refused($q$DELETE FROM public.career_builds$q$);
  PERFORM public.refused(format('INSERT INTO public.career_admin_actions (user_id, sport, slot, career_id, summary, ops, admin_id) VALUES (%L, ''nfl'', 0, ''a'', ''me'', ''[]'', %L)', who, who));
  PERFORM public.refused($q$UPDATE public.career_admin_actions SET applied_at = now()$q$);
  PERFORM public.refused($q$DELETE FROM public.career_admin_actions$q$);
END $$;
SET ROLE authenticated;
SELECT public.try_as(:'owner', 1);
SELECT public.try_as(:'other', 1);
SELECT public.try_as(:'boss', 0);
RESET ROLE;

-- One opposite per change.
DO $$
DECLARE first uuid;
BEGIN
  SELECT id INTO first FROM public.career_admin_actions LIMIT 1;
  INSERT INTO public.career_admin_actions (user_id, sport, slot, career_id, summary, ops, admin_id, undoes) SELECT user_id, sport, slot, career_id, 'undo', '[]', admin_id, first FROM public.career_admin_actions WHERE id = first;
  BEGIN
    INSERT INTO public.career_admin_actions (user_id, sport, slot, career_id, summary, ops, admin_id, undoes) SELECT user_id, sport, slot, career_id, 'undo', '[]', admin_id, first FROM public.career_admin_actions WHERE id = first;
    RAISE EXCEPTION 'a second opposite was allowed';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'ok: one opposite per change';
  END;
END $$;

-- Deleting the account takes both tables' rows, and nobody else's.
DELETE FROM auth.users WHERE id = :'owner';
SELECT public.expect((SELECT count(*) FROM public.career_builds WHERE user_id = :'owner'), 0, 'account deleted: build gone');
SELECT public.expect((SELECT count(*) FROM public.career_admin_actions WHERE user_id = :'owner'), 0, 'account deleted: changes gone');
SELECT public.expect((SELECT count(*) FROM public.career_builds), 1, 'the other player is untouched');
