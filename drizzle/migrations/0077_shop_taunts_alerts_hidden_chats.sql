ALTER TABLE public.shop_items ADD COLUMN IF NOT EXISTS rarity text NOT NULL DEFAULT 'common';
ALTER TABLE public.shop_items ADD COLUMN IF NOT EXISTS is_new boolean NOT NULL DEFAULT false;
ALTER TABLE public.dm_participants ADD COLUMN IF NOT EXISTS hidden_at timestamptz;

CREATE TABLE public.user_taunts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  target_user_id uuid,
  item_id text NOT NULL,
  context text NOT NULL DEFAULT 'matchup',
  week integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_taunts TO authenticated;
GRANT ALL ON public.user_taunts TO service_role;
ALTER TABLE public.user_taunts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "League members read taunts" ON public.user_taunts FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE INDEX user_taunts_league_idx ON public.user_taunts(league_id, created_at DESC);
CREATE INDEX user_taunts_sender_idx ON public.user_taunts(sender_id, created_at DESC);

CREATE TABLE public.game_alert_prefs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sport text NOT NULL,
  external_game_id text NOT NULL,
  events text[] NOT NULL DEFAULT '{}',
  team_code text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sport, external_game_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_alert_prefs TO authenticated;
GRANT ALL ON public.game_alert_prefs TO service_role;
ALTER TABLE public.game_alert_prefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own alert prefs" ON public.game_alert_prefs FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);