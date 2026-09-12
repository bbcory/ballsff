CREATE TABLE public.badge_definitions (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'trophy',
  color TEXT NOT NULL DEFAULT 'amber',
  tier TEXT NOT NULL DEFAULT 'legacy',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.badge_definitions TO anon, authenticated;
GRANT ALL ON public.badge_definitions TO service_role;
ALTER TABLE public.badge_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view badge definitions" ON public.badge_definitions FOR SELECT USING (true);

CREATE TABLE public.team_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  badge_slug TEXT NOT NULL REFERENCES public.badge_definitions(slug) ON DELETE CASCADE,
  season INTEGER,
  note TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (team_id, badge_slug, season)
);
GRANT SELECT ON public.team_badges TO anon, authenticated;
GRANT ALL ON public.team_badges TO service_role;
ALTER TABLE public.team_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view team badges" ON public.team_badges FOR SELECT USING (true);

CREATE TABLE public.weekly_awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season INTEGER NOT NULL,
  week INTEGER NOT NULL,
  kind TEXT NOT NULL,
  espn_team_id INTEGER,
  team_name TEXT NOT NULL DEFAULT '',
  value NUMERIC NOT NULL DEFAULT 0,
  detail TEXT NOT NULL DEFAULT '',
  is_override BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (season, week, kind)
);
GRANT SELECT ON public.weekly_awards TO anon, authenticated;
GRANT ALL ON public.weekly_awards TO service_role;
ALTER TABLE public.weekly_awards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view weekly awards" ON public.weekly_awards FOR SELECT USING (true);

INSERT INTO public.badge_definitions (slug, name, description, icon, color, tier, sort_order) VALUES
  ('champion', 'Champion', 'Won the league title.', 'trophy', 'amber', 'legacy', 1),
  ('runner_up', 'Runner-Up', 'Lost in the championship game.', 'medal', 'slate', 'legacy', 2),
  ('points_crown', 'Points Crown', 'Most total points scored in a season.', 'flame', 'orange', 'season', 3),
  ('regular_season', 'Regular Season Banner', 'Best regular season record.', 'shield', 'sky', 'season', 4),
  ('scoreboard_king', 'Scoreboard King', 'Three or more weekly high scores in one season.', 'crown', 'emerald', 'earned', 5),
  ('sledgehammer', 'Sledgehammer', 'Three or more weekly blowout wins in one season.', 'hammer', 'violet', 'earned', 6),
  ('toilet_seat', 'Toilet Seat', 'Three or more weekly low scores in one season.', 'toilet', 'rose', 'earned', 7),
  ('last_place', 'Toilet Bowl', 'Finished dead last.', 'toilet', 'rose', 'season', 8);

INSERT INTO public.team_badges (team_id, badge_slug, season, note, source)
VALUES ('0cf7f694-1990-4c5a-b795-a9b987e52c4a', 'champion', 2023, 'Inaugural season champion', 'manual');