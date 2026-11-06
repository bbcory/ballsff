-- Cards: make sure every card table, column and function exists.
-- Why: 0166_player_cards was added to the journal with an earlier timestamp than
-- migrations that had already been applied (0167/0168 were committed first), and
-- the migrator skips any migration older than the newest one it has run — so the
-- card setup never ran. This file repeats 0177 (Player Cards) and 0179 (packs)
-- with the newest timestamp. Every statement is safe to run again.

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



/* ------------------------------------------------------------------ sets */
CREATE TABLE IF NOT EXISTS public.card_sets (
  id text PRIMARY KEY,
  number integer NOT NULL,
  name text NOT NULL,
  design text NOT NULL CHECK (design IN ('pinstripe', 'rings', 'circuit', 'monolith', 'halo', 'wave')),
  color text NOT NULL DEFAULT '#d4a32a' CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  tagline text NOT NULL DEFAULT '',
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  approved boolean NOT NULL DEFAULT false,
  legacy boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS card_sets_window_idx ON public.card_sets (starts_on, ends_on);

INSERT INTO public.card_sets (id, number, name, design, color, tagline, starts_on, ends_on, approved, legacy) VALUES
  ('founders', 0, 'Founders', 'halo', '#f5cd57', 'Moment Cards claimed before packs. Never printed again.', '2026-09-01', '2026-11-05', true, true),
  ('genesis', 1, 'Genesis', 'pinstripe', '#ff7a1a', 'Where it starts. Light breaking out from behind the number.', '2026-11-06', '2026-11-19', true, false),
  ('meridian', 2, 'Meridian', 'rings', '#8a6bff', 'The number in orbit.', '2026-11-20', '2026-12-03', true, false),
  ('circuit', 3, 'Circuit', 'circuit', '#22d3ee', 'Neon over the grid.', '2026-12-04', '2026-12-17', true, false),
  ('monolith', 4, 'Monolith', 'monolith', '#c9a26b', 'Carved in stone.', '2026-12-18', '2026-12-31', true, false),
  ('halo', 5, 'Halo', 'halo', '#7dd3fc', 'Light through glass.', '2027-01-01', '2027-01-14', true, false),
  ('tide', 6, 'Tide', 'wave', '#2dd4bf', 'The wave doesn''t stop.', '2027-01-15', '2027-01-28', true, false)
ON CONFLICT (id) DO NOTHING;

/* ---------------------------------------------------------------- prints */
-- One row per set + sport + game + player + finish. Gold has 50 copies, Moment 10
-- (serials 1–5 claimed, 6–10 from packs); Standard and Foil are unlimited.
CREATE TABLE IF NOT EXISTS public.set_prints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  set_id text NOT NULL REFERENCES public.card_sets(id),
  sport text NOT NULL,
  external_game_id text NOT NULL,
  athlete_id text NOT NULL,
  finish text NOT NULL CHECK (finish IN ('standard', 'foil', 'gold', 'moment')),
  athlete_name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  opponent_code text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  jersey text NOT NULL DEFAULT '',
  team_color text NOT NULL DEFAULT '',
  game_date date NOT NULL,
  final_score text NOT NULL DEFAULT '',
  stat_line jsonb NOT NULL DEFAULT '{}'::jsonb,
  bb_score numeric(4,1) NOT NULL DEFAULT 0,
  playoff boolean NOT NULL DEFAULT false,
  primetime boolean NOT NULL DEFAULT false,
  moment_id uuid REFERENCES public.card_moments(id) ON DELETE SET NULL,
  print_run integer,
  pulled integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (set_id, sport, external_game_id, athlete_id, finish)
);
CREATE INDEX IF NOT EXISTS set_prints_athlete_idx ON public.set_prints (sport, athlete_id);

CREATE TABLE IF NOT EXISTS public.user_set_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  print_id uuid NOT NULL REFERENCES public.set_prints(id) ON DELETE CASCADE,
  serial integer,
  source text NOT NULL DEFAULT 'pack' CHECK (source IN ('pack', 'craft', 'claim', 'founders')),
  acquired_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, print_id)
);
CREATE INDEX IF NOT EXISTS user_set_cards_user_idx ON public.user_set_cards (user_id);

/* ----------------------------------------------------------------- packs */
CREATE TABLE IF NOT EXISTS public.pack_opens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  set_id text NOT NULL REFERENCES public.card_sets(id),
  day date NOT NULL,
  free boolean NOT NULL DEFAULT false,
  price integer NOT NULL DEFAULT 0,
  results jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pack_opens_user_day_idx ON public.pack_opens (user_id, day);
CREATE INDEX IF NOT EXISTS pack_opens_recent_idx ON public.pack_opens (created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_multipliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  stat text NOT NULL,
  finish text NOT NULL CHECK (finish IN ('standard', 'foil', 'gold')),
  strength numeric(4,2) NOT NULL CHECK (strength > 1),
  status text NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'applied', 'used')),
  card_id uuid REFERENCES public.user_cards(id) ON DELETE SET NULL,
  applied_at timestamptz,
  used_game_id text NOT NULL DEFAULT '',
  bonus_xp numeric(8,1) NOT NULL DEFAULT 0,
  pack_id uuid REFERENCES public.pack_opens(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_multipliers_user_idx ON public.user_multipliers (user_id, status);
CREATE INDEX IF NOT EXISTS user_multipliers_card_idx ON public.user_multipliers (card_id) WHERE status = 'applied';

ALTER TABLE public.card_settings ADD COLUMN IF NOT EXISTS packs_since_foil integer NOT NULL DEFAULT 0;
ALTER TABLE public.card_settings ADD COLUMN IF NOT EXISTS packs_since_gold integer NOT NULL DEFAULT 0;
ALTER TABLE public.card_settings ADD COLUMN IF NOT EXISTS set_points integer NOT NULL DEFAULT 0;

ALTER TABLE public.card_moments ADD COLUMN IF NOT EXISTS pack_copies integer NOT NULL DEFAULT 5;
ALTER TABLE public.card_moments ADD COLUMN IF NOT EXISTS pack_pulled integer NOT NULL DEFAULT 0;

/* ------------------------------------------------------------------- RLS */
ALTER TABLE public.card_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.set_prints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_set_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pack_opens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_multipliers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "approved sets are public" ON public.card_sets;
CREATE POLICY "approved sets are public" ON public.card_sets FOR SELECT TO anon, authenticated USING (approved);
DROP POLICY IF EXISTS "prints are public" ON public.set_prints;
CREATE POLICY "prints are public" ON public.set_prints FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "own set cards" ON public.user_set_cards;
CREATE POLICY "own set cards" ON public.user_set_cards FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "own pack opens" ON public.pack_opens;
CREATE POLICY "own pack opens" ON public.pack_opens FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "own multipliers" ON public.user_multipliers;
CREATE POLICY "own multipliers" ON public.user_multipliers FOR SELECT TO authenticated USING (user_id = auth.uid());

GRANT SELECT ON public.card_sets, public.set_prints TO anon, authenticated;
GRANT SELECT ON public.user_set_cards, public.pack_opens, public.user_multipliers TO authenticated;
GRANT ALL ON public.card_sets, public.set_prints, public.user_set_cards, public.pack_opens, public.user_multipliers TO service_role;

/* ------------------------------------------------------------- functions */

-- Upsert a print and lock it. Returns the row.
CREATE OR REPLACE FUNCTION public.set_print_lock(_set text, _c jsonb, _finish text, _run integer)
RETURNS set_prints
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p set_prints;
BEGIN
  INSERT INTO set_prints (set_id, sport, external_game_id, athlete_id, finish, athlete_name, team_code, opponent_code,
    position, jersey, team_color, game_date, final_score, stat_line, bb_score, playoff, primetime, moment_id, print_run)
  VALUES (_set, _c->>'sport', _c->>'game_id', _c->>'athlete_id', _finish,
    COALESCE(_c->>'athlete_name', ''), COALESCE(_c->>'team_code', ''), COALESCE(_c->>'opponent_code', ''),
    COALESCE(_c->>'position', ''), COALESCE(_c->>'jersey', ''), COALESCE(_c->>'team_color', ''),
    (_c->>'game_date')::date, COALESCE(_c->>'final_score', ''), COALESCE(_c->'stat_line', '{}'::jsonb),
    COALESCE((_c->>'bb_score')::numeric, 0), COALESCE((_c->>'playoff')::boolean, false), COALESCE((_c->>'primetime')::boolean, false),
    CASE WHEN _finish = 'moment' THEN NULLIF(_c->>'moment_id', '')::uuid ELSE NULL END, _run)
  ON CONFLICT (set_id, sport, external_game_id, athlete_id, finish) DO NOTHING;
  SELECT * INTO p FROM set_prints
  WHERE set_id = _set AND sport = _c->>'sport' AND external_game_id = _c->>'game_id' AND athlete_id = _c->>'athlete_id' AND finish = _finish
  FOR UPDATE;
  RETURN p;
END $$;

-- Commit one rolled pack. _cards: [{finish, sport, game_id, athlete_id, ...print facts, moment_id}]
-- _mult: {sport, stat, finish, strength}. _dupe: {"standard":5,...}.
CREATE OR REPLACE FUNCTION public.pack_commit(
  _uid uuid, _sport text, _set text, _day date, _free boolean, _price integer,
  _cards jsonb, _mult jsonb, _max_free integer, _max_bought integer, _gold_run integer, _dupe jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s card_settings; st card_sets; used integer; pid uuid; c jsonb; f text; p set_prints; m card_moments;
  ser integer; run integer; inserted integer; pts integer := 0; total_pts integer := 0;
  out_cards jsonb := '[]'::jsonb; best integer := 0; rnk integer; mid uuid; bal integer;
BEGIN
  SELECT * INTO st FROM card_sets WHERE id = _set;
  IF st.id IS NULL OR NOT st.approved OR st.legacy OR _day < st.starts_on OR _day > st.ends_on THEN RAISE EXCEPTION 'NO_ACTIVE_SET'; END IF;

  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;

  SELECT count(*) INTO used FROM pack_opens WHERE user_id = _uid AND day = _day AND free = _free;
  IF _free AND used >= _max_free THEN RAISE EXCEPTION 'NO_FREE_PACK'; END IF;
  IF NOT _free AND used >= _max_bought THEN RAISE EXCEPTION 'PACK_LIMIT'; END IF;
  IF NOT _free THEN
    IF _price <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
    PERFORM public.predict_spend(_uid, _price, 'pack_open', 'pack', _set || ':' || _sport);
  END IF;

  INSERT INTO pack_opens (user_id, sport, set_id, day, free, price) VALUES (_uid, _sport, _set, _day, _free, CASE WHEN _free THEN 0 ELSE _price END)
  RETURNING id INTO pid;

  FOR c IN SELECT * FROM jsonb_array_elements(COALESCE(_cards, '[]'::jsonb)) LOOP
    f := c->>'finish';
    ser := NULL;
    -- Moment: one of 5 pack copies (serials after the 5 claimable ones), else Gold.
    IF f = 'moment' THEN
      SELECT * INTO m FROM card_moments WHERE id = NULLIF(c->>'moment_id', '')::uuid FOR UPDATE;
      IF m.id IS NULL OR m.pack_pulled >= m.pack_copies THEN
        f := 'gold';
      ELSE
        ser := m.copies + m.pack_pulled + 1;
        UPDATE card_moments SET pack_pulled = pack_pulled + 1 WHERE id = m.id;
        p := public.set_print_lock(_set, c, 'moment', m.copies + m.pack_copies);
        UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
      END IF;
    END IF;
    -- Gold: 50 numbered copies per game, else Foil.
    IF f = 'gold' THEN
      p := public.set_print_lock(_set, c, 'gold', _gold_run);
      IF p.pulled >= COALESCE(p.print_run, _gold_run) THEN
        f := 'foil';
      ELSE
        ser := p.pulled + 1;
        UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
      END IF;
    END IF;
    IF f IN ('standard', 'foil') THEN
      p := public.set_print_lock(_set, c, f, NULL);
      UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
    END IF;

    INSERT INTO user_set_cards (user_id, print_id, serial, source) VALUES (_uid, p.id, ser, 'pack')
    ON CONFLICT (user_id, print_id) DO NOTHING;
    GET DIAGNOSTICS inserted = ROW_COUNT;
    pts := CASE WHEN inserted = 0 THEN COALESCE((_dupe->>f)::integer, 0) ELSE 0 END;
    total_pts := total_pts + pts;
    rnk := CASE f WHEN 'moment' THEN 3 WHEN 'gold' THEN 2 WHEN 'foil' THEN 1 ELSE 0 END;
    best := GREATEST(best, rnk);
    out_cards := out_cards || jsonb_build_object('print_id', p.id, 'finish', f, 'rolled', c->>'finish', 'serial', ser,
      'print_run', p.print_run, 'duplicate', inserted = 0, 'set_points', pts, 'athlete_id', c->>'athlete_id', 'game_id', c->>'game_id');
  END LOOP;

  mid := NULL;
  IF _mult IS NOT NULL AND _mult ? 'stat' THEN
    INSERT INTO user_multipliers (user_id, sport, stat, finish, strength, pack_id)
    VALUES (_uid, _mult->>'sport', _mult->>'stat', _mult->>'finish', (_mult->>'strength')::numeric, pid)
    RETURNING id INTO mid;
  END IF;

  UPDATE card_settings SET
    packs_since_foil = CASE WHEN best >= 1 THEN 0 ELSE packs_since_foil + 1 END,
    packs_since_gold = CASE WHEN best >= 2 THEN 0 ELSE packs_since_gold + 1 END,
    set_points = set_points + total_pts,
    updated_at = now()
  WHERE user_id = _uid;

  UPDATE pack_opens SET results = jsonb_build_object('cards', out_cards, 'multiplier', _mult, 'multiplier_id', mid) WHERE id = pid;
  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid;
  RETURN jsonb_build_object('pack_id', pid, 'cards', out_cards, 'multiplier_id', mid, 'set_points', s.set_points,
    'since_foil', s.packs_since_foil, 'since_gold', s.packs_since_gold, 'balance', COALESCE(bal, 0));
END $$;

-- Spend Set Points on a Standard card you don't own yet.
CREATE OR REPLACE FUNCTION public.pack_craft(_uid uuid, _set text, _card jsonb, _cost integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s card_settings; p set_prints; inserted integer;
BEGIN
  IF _cost <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;
  IF s.set_points < _cost THEN RAISE EXCEPTION 'NOT_ENOUGH_SET_POINTS'; END IF;
  p := public.set_print_lock(_set, _card, 'standard', NULL);
  INSERT INTO user_set_cards (user_id, print_id, source) VALUES (_uid, p.id, 'craft') ON CONFLICT (user_id, print_id) DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  IF inserted = 0 THEN RAISE EXCEPTION 'ALREADY_OWNED'; END IF;
  UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
  UPDATE card_settings SET set_points = set_points - _cost, updated_at = now() WHERE user_id = _uid RETURNING * INTO s;
  RETURN jsonb_build_object('print_id', p.id, 'set_points', s.set_points);
END $$;

-- Put a held Multiplier on one of your Player Cards (same sport, free slot).
CREATE OR REPLACE FUNCTION public.multiplier_apply(_uid uuid, _mult uuid, _card uuid, _slots integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m user_multipliers; c user_cards; busy integer;
BEGIN
  SELECT * INTO m FROM user_multipliers WHERE id = _mult AND user_id = _uid FOR UPDATE;
  IF m.id IS NULL THEN RAISE EXCEPTION 'NO_MULTIPLIER'; END IF;
  IF m.status <> 'held' THEN RAISE EXCEPTION 'MULTIPLIER_USED'; END IF;
  SELECT * INTO c FROM user_cards WHERE id = _card AND user_id = _uid FOR UPDATE;
  IF c.id IS NULL THEN RAISE EXCEPTION 'NO_CARD'; END IF;
  IF c.sport <> m.sport THEN RAISE EXCEPTION 'WRONG_SPORT'; END IF;
  SELECT count(*) INTO busy FROM user_multipliers WHERE card_id = _card AND status = 'applied';
  IF busy >= GREATEST(1, _slots) THEN RAISE EXCEPTION 'NO_SLOT'; END IF;
  UPDATE user_multipliers SET status = 'applied', card_id = _card, applied_at = now() WHERE id = _mult;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.multiplier_remove(_uid uuid, _mult uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m user_multipliers;
BEGIN
  SELECT * INTO m FROM user_multipliers WHERE id = _mult AND user_id = _uid FOR UPDATE;
  IF m.id IS NULL THEN RAISE EXCEPTION 'NO_MULTIPLIER'; END IF;
  IF m.status <> 'applied' THEN RAISE EXCEPTION 'MULTIPLIER_USED'; END IF;
  UPDATE user_multipliers SET status = 'held', card_id = NULL, applied_at = NULL WHERE id = _mult;
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE ALL ON FUNCTION public.set_print_lock(text, jsonb, text, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, integer, jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pack_craft(uuid, text, jsonb, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.multiplier_apply(uuid, uuid, uuid, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.multiplier_remove(uuid, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_print_lock(text, jsonb, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, integer, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.pack_craft(uuid, text, jsonb, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.multiplier_apply(uuid, uuid, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.multiplier_remove(uuid, uuid) TO service_role;

/* --------------------------------------------- Founders: existing Moments */
-- Every Moment claimed before packs becomes a Moment-finish Set Card in the
-- retired Founders set, keeping its copy number.
INSERT INTO public.set_prints (set_id, sport, external_game_id, athlete_id, finish, athlete_name, team_code, opponent_code,
  position, game_date, final_score, stat_line, bb_score, moment_id, print_run, pulled)
SELECT 'founders', m.sport, m.external_game_id, m.athlete_id, 'moment', m.athlete_name, m.team_code, m.opponent_code,
  m.position, m.game_date, m.final_score, m.stat_line, m.bb_score, m.id, m.copies + m.pack_copies, m.claimed
FROM public.card_moments m
WHERE EXISTS (SELECT 1 FROM public.user_moments u WHERE u.moment_id = m.id)
ON CONFLICT (set_id, sport, external_game_id, athlete_id, finish) DO NOTHING;

INSERT INTO public.user_set_cards (user_id, print_id, serial, source, acquired_at)
SELECT u.user_id, p.id, u.copy_no, 'founders', u.claimed_at
FROM public.user_moments u
JOIN public.set_prints p ON p.moment_id = u.moment_id AND p.set_id = 'founders'
ON CONFLICT (user_id, print_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
