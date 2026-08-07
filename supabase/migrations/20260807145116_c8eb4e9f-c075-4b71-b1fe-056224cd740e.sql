CREATE TABLE public.mock_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key text NOT NULL,
  owner_name text NOT NULL DEFAULT '',
  espn_team_id integer,
  title text NOT NULL DEFAULT '',
  slot integer NOT NULL,
  rounds integer NOT NULL DEFAULT 16,
  team_count integer NOT NULL DEFAULT 12,
  picks jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.mock_drafts TO service_role;

ALTER TABLE public.mock_drafts ENABLE ROW LEVEL SECURITY;

CREATE INDEX mock_drafts_owner_key_idx ON public.mock_drafts (owner_key, created_at DESC);