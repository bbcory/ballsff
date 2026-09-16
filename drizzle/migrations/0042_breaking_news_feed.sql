CREATE TABLE public.news_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL,
  external_id text NOT NULL,
  headline text NOT NULL,
  summary text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  severity text NOT NULL DEFAULT 'news',
  player_ids uuid[] NOT NULL DEFAULT '{}',
  published_at timestamptz NOT NULL DEFAULT now(),
  notified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, external_id)
);

CREATE INDEX news_items_published_idx ON public.news_items (published_at DESC);
CREATE INDEX news_items_players_idx ON public.news_items USING gin (player_ids);

GRANT SELECT ON public.news_items TO anon;
GRANT SELECT ON public.news_items TO authenticated;
GRANT ALL ON public.news_items TO service_role;
ALTER TABLE public.news_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "news is public" ON public.news_items FOR SELECT USING (true);

CREATE TABLE public.player_news_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, player_id)
);

CREATE INDEX player_news_follows_player_idx ON public.player_news_follows (player_id);

GRANT SELECT, INSERT, DELETE ON public.player_news_follows TO authenticated;
GRANT ALL ON public.player_news_follows TO service_role;
ALTER TABLE public.player_news_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own follows read" ON public.player_news_follows FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own follows insert" ON public.player_news_follows FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own follows delete" ON public.player_news_follows FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.news_sync_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  fetched_at timestamptz NOT NULL DEFAULT to_timestamp(0)
);
INSERT INTO public.news_sync_state (id) VALUES (true) ON CONFLICT DO NOTHING;

GRANT ALL ON public.news_sync_state TO service_role;
ALTER TABLE public.news_sync_state ENABLE ROW LEVEL SECURITY;
