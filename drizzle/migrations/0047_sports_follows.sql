CREATE TABLE public.sports_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('player','team')),
  sport text NOT NULL,
  ref_id text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  logo text NOT NULL DEFAULT '',
  alerts jsonb NOT NULL DEFAULT '{"games":true,"scoring":true,"final":true,"news":true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, sport, ref_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sports_follows TO authenticated;
GRANT ALL ON public.sports_follows TO service_role;

ALTER TABLE public.sports_follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own follows select" ON public.sports_follows
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own follows insert" ON public.sports_follows
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own follows update" ON public.sports_follows
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own follows delete" ON public.sports_follows
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE INDEX sports_follows_lookup_idx ON public.sports_follows (kind, sport, ref_id);

CREATE TRIGGER sports_follows_updated_at
  BEFORE UPDATE ON public.sports_follows
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();