-- Packs as rewards (Nov 2026): a pack earned for a 7-day check-in streak, a fantasy
-- matchup win, a Live Picks run or sweeping the daily Games. Each reward is granted once
-- per reference; a bonus pack adds to the free packs you can open, a "vault" pack is a
-- free pack whose best card is at least the floor finish. Server only.

CREATE TABLE IF NOT EXISTS public.pack_reward_log (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ref text NOT NULL,
  source text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('bonus', 'vault')),
  floor text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, ref)
);
CREATE INDEX IF NOT EXISTS pack_reward_log_user_idx ON public.pack_reward_log (user_id, created_at DESC);
ALTER TABLE public.pack_reward_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pack_reward_log_read_own" ON public.pack_reward_log;
CREATE POLICY "pack_reward_log_read_own" ON public.pack_reward_log FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT ON public.pack_reward_log TO authenticated;
GRANT ALL ON public.pack_reward_log TO service_role;

CREATE OR REPLACE FUNCTION public.pack_reward_grant(_uid uuid, _ref text, _source text, _kind text, _floor text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hit integer;
BEGIN
  IF _kind NOT IN ('bonus', 'vault') THEN RAISE EXCEPTION 'BAD_KIND'; END IF;
  INSERT INTO pack_reward_log (user_id, ref, source, kind, floor) VALUES (_uid, _ref, _source, _kind, CASE WHEN _kind = 'vault' THEN _floor END)
  ON CONFLICT (user_id, ref) DO NOTHING;
  GET DIAGNOSTICS hit = ROW_COUNT;
  IF hit = 0 THEN RETURN false; END IF;
  IF _kind = 'vault' THEN PERFORM public.points_vault(_uid, _floor, 1);
  ELSE PERFORM public.points_bonus_packs(_uid, 1);
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.pack_reward_grant(uuid, text, text, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pack_reward_grant(uuid, text, text, text, text) TO service_role;

NOTIFY pgrst, 'reload schema';
