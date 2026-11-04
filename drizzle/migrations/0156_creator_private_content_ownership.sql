ALTER TABLE public.creator_content ADD COLUMN owner_id uuid DEFAULT auth.uid();
COMMENT ON COLUMN public.creator_content.owner_id IS 'Account owning a private saved creator draft; legacy unowned content remains administrator-only.';
DROP POLICY IF EXISTS creator_content_team_select ON public.creator_content;
DROP POLICY IF EXISTS creator_content_team_insert ON public.creator_content;
CREATE POLICY creator_content_owner_read ON public.creator_content FOR SELECT TO authenticated USING (public.can_access_creator_studio() AND (owner_id=auth.uid() OR public.has_role(auth.uid(),'admin')));
CREATE POLICY creator_content_owner_insert ON public.creator_content FOR INSERT TO authenticated WITH CHECK (public.can_access_creator_studio() AND owner_id=auth.uid());