CREATE OR REPLACE FUNCTION public.can_access_creator_studio() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('admin','creator')); $$;
REVOKE ALL ON FUNCTION public.can_access_creator_studio() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_creator_studio() TO authenticated;
CREATE POLICY creator_team_read ON public.stream_submissions FOR SELECT TO authenticated USING (public.can_access_creator_studio());
CREATE POLICY creator_team_review ON public.stream_submissions FOR UPDATE TO authenticated USING (public.can_access_creator_studio()) WITH CHECK (public.can_access_creator_studio());
CREATE POLICY creator_team_content_read ON public.creator_content FOR SELECT TO authenticated USING (public.can_access_creator_studio());
CREATE POLICY creator_team_content_save ON public.creator_content FOR INSERT TO authenticated WITH CHECK (public.can_access_creator_studio());
CREATE OR REPLACE FUNCTION public.set_creator_access(target_user uuid, grant_access boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Site administrator required'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=target_user) THEN RAISE EXCEPTION 'Account not found'; END IF;
IF public.has_role(target_user,'admin') THEN RAISE EXCEPTION 'Administrator access cannot be changed here'; END IF;
IF grant_access THEN INSERT INTO public.user_roles(user_id,role) VALUES(target_user,'creator') ON CONFLICT(user_id,role) DO NOTHING;
ELSE DELETE FROM public.user_roles WHERE user_id=target_user AND role='creator'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_creator_access(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_creator_access(uuid,boolean) TO authenticated;