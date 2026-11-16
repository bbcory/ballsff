-- Launch gift boxes (Nov 2026): a big release (Cards 3.0 first) can come with a free box
-- everyone claims once from the launch pop-up.
--  * pack_boxes.launch: the launch id (e.g. 'cards3') on a launch gift box. A unique index on
--    (user_id, launch) makes a second claim impossible, even from two taps at once.
--  * pack_box_buy now counts only bought boxes (price > 0) toward the daily box limit. It used to
--    count every box made that day, so a gift box (or now a launch box) could block a purchase.
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS launch text;
CREATE UNIQUE INDEX IF NOT EXISTS pack_boxes_launch_once_idx ON public.pack_boxes (user_id, launch) WHERE launch IS NOT NULL;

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
    SELECT count(*) INTO used FROM pack_boxes WHERE user_id = _uid AND day = _day AND price > 0;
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
