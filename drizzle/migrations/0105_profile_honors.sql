CREATE TABLE public.profile_honors (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  honor_key text NOT NULL CHECK (honor_key IN ('day-one','test-pilot','cornerstone','playmaker','above-and-beyond')),
  granted_by uuid NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  citation text NOT NULL DEFAULT '' CHECK (char_length(citation) <= 240),
  revoked_at timestamptz,
  PRIMARY KEY (user_id, honor_key)
);
COMMENT ON TABLE public.profile_honors IS 'Cosmetic, manually awarded member honors. Separate from achievement badges and permissions.';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_honors TO authenticated;
GRANT ALL ON public.profile_honors TO service_role;
ALTER TABLE public.profile_honors ENABLE ROW LEVEL SECURITY;
CREATE POLICY honors_member_read ON public.profile_honors FOR SELECT TO authenticated USING (revoked_at IS NULL OR user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY honors_admin_insert ON public.profile_honors FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND granted_by = auth.uid());
CREATE POLICY honors_admin_update ON public.profile_honors FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin') AND granted_by = auth.uid());
CREATE POLICY honors_admin_delete ON public.profile_honors FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));