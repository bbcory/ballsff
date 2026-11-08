/* Ask the Big Baller: the in-app AI fantasy helper. Idempotent.

   baller_chats / baller_messages: each person's own conversations. People can
   read their own; every write goes through server functions (service role).
   Admins never read message text — the admin view uses counts and costs only.
   baller_usage: questions used per person per Eastern day (quick / deep).
   baller_spend: model spend per calendar month, in millionths of a dollar,
   checked against the hard monthly stop before every question.
   baller_take / baller_refund / baller_add_spend: atomic counters (service only). */

CREATE TABLE IF NOT EXISTS public.baller_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  league_id uuid,
  title text NOT NULL DEFAULT '',
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS baller_chats_user_idx ON public.baller_chats (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.baller_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES public.baller_chats(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  mode text NOT NULL DEFAULT 'quick' CHECK (mode IN ('quick', 'deep')),
  body text NOT NULL DEFAULT '',
  answer jsonb,
  action_status text CHECK (action_status IN ('pending', 'done', 'dismissed', 'failed')),
  rating smallint CHECK (rating IN (-1, 1)),
  tokens_in integer NOT NULL DEFAULT 0,
  tokens_out integer NOT NULL DEFAULT 0,
  cost_micros bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS baller_messages_chat_idx ON public.baller_messages (chat_id, created_at);
CREATE INDEX IF NOT EXISTS baller_messages_month_idx ON public.baller_messages (created_at) WHERE role = 'assistant';

CREATE TABLE IF NOT EXISTS public.baller_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  quick integer NOT NULL DEFAULT 0,
  deep integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS public.baller_spend (
  month text PRIMARY KEY,
  cost_micros bigint NOT NULL DEFAULT 0,
  quick integer NOT NULL DEFAULT 0,
  deep integer NOT NULL DEFAULT 0,
  alerted_at integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.baller_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.baller_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.baller_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.baller_spend ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.baller_chats, public.baller_messages, public.baller_usage, public.baller_spend FROM anon, authenticated;
GRANT SELECT ON public.baller_chats, public.baller_messages, public.baller_usage TO authenticated;
GRANT ALL ON public.baller_chats, public.baller_messages, public.baller_usage, public.baller_spend TO service_role;
DROP POLICY IF EXISTS "Read your own Big Baller chats" ON public.baller_chats;
CREATE POLICY "Read your own Big Baller chats" ON public.baller_chats FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Read your own Big Baller messages" ON public.baller_messages;
CREATE POLICY "Read your own Big Baller messages" ON public.baller_messages FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Read your own Big Baller usage" ON public.baller_usage;
CREATE POLICY "Read your own Big Baller usage" ON public.baller_usage FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Take one question of a kind for today; returns the new count, or -1 when the limit is used up.
CREATE OR REPLACE FUNCTION public.baller_take(_uid uuid, _day date, _mode text, _limit integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  INSERT INTO baller_usage (user_id, day) VALUES (_uid, _day) ON CONFLICT (user_id, day) DO NOTHING;
  IF _mode = 'deep' THEN
    UPDATE baller_usage SET deep = deep + 1 WHERE user_id = _uid AND day = _day AND (_limit < 0 OR deep < _limit) RETURNING deep INTO n;
  ELSE
    UPDATE baller_usage SET quick = quick + 1 WHERE user_id = _uid AND day = _day AND (_limit < 0 OR quick < _limit) RETURNING quick INTO n;
  END IF;
  RETURN COALESCE(n, -1);
END $function$;

-- Give a question back when the model call failed.
CREATE OR REPLACE FUNCTION public.baller_refund(_uid uuid, _day date, _mode text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF _mode = 'deep' THEN
    UPDATE baller_usage SET deep = GREATEST(0, deep - 1) WHERE user_id = _uid AND day = _day;
  ELSE
    UPDATE baller_usage SET quick = GREATEST(0, quick - 1) WHERE user_id = _uid AND day = _day;
  END IF;
END $function$;

-- Add a call's cost to the month; returns the month's new total.
CREATE OR REPLACE FUNCTION public.baller_add_spend(_month text, _micros bigint, _mode text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE total bigint;
BEGIN
  INSERT INTO baller_spend (month) VALUES (_month) ON CONFLICT (month) DO NOTHING;
  UPDATE baller_spend SET
    cost_micros = cost_micros + GREATEST(0, _micros),
    quick = quick + CASE WHEN _mode = 'quick' THEN 1 ELSE 0 END,
    deep = deep + CASE WHEN _mode = 'deep' THEN 1 ELSE 0 END,
    updated_at = now()
  WHERE month = _month RETURNING cost_micros INTO total;
  RETURN total;
END $function$;

REVOKE ALL ON FUNCTION public.baller_take(uuid, date, text, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.baller_refund(uuid, date, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.baller_add_spend(text, bigint, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.baller_take(uuid, date, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.baller_refund(uuid, date, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.baller_add_spend(text, bigint, text) TO service_role;
