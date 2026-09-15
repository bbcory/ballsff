CREATE TABLE IF NOT EXISTS public.player_watchlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, user_id, player_id)
);

CREATE INDEX IF NOT EXISTS player_watchlist_league_user_idx ON public.player_watchlist (league_id, user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.player_watchlist TO authenticated;
GRANT ALL ON public.player_watchlist TO service_role;

ALTER TABLE public.player_watchlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "watchlist owner read" ON public.player_watchlist
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "watchlist owner insert" ON public.player_watchlist
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.is_league_member(league_id, auth.uid()));
CREATE POLICY "watchlist owner update" ON public.player_watchlist
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "watchlist owner delete" ON public.player_watchlist
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.roster_spots ADD COLUMN IF NOT EXISTS trade_block boolean NOT NULL DEFAULT false;