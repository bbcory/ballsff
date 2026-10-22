-- Members could insert themselves into any league with any role. Joins run server-side; only commissioners may add rows directly.
DROP POLICY IF EXISTS "self or commish insert member" ON public.league_members;
CREATE POLICY "commish inserts member" ON public.league_members FOR INSERT TO authenticated
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));
DROP POLICY IF EXISTS "commish updates member" ON public.league_members;
CREATE POLICY "commish updates member" ON public.league_members FOR UPDATE TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

-- Chat deletes were allowed for any global 'commish' role in every league; scope to that league's commissioners.
DROP POLICY IF EXISTS "Delete own or commish" ON public.chat_messages;
CREATE POLICY "Delete own or league commish" ON public.chat_messages FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR (league_id IS NOT NULL AND public.is_league_commish(league_id, auth.uid())) OR public.has_role(auth.uid(), 'admin'));

-- League updates keep the commissioner check on the new row too.
DROP POLICY IF EXISTS "commish updates league" ON public.leagues;
CREATE POLICY "commish updates league" ON public.leagues FOR UPDATE TO authenticated
  USING (public.is_league_commish(id, auth.uid())) WITH CHECK (public.is_league_commish(id, auth.uid()));

-- Team owners may not move a team to another league or hand it off; commissioners and server code may.
DROP POLICY IF EXISTS "owner or commish updates team" ON public.teams_v2;
CREATE OR REPLACE FUNCTION public.teams_v2_identity_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NEW.league_id IS DISTINCT FROM OLD.league_id THEN RAISE EXCEPTION 'A team cannot change leagues.'; END IF;
  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id AND NOT public.is_league_commish(OLD.league_id, auth.uid()) THEN
    RAISE EXCEPTION 'Only the commissioner can change a team owner.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS teams_v2_identity_guard ON public.teams_v2;
CREATE TRIGGER teams_v2_identity_guard BEFORE UPDATE ON public.teams_v2
  FOR EACH ROW EXECUTE FUNCTION public.teams_v2_identity_guard();
REVOKE EXECUTE ON FUNCTION public.teams_v2_identity_guard() FROM PUBLIC, anon, authenticated;