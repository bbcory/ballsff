CREATE TABLE public.app_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT '',
  bullets text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','unpublished')),
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_updates TO authenticated;
GRANT ALL ON public.app_updates TO service_role;
ALTER TABLE public.app_updates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in read published updates" ON public.app_updates FOR SELECT TO authenticated
  USING (status = 'published' OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage updates" ON public.app_updates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.app_update_reads (
  user_id uuid NOT NULL,
  update_id uuid NOT NULL REFERENCES public.app_updates(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, update_id)
);
GRANT SELECT, INSERT ON public.app_update_reads TO authenticated;
GRANT ALL ON public.app_update_reads TO service_role;
ALTER TABLE public.app_update_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own reads select" ON public.app_update_reads FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own reads insert" ON public.app_update_reads FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());