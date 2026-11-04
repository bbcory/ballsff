-- Batch 1 security fixes.

-- S1: the old app-wide 'commish' role came from the retired PIN system. Server code now checks
-- league membership for commissioner powers, so these rows only grant leftover access.
DELETE FROM public.user_roles WHERE role = 'commish';

-- S3: the App Store demo login has a public password. Keep it from posting in any chat.
-- Server code (service role, no auth.uid()) is unaffected.
CREATE OR REPLACE FUNCTION public.block_demo_posts()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND username_key = 'demo'
  ) THEN
    RAISE EXCEPTION 'The demo account can''t post messages.';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.block_demo_posts() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['chat_messages', 'dm_messages', 'dm_threads', 'message_requests', 'matchup_messages', 'game_conversations'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS block_demo_posts ON public.%I', t);
      EXECUTE format('CREATE TRIGGER block_demo_posts BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.block_demo_posts()', t);
    END IF;
  END LOOP;
END $$;
