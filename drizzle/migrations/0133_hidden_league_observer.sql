ALTER TABLE public.league_members ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.league_members.hidden IS 'Site-admin granted read-only observer (audit account); excluded from member lists and notifications.';

CREATE OR REPLACE FUNCTION public.is_hidden_observer(_league_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.league_members m
    WHERE m.league_id = _league_id AND m.user_id = _user_id AND m.hidden AND m.status = 'active')
$$;

DROP POLICY IF EXISTS "members read roster of members" ON public.league_members;
CREATE POLICY "members read roster of members" ON public.league_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (NOT hidden AND public.is_league_member(league_id, auth.uid())));

CREATE POLICY "observers cannot post chat" ON public.chat_messages AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (league_id IS NULL OR NOT public.is_hidden_observer(league_id, auth.uid()));
CREATE POLICY "observers cannot react" ON public.chat_reactions AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT EXISTS (SELECT 1 FROM public.chat_messages m WHERE m.id = message_id AND m.league_id IS NOT NULL AND public.is_hidden_observer(m.league_id, auth.uid())));