
CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  abbrev text NOT NULL,
  owner_name text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.teams TO service_role;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.roster_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  name text NOT NULL,
  position text NOT NULL DEFAULT '',
  nfl_team text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.roster_players TO service_role;
ALTER TABLE public.roster_players ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.draft_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year int NOT NULL,
  round int NOT NULL,
  original_team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  current_team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (year, round, original_team_id)
);
GRANT ALL ON public.draft_picks TO service_role;
ALTER TABLE public.draft_picks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.power_ranking_weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season int NOT NULL,
  week int NOT NULL,
  intro text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, week)
);
GRANT ALL ON public.power_ranking_weeks TO service_role;
ALTER TABLE public.power_ranking_weeks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.power_ranking_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_id uuid NOT NULL REFERENCES public.power_ranking_weeks(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  rank int NOT NULL,
  note text NOT NULL DEFAULT '',
  UNIQUE (week_id, team_id)
);
GRANT ALL ON public.power_ranking_entries TO service_role;
ALTER TABLE public.power_ranking_entries ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'pending',
  proposed_by text NOT NULL DEFAULT '',
  team_a_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  team_b_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
GRANT ALL ON public.trades TO service_role;
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.trade_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id uuid NOT NULL REFERENCES public.trades(id) ON DELETE CASCADE,
  kind text NOT NULL,
  player_id uuid REFERENCES public.roster_players(id) ON DELETE SET NULL,
  pick_id uuid REFERENCES public.draft_picks(id) ON DELETE SET NULL,
  label text NOT NULL DEFAULT '',
  from_team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  to_team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE
);
GRANT ALL ON public.trade_items TO service_role;
ALTER TABLE public.trade_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.history_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  season_year int,
  category text NOT NULL DEFAULT 'Moment',
  body text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.history_entries TO service_role;
ALTER TABLE public.history_entries ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.player_rankings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rank int NOT NULL,
  name text NOT NULL,
  position text NOT NULL DEFAULT '',
  nfl_team text NOT NULL DEFAULT '',
  tier text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.player_rankings TO service_role;
ALTER TABLE public.player_rankings ENABLE ROW LEVEL SECURITY;

INSERT INTO public.teams (name, abbrev, owner_name, sort_order) VALUES
  ('Team 1','T1','',1),('Team 2','T2','',2),('Team 3','T3','',3),
  ('Team 4','T4','',4),('Team 5','T5','',5),('Team 6','T6','',6),
  ('Team 7','T7','',7),('Team 8','T8','',8),('Team 9','T9','',9),
  ('Team 10','T10','',10),('Team 11','T11','',11),('Team 12','T12','',12);

INSERT INTO public.draft_picks (year, round, original_team_id, current_team_id)
SELECT y.year, r.round, t.id, t.id
FROM public.teams t
CROSS JOIN (VALUES (2026),(2027),(2028)) AS y(year)
CROSS JOIN (VALUES (1),(2),(3),(4),(5)) AS r(round);
