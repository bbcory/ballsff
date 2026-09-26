ALTER TABLE public.shop_items DROP CONSTRAINT shop_items_kind_check;
ALTER TABLE public.shop_items ADD CONSTRAINT shop_items_kind_check CHECK (kind = ANY (ARRAY['frame','title','ticket','banner','badge','toggle','taunt','bubble']));
ALTER TABLE public.user_showcase ADD COLUMN IF NOT EXISTS equipped_bubble text;
CREATE OR REPLACE FUNCTION public.shop_equip(_uid uuid, _item text, _on boolean)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE it shop_items; inv user_inventory;
BEGIN
  SELECT * INTO it FROM shop_items WHERE id = _item;
  IF it.id IS NULL THEN RETURN false; END IF;
  INSERT INTO user_showcase (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  IF _on THEN
    SELECT * INTO inv FROM user_inventory WHERE user_id = _uid AND item_id = _item;
    IF inv.id IS NULL OR (inv.expires_at IS NOT NULL AND inv.expires_at <= now()) THEN RETURN false; END IF;
  END IF;
  IF it.kind = 'frame' THEN
    UPDATE user_showcase SET equipped_frame = CASE WHEN _on THEN _item ELSE NULL END, updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'title' THEN
    UPDATE user_showcase SET equipped_title = CASE WHEN _on THEN _item ELSE NULL END,
      title_expires_at = CASE WHEN _on THEN (SELECT expires_at FROM user_inventory WHERE user_id = _uid AND item_id = _item) ELSE NULL END,
      updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'banner' THEN
    UPDATE user_showcase SET equipped_banner = CASE WHEN _on THEN _item ELSE NULL END, updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'ticket' THEN
    UPDATE user_showcase SET equipped_ticket = CASE WHEN _on THEN _item ELSE NULL END, updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'bubble' THEN
    UPDATE user_showcase SET equipped_bubble = CASE WHEN _on THEN _item ELSE NULL END, updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'toggle' THEN
    UPDATE user_showcase SET hide_bank = _on, updated_at = now() WHERE user_id = _uid;
  END IF;
  RETURN true;
END $function$;