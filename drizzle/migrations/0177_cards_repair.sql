-- Player Cards repair: claiming the free card failed with "Couldn't buy this card".
-- Re-runs the Player Cards setup from 0166 (every statement is safe to repeat:
-- IF NOT EXISTS tables/indexes, DROP+CREATE policies, CREATE OR REPLACE functions),
-- so any card table or function that never got created now exists, then tells the
-- API layer to reload its schema so card_buy / moment_claim can be found.


CREATE TABLE IF NOT EXISTS public.card_players (
  sport text NOT NULL,
  athlete_id text NOT NULL,
  name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  jersey text NOT NULL DEFAULT '',
  minted integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, athlete_id)
);

CREATE TABLE IF NOT EXISTS public.user_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  athlete_id text NOT NULL,
  mint integer NOT NULL,
  xp numeric(10,1) NOT NULL DEFAULT 0,
  games integer NOT NULL DEFAULT 0,
  best_score numeric(4,1) NOT NULL DEFAULT 0,
  best_game_id text NOT NULL DEFAULT '',
  best_game_date date,
  display_season text NOT NULL DEFAULT '',
  free boolean NOT NULL DEFAULT false,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sport, athlete_id),
  UNIQUE (sport, athlete_id, mint),
  FOREIGN KEY (sport, athlete_id) REFERENCES public.card_players(sport, athlete_id)
);
CREATE INDEX IF NOT EXISTS user_cards_athlete_idx ON public.user_cards (sport, athlete_id);
CREATE INDEX IF NOT EXISTS user_cards_recent_idx ON public.user_cards (acquired_at DESC);

CREATE TABLE IF NOT EXISTS public.card_xp_log (
  card_id uuid NOT NULL REFERENCES public.user_cards(id) ON DELETE CASCADE,
  external_game_id text NOT NULL,
  sport text NOT NULL,
  game_date date NOT NULL,
  season text NOT NULL DEFAULT '',
  bb_score numeric(4,1) NOT NULL DEFAULT 0,
  xp numeric(8,1) NOT NULL DEFAULT 0,
  boosts text[] NOT NULL DEFAULT '{}',
  milestone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, external_game_id)
);

CREATE TABLE IF NOT EXISTS public.card_moments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  external_game_id text NOT NULL,
  athlete_id text NOT NULL,
  athlete_name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  opponent_code text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  game_date date NOT NULL,
  season text NOT NULL DEFAULT '',
  rarity text NOT NULL CHECK (rarity IN ('highlight', 'signature', 'historic')),
  bb_score numeric(4,1) NOT NULL DEFAULT 0,
  headline text NOT NULL DEFAULT '',
  milestone text NOT NULL DEFAULT '',
  final_score text NOT NULL DEFAULT '',
  stat_line jsonb NOT NULL DEFAULT '{}'::jsonb,
  price integer NOT NULL CHECK (price > 0),
  copies integer NOT NULL DEFAULT 5 CHECK (copies > 0),
  claimed integer NOT NULL DEFAULT 0,
  opens_at timestamptz NOT NULL DEFAULT now(),
  owners_until timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, external_game_id, athlete_id)
);
CREATE INDEX IF NOT EXISTS card_moments_open_idx ON public.card_moments (closes_at DESC);
CREATE INDEX IF NOT EXISTS card_moments_athlete_idx ON public.card_moments (sport, athlete_id);

CREATE TABLE IF NOT EXISTS public.user_moments (
  moment_id uuid NOT NULL REFERENCES public.card_moments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  copy_no integer NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (moment_id, user_id),
  UNIQUE (moment_id, copy_no)
);
CREATE INDEX IF NOT EXISTS user_moments_user_idx ON public.user_moments (user_id);

-- One row per sport + game date once its Moment drops were decided, so a night is judged once.
CREATE TABLE IF NOT EXISTS public.card_drop_runs (
  sport text NOT NULL,
  game_date date NOT NULL,
  dropped integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, game_date)
);

CREATE TABLE IF NOT EXISTS public.card_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  locker_public boolean NOT NULL DEFAULT true,
  showcase uuid[] NOT NULL DEFAULT '{}',
  intro_seen_at timestamptz,
  free_card_used boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

/* ------------------------------------------------------------------ RLS */
ALTER TABLE public.card_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_xp_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_moments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_moments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_drop_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "card players are public" ON public.card_players;
CREATE POLICY "card players are public" ON public.card_players FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "moments are public" ON public.card_moments;
CREATE POLICY "moments are public" ON public.card_moments FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "own cards" ON public.user_cards;
CREATE POLICY "own cards" ON public.user_cards FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "own card xp" ON public.card_xp_log;
CREATE POLICY "own card xp" ON public.card_xp_log FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_cards c WHERE c.id = card_xp_log.card_id AND c.user_id = auth.uid()));

DROP POLICY IF EXISTS "own moments" ON public.user_moments;
CREATE POLICY "own moments" ON public.user_moments FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "own card settings" ON public.card_settings;
CREATE POLICY "own card settings" ON public.card_settings FOR SELECT TO authenticated USING (user_id = auth.uid());
-- card_drop_runs: no client policy (server only).

GRANT SELECT ON public.card_players, public.card_moments TO anon, authenticated;
GRANT SELECT ON public.user_cards, public.card_xp_log, public.user_moments, public.card_settings TO authenticated;
GRANT ALL ON public.card_players, public.user_cards, public.card_xp_log, public.card_moments,
  public.user_moments, public.card_drop_runs, public.card_settings TO service_role;

/* ------------------------------------------------------------ functions */

-- Buy a Player Card. Mint numbers are handed out under a row lock so two buyers never share one.
-- The first card an account ever buys is free.
CREATE OR REPLACE FUNCTION public.card_buy(
  _uid uuid, _sport text, _athlete text, _name text, _team text, _position text, _jersey text,
  _price integer, _season text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p card_players; s card_settings; use_free boolean := false; n integer; cid uuid; bal integer;
BEGIN
  IF _price <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
  IF EXISTS (SELECT 1 FROM user_cards WHERE user_id = _uid AND sport = _sport AND athlete_id = _athlete) THEN
    RAISE EXCEPTION 'ALREADY_OWNED';
  END IF;

  INSERT INTO card_players (sport, athlete_id, name, team_code, position, jersey)
  VALUES (_sport, _athlete, _name, _team, _position, _jersey)
  ON CONFLICT (sport, athlete_id) DO UPDATE SET
    name = CASE WHEN EXCLUDED.name <> '' THEN EXCLUDED.name ELSE card_players.name END,
    team_code = CASE WHEN EXCLUDED.team_code <> '' THEN EXCLUDED.team_code ELSE card_players.team_code END,
    position = CASE WHEN EXCLUDED.position <> '' THEN EXCLUDED.position ELSE card_players.position END,
    jersey = CASE WHEN EXCLUDED.jersey <> '' THEN EXCLUDED.jersey ELSE card_players.jersey END,
    updated_at = now();
  SELECT * INTO p FROM card_players WHERE sport = _sport AND athlete_id = _athlete FOR UPDATE;

  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;
  IF NOT s.free_card_used THEN
    use_free := true;
    UPDATE card_settings SET free_card_used = true, updated_at = now() WHERE user_id = _uid;
  ELSE
    PERFORM public.predict_spend(_uid, _price, 'card_buy', 'card', _sport || ':' || _athlete);
  END IF;

  n := p.minted + 1;
  UPDATE card_players SET minted = n WHERE sport = _sport AND athlete_id = _athlete;
  INSERT INTO user_cards (user_id, sport, athlete_id, mint, free, display_season)
  VALUES (_uid, _sport, _athlete, n, use_free, _season)
  RETURNING id INTO cid;

  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  RETURN jsonb_build_object('card_id', cid, 'mint', n, 'free', use_free, 'balance', COALESCE(bal, 0));
END $$;

-- Claim one copy of a Moment: inside the window, one per person, owners-only for the first hour,
-- accounts at least 7 days old. Copy numbers are handed out under a row lock.
CREATE OR REPLACE FUNCTION public.moment_claim(_uid uuid, _moment uuid, _min_account_days integer DEFAULT 7)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m card_moments; joined timestamptz; owns boolean; n integer; bal integer;
BEGIN
  SELECT * INTO m FROM card_moments WHERE id = _moment FOR UPDATE;
  IF m.id IS NULL THEN RAISE EXCEPTION 'NO_MOMENT'; END IF;
  IF now() < m.opens_at THEN RAISE EXCEPTION 'NOT_OPEN'; END IF;
  IF now() >= m.closes_at THEN RAISE EXCEPTION 'CLOSED'; END IF;
  IF m.claimed >= m.copies THEN RAISE EXCEPTION 'SOLD_OUT'; END IF;
  IF EXISTS (SELECT 1 FROM user_moments WHERE moment_id = _moment AND user_id = _uid) THEN
    RAISE EXCEPTION 'ALREADY_CLAIMED';
  END IF;
  SELECT created_at INTO joined FROM auth.users WHERE id = _uid;
  IF joined IS NULL OR joined > now() - make_interval(days => _min_account_days) THEN
    RAISE EXCEPTION 'ACCOUNT_TOO_NEW';
  END IF;
  owns := EXISTS (SELECT 1 FROM user_cards WHERE user_id = _uid AND sport = m.sport AND athlete_id = m.athlete_id);
  IF now() < m.owners_until AND NOT owns THEN RAISE EXCEPTION 'OWNERS_ONLY'; END IF;

  PERFORM public.predict_spend(_uid, m.price, 'moment_claim', 'moment', _moment::text);
  n := m.claimed + 1;
  UPDATE card_moments SET claimed = n WHERE id = _moment;
  INSERT INTO user_moments (moment_id, user_id, copy_no) VALUES (_moment, _uid, n);

  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  RETURN jsonb_build_object('copy_no', n, 'copies', m.copies, 'balance', COALESCE(bal, 0));
END $$;

-- Add game XP to cards. Each (card, game) is applied once, so repeated runs are safe.
-- _rows: [{card_id, game_id, sport, game_date, season, bb_score, xp, boosts[], milestone}]
CREATE OR REPLACE FUNCTION public.card_log_xp(_rows jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb; applied jsonb := '[]'::jsonb; prev_xp numeric; inserted integer;
BEGIN
  FOR r IN SELECT * FROM jsonb_array_elements(COALESCE(_rows, '[]'::jsonb)) LOOP
    INSERT INTO card_xp_log (card_id, external_game_id, sport, game_date, season, bb_score, xp, boosts, milestone)
    VALUES (
      (r->>'card_id')::uuid, r->>'game_id', r->>'sport', (r->>'game_date')::date, COALESCE(r->>'season', ''),
      COALESCE((r->>'bb_score')::numeric, 0), GREATEST(0, COALESCE((r->>'xp')::numeric, 0)),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(r->'boosts')), '{}'), COALESCE(r->>'milestone', ''))
    ON CONFLICT (card_id, external_game_id) DO NOTHING;
    GET DIAGNOSTICS inserted = ROW_COUNT;
    IF inserted = 0 THEN CONTINUE; END IF;

    SELECT xp INTO prev_xp FROM user_cards WHERE id = (r->>'card_id')::uuid FOR UPDATE;
    UPDATE user_cards SET
      xp = xp + GREATEST(0, COALESCE((r->>'xp')::numeric, 0)),
      games = games + 1,
      best_score = GREATEST(best_score, COALESCE((r->>'bb_score')::numeric, 0)),
      best_game_id = CASE WHEN COALESCE((r->>'bb_score')::numeric, 0) > best_score THEN r->>'game_id' ELSE best_game_id END,
      best_game_date = CASE WHEN COALESCE((r->>'bb_score')::numeric, 0) > best_score THEN (r->>'game_date')::date ELSE best_game_date END
    WHERE id = (r->>'card_id')::uuid;
    applied := applied || jsonb_build_object('card_id', r->>'card_id', 'before', prev_xp,
      'after', prev_xp + GREATEST(0, COALESCE((r->>'xp')::numeric, 0)));
  END LOOP;
  RETURN applied;
END $$;

REVOKE ALL ON FUNCTION public.card_buy(uuid, text, text, text, text, text, text, integer, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.moment_claim(uuid, uuid, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.card_log_xp(jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_buy(uuid, text, text, text, text, text, text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.moment_claim(uuid, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_log_xp(jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
