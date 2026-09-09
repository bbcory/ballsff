CREATE TABLE public.positional_ranking_editions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  season integer NOT NULL,
  label text NOT NULL DEFAULT '',
  intro text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.positional_ranking_entries (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  edition_id uuid NOT NULL REFERENCES public.positional_ranking_editions(id) ON DELETE CASCADE,
  position_group text NOT NULL,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  rank integer NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX positional_ranking_entries_edition_idx ON public.positional_ranking_entries (edition_id, position_group, rank);

GRANT ALL ON public.positional_ranking_editions TO service_role;
GRANT ALL ON public.positional_ranking_entries TO service_role;

ALTER TABLE public.positional_ranking_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positional_ranking_entries ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_positional_ranking_editions_updated_at
BEFORE UPDATE ON public.positional_ranking_editions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();