CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  competition text NOT NULL DEFAULT '',
  game_id text,
  home_team text NOT NULL,
  away_team text NOT NULL,
  home_code text NOT NULL DEFAULT '',
  away_code text NOT NULL DEFAULT '',
  home_logo text NOT NULL DEFAULT '',
  away_logo text NOT NULL DEFAULT '',
  home_color text NOT NULL DEFAULT '',
  away_color text NOT NULL DEFAULT '',
  home_score integer,
  away_score integer,
  status text NOT NULL DEFAULT 'post',
  side text NOT NULL DEFAULT 'neutral' CHECK (side IN ('home','away','neutral')),
  game_date date NOT NULL,
  venue text NOT NULL DEFAULT '',
  seat text,
  note text CHECK (note IS NULL OR char_length(note) <= 280),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX attendance_user_game_uq ON public.attendance (user_id, sport, game_id) WHERE game_id IS NOT NULL;
CREATE UNIQUE INDEX attendance_user_manual_uq ON public.attendance (user_id, game_date, lower(home_team), lower(away_team)) WHERE game_id IS NULL;
CREATE INDEX attendance_user_date_idx ON public.attendance (user_id, game_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
GRANT ALL ON public.attendance TO service_role;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own attendance select" ON public.attendance FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own attendance insert" ON public.attendance FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own attendance update" ON public.attendance FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own attendance delete" ON public.attendance FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE TRIGGER attendance_updated_at BEFORE UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();