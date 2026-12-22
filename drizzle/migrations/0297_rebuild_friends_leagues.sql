/* Leagues with friends (Rebuild, basketball, limited access). A league row holds the whole
   franchise save, packed; a seat row is one person's team and the things only he sees (his
   inbox, offers and scouting); a trade row is an offer from one person to another. All reads
   of the save and all writes go through server functions (lib/rebuild-friends.functions.ts)
   with the service role: the server runs every sim and checks every move. */
CREATE TABLE IF NOT EXISTS public.rebuild_leagues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  sport text NOT NULL DEFAULT 'nba' CHECK (sport IN ('nba')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  host uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  host_team integer NOT NULL CHECK (host_team BETWEEN 0 AND 39),
  rev integer NOT NULL DEFAULT 1,
  info jsonb NOT NULL DEFAULT '{}'::jsonb,
  save text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rebuild_leagues_host_idx ON public.rebuild_leagues (host);

CREATE TABLE IF NOT EXISTS public.rebuild_league_seats (
  league_id uuid NOT NULL REFERENCES public.rebuild_leagues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  team integer NOT NULL CHECK (team BETWEEN 0 AND 39),
  ready boolean NOT NULL DEFAULT false,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, user_id),
  UNIQUE (league_id, team)
);
CREATE INDEX IF NOT EXISTS rebuild_league_seats_user_idx ON public.rebuild_league_seats (user_id);

CREATE TABLE IF NOT EXISTS public.rebuild_league_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.rebuild_leagues(id) ON DELETE CASCADE,
  from_team integer NOT NULL CHECK (from_team BETWEEN 0 AND 39),
  to_team integer NOT NULL CHECK (to_team BETWEEN 0 AND 39),
  deal jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rebuild_league_trades_league_idx ON public.rebuild_league_trades (league_id, created_at DESC);

ALTER TABLE public.rebuild_leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rebuild_league_seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rebuild_league_trades ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rebuild_leagues FROM anon, authenticated;
REVOKE ALL ON public.rebuild_league_seats FROM anon, authenticated;
REVOKE ALL ON public.rebuild_league_trades FROM anon, authenticated;
GRANT SELECT (id, code, sport, name, host, host_team, rev, info, created_at, updated_at) ON public.rebuild_leagues TO authenticated;
GRANT SELECT ON public.rebuild_league_seats TO authenticated;
GRANT SELECT ON public.rebuild_league_trades TO authenticated;
GRANT ALL ON public.rebuild_leagues TO service_role;
GRANT ALL ON public.rebuild_league_seats TO service_role;
GRANT ALL ON public.rebuild_league_trades TO service_role;

DROP POLICY IF EXISTS "People read their own seat" ON public.rebuild_league_seats;
CREATE POLICY "People read their own seat" ON public.rebuild_league_seats FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Members read their league" ON public.rebuild_leagues;
CREATE POLICY "Members read their league" ON public.rebuild_leagues FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rebuild_league_seats s WHERE s.league_id = rebuild_leagues.id AND s.user_id = auth.uid()));
DROP POLICY IF EXISTS "The two teams read their trade offers" ON public.rebuild_league_trades;
CREATE POLICY "The two teams read their trade offers" ON public.rebuild_league_trades FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rebuild_league_seats s WHERE s.league_id = rebuild_league_trades.league_id AND s.user_id = auth.uid() AND s.team IN (rebuild_league_trades.from_team, rebuild_league_trades.to_team)));

/* Store a league and everyone's seat together, only if nobody else changed it first.
   p_seats is {"<team>": seat}. p_join adds a person ({"user","team"}); p_drop removes the team's. */
CREATE OR REPLACE FUNCTION public.rebuild_league_write(p_id uuid, p_rev integer, p_save text, p_info jsonb, p_seats jsonb, p_unready boolean, p_join jsonb DEFAULT NULL, p_drop integer DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_rev integer;
BEGIN
  UPDATE public.rebuild_leagues SET save = p_save, info = p_info, rev = rev + 1, updated_at = now()
  WHERE id = p_id AND rev = p_rev
  RETURNING rev INTO next_rev;
  IF next_rev IS NULL THEN
    RETURN NULL;
  END IF;
  IF p_drop IS NOT NULL THEN
    DELETE FROM public.rebuild_league_seats WHERE league_id = p_id AND team = p_drop;
    DELETE FROM public.rebuild_league_trades WHERE league_id = p_id AND (from_team = p_drop OR to_team = p_drop);
  END IF;
  IF p_join IS NOT NULL THEN
    INSERT INTO public.rebuild_league_seats (league_id, user_id, team)
    VALUES (p_id, (p_join ->> 'user')::uuid, (p_join ->> 'team')::integer);
  END IF;
  UPDATE public.rebuild_league_seats s
  SET state = p_seats -> (s.team::text), ready = CASE WHEN p_unready THEN false ELSE s.ready END
  WHERE s.league_id = p_id AND p_seats ? (s.team::text);
  RETURN next_rev;
END;
$$;
REVOKE ALL ON FUNCTION public.rebuild_league_write(uuid, integer, text, jsonb, jsonb, boolean, jsonb, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_league_write(uuid, integer, text, jsonb, jsonb, boolean, jsonb, integer) TO service_role;
