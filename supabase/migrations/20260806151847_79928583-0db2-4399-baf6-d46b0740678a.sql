ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS dues_status text NOT NULL DEFAULT 'unpaid';

ALTER TABLE public.teams
  ADD CONSTRAINT teams_dues_status_check CHECK (dues_status IN ('paid','unpaid','commish'));

CREATE TABLE public.news_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.news_posts TO service_role;
ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.rules_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.rules_sections TO service_role;
ALTER TABLE public.rules_sections ENABLE ROW LEVEL SECURITY;

INSERT INTO public.rules_sections (title, body, sort_order) VALUES
  ('League Format', E'12 teams, head-to-head, standard redraft.\n16-round snake draft to start the season.', 1),
  ('Entry Fee & Payouts', E'$10 per team, due before the draft.\nPayouts: 1st place and regular season points leader.', 2),
  ('Draft Pick Trading', E'Draft picks for the upcoming draft may be traded until the draft begins.\nAll pick trades must be logged in the Trade Center and approved by the commissioner.', 3),
  ('Trades', E'Trades are proposed in the Trade Center and take effect once the commissioner approves them.\nNo collusion. The commissioner may veto obviously lopsided deals.', 4);

INSERT INTO public.news_posts (title, body, pinned) VALUES
  ('Welcome to League HQ', 'Rosters, draft picks, power rankings and trades all live here. Check back for weekly updates.', true);