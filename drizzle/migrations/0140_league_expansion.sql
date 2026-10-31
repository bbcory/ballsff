CREATE TABLE public.league_expansions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  status text NOT NULL DEFAULT 'protect',
  new_team_ids uuid[] NOT NULL DEFAULT '{}',
  protect_count integer NOT NULL DEFAULT 8,
  max_loss integer NOT NULL DEFAULT 1,
  rounds integer NOT NULL DEFAULT 10,
  rookie_entry text NOT NULL DEFAULT 'lottery',
  pick_order jsonb NOT NULL DEFAULT '[]'::jsonb,
  current_pick integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX league_expansions_one_active ON public.league_expansions(league_id) WHERE status IN ('protect','draft');
GRANT SELECT ON public.league_expansions TO authenticated;
GRANT ALL ON public.league_expansions TO service_role;
ALTER TABLE public.league_expansions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read expansions" ON public.league_expansions FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE public.expansion_protections (
  expansion_id uuid NOT NULL REFERENCES public.league_expansions(id) ON DELETE CASCADE,
  team_id uuid NOT NULL,
  player_ids uuid[] NOT NULL DEFAULT '{}',
  auto_filled boolean NOT NULL DEFAULT false,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (expansion_id, team_id)
);
GRANT ALL ON public.expansion_protections TO service_role;
ALTER TABLE public.expansion_protections ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.expansion_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expansion_id uuid NOT NULL REFERENCES public.league_expansions(id) ON DELETE CASCADE,
  pick_no integer NOT NULL,
  team_id uuid NOT NULL,
  from_team_id uuid NOT NULL,
  player_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (expansion_id, pick_no),
  UNIQUE (expansion_id, player_id)
);
GRANT SELECT ON public.expansion_picks TO authenticated;
GRANT ALL ON public.expansion_picks TO service_role;
ALTER TABLE public.expansion_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read expansion picks" ON public.expansion_picks FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.league_expansions e WHERE e.id = expansion_id AND public.is_league_member(e.league_id, auth.uid())));