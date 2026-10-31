CREATE TABLE public.draft_order_reveals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'draft' CHECK (kind IN ('draft','rookie')),
  method text NOT NULL DEFAULT 'equal',
  entries jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX draft_order_reveals_league_idx ON public.draft_order_reveals(league_id, created_at DESC);
GRANT SELECT ON public.draft_order_reveals TO authenticated;
GRANT ALL ON public.draft_order_reveals TO service_role;
ALTER TABLE public.draft_order_reveals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read reveals" ON public.draft_order_reveals FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));