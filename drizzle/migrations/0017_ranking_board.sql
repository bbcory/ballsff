CREATE TABLE public.ranking_board_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL UNIQUE REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  overall_rank integer NOT NULL,
  position text NOT NULL DEFAULT '',
  position_rank integer NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  prev_overall_rank integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ranking_board_entries_overall_idx ON public.ranking_board_entries (overall_rank);
CREATE INDEX ranking_board_entries_position_idx ON public.ranking_board_entries (position, position_rank);

GRANT SELECT ON public.ranking_board_entries TO authenticated;
GRANT ALL ON public.ranking_board_entries TO service_role;

ALTER TABLE public.ranking_board_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ranking board readable by signed-in users"
  ON public.ranking_board_entries FOR SELECT TO authenticated USING (true);

ALTER TABLE public.positional_ranking_editions
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT false;