CREATE TABLE public.superlative_wins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL,
  season integer NOT NULL,
  week integer NOT NULL DEFAULT 0,
  scope text NOT NULL CHECK (scope IN ('week','season')),
  award_key text NOT NULL,
  title text NOT NULL,
  team_id uuid NOT NULL,
  user_id uuid,
  display text NOT NULL DEFAULT '',
  detail text,
  points integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, season, scope, week, award_key)
);
GRANT SELECT ON public.superlative_wins TO authenticated;
GRANT ALL ON public.superlative_wins TO service_role;
ALTER TABLE public.superlative_wins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read superlative wins" ON public.superlative_wins FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
CREATE INDEX superlative_wins_league_idx ON public.superlative_wins (league_id, season, week);

INSERT INTO public.badge_catalog (slug, name, description, tier, source, icon, goal, hint, sort_order, active) VALUES
 ('sp_boom','Boom Week','Won Boom of the Week on the Superlatives page.','common','fantasy','flame',1,'Beat your projection by the most in a week.',50,true),
 ('sp_high','High Score','Posted the top score of a week.','common','fantasy','zap',1,'Score the most points in a week.',51,true),
 ('sp_waiver','Waiver Wizard','Best waiver add of the week.','common','fantasy','plus',1,'Start a pickup who goes off.',52,true),
 ('sp_player','Player of the Week','Started the best single-player game of a week.','common','fantasy','star',1,'Start the week''s top performer.',53,true),
 ('sp_tactician','Tactician','Won Master Tactician for a full season.','epic','fantasy','medal',1,'Start the best lineup all season.',54,true),
 ('sp_clutch','Clutch','Won Clutch Gene for a full season.','epic','fantasy','shield',1,'Win the close ones all season.',55,true),
 ('sp_juggernaut','Juggernaut','Scored the most points over a full season.','epic','fantasy','trophy',1,'Lead the league in points.',56,true),
 ('sp_fleece','Fleece Artist','Won the Fleece Award for a full season.','epic','fantasy','swap',1,'Win your trades.',57,true)
ON CONFLICT (slug) DO NOTHING;