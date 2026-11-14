-- Pack boxes (Nov 2026): 10 or 20 Regular packs bought at once for less.
--  * pack_boxes: one row per box bought (sport kind, size, price paid, guaranteed hit).
--  * pack_gifts.box_id: a box's packs are pack_gifts rows tagged with the box, so each one
--    opens through pack_commit_gift (used exactly once, no daily limit, no boosts, never
--    moves the guarantees). One of them carries the box hit as its floor.
--  * pack_box_buy: spends the BB Points (predict_spend, ledger reason 'pack_box'), checks the
--    daily box limit, then creates the box and its packs in the same transaction.

CREATE TABLE IF NOT EXISTS public.pack_boxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('nba', 'nfl_off', 'nfl_def')),
  size integer NOT NULL CHECK (size IN (10, 20)),
  price integer NOT NULL CHECK (price > 0),
  hit text NOT NULL CHECK (hit IN ('holo', 'refractor', 'ice', 'glass', 'nebula', 'goldfoil', 'molten', 'super', 'moment', 'black')),
  set_id text,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/New_York')::date),
  created_at timestamptz NOT NULL DEFAULT now(),
  unsealed_at timestamptz
);
CREATE INDEX IF NOT EXISTS pack_boxes_user_idx ON public.pack_boxes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS pack_boxes_day_idx ON public.pack_boxes (user_id, day);
ALTER TABLE public.pack_boxes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pack_boxes_read_own" ON public.pack_boxes;
CREATE POLICY "pack_boxes_read_own" ON public.pack_boxes FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT ON public.pack_boxes TO authenticated;
GRANT ALL ON public.pack_boxes TO service_role;

ALTER TABLE public.pack_gifts ADD COLUMN IF NOT EXISTS box_id uuid REFERENCES public.pack_boxes(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS pack_gifts_box_idx ON public.pack_gifts (box_id) WHERE box_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.pack_box_buy(
  _uid uuid, _kind text, _size integer, _price integer, _hit text, _hit_index integer, _set text, _day date, _per_day integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE bid uuid; used integer; bal integer; i integer;
BEGIN
  IF _kind NOT IN ('nba', 'nfl_off', 'nfl_def') THEN RAISE EXCEPTION 'BAD_PACK_KIND'; END IF;
  IF _size NOT IN (10, 20) THEN RAISE EXCEPTION 'BAD_BOX_SIZE'; END IF;
  IF _price <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
  IF _hit NOT IN ('holo', 'refractor', 'ice', 'glass', 'nebula', 'goldfoil', 'molten', 'super', 'moment', 'black') THEN RAISE EXCEPTION 'BAD_FLOOR'; END IF;

  -- One buyer at a time per person, so two taps can't both slip under the daily limit.
  PERFORM pg_advisory_xact_lock(hashtext('pack_box_buy:' || _uid::text));
  IF _per_day IS NOT NULL THEN
    SELECT count(*) INTO used FROM pack_boxes WHERE user_id = _uid AND day = _day;
    IF used >= _per_day THEN RAISE EXCEPTION 'BOX_LIMIT'; END IF;
  END IF;

  INSERT INTO pack_boxes (user_id, kind, size, price, hit, set_id, day)
  VALUES (_uid, _kind, _size, _price, _hit, _set, _day)
  RETURNING id INTO bid;

  bal := public.predict_spend(_uid, _price, 'pack_box', 'pack_box', bid::text);

  FOR i IN 0..(_size - 1) LOOP
    INSERT INTO pack_gifts (user_id, kind, pack_type, target, target_label, floor, all_floor, note, box_id, created_at)
    VALUES (_uid, _kind, 'regular', '', '', CASE WHEN i = _hit_index THEN _hit END, false, 'Box', bid, now() + (i || ' milliseconds')::interval);
  END LOOP;

  RETURN jsonb_build_object('box_id', bid, 'balance', bal);
END $$;
REVOKE ALL ON FUNCTION public.pack_box_buy(uuid, text, integer, integer, text, integer, text, date, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pack_box_buy(uuid, text, integer, integer, text, integer, text, date, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
