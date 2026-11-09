-- Bracket challenges: one event per postseason (NFL, NBA, NHL, MLB, College Football
-- Playoff, March Madness) plus pick'em events (college bowls). Picks lock at lock_at.
-- Reads and writes of entries go through server functions, which enforce the lock.
CREATE TABLE IF NOT EXISTS public.bracket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  sport text NOT NULL,
  season integer NOT NULL,
  kind text NOT NULL DEFAULT 'bracket' CHECK (kind IN ('bracket', 'pickem')),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'locked', 'final')),
  lock_at timestamptz,
  structure jsonb NOT NULL DEFAULT '{}'::jsonb,
  results jsonb NOT NULL DEFAULT '{}'::jsonb,
  manual_results jsonb NOT NULL DEFAULT '{}'::jsonb,
  promo boolean NOT NULL DEFAULT false,
  entries_count integer NOT NULL DEFAULT 0,
  refreshed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bracket_events_sport ON public.bracket_events (sport, season);
ALTER TABLE public.bracket_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Published bracket events are public" ON public.bracket_events;
CREATE POLICY "Published bracket events are public" ON public.bracket_events
  FOR SELECT TO anon, authenticated USING (status <> 'draft' OR public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.bracket_events TO anon, authenticated;
GRANT ALL ON public.bracket_events TO service_role;

CREATE TABLE IF NOT EXISTS public.bracket_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.bracket_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  picks jsonb NOT NULL DEFAULT '{}'::jsonb,
  tiebreak integer,
  score integer NOT NULL DEFAULT 0,
  correct integer NOT NULL DEFAULT 0,
  decided integer NOT NULL DEFAULT 0,
  max_possible integer NOT NULL DEFAULT 0,
  rank integer,
  complete boolean NOT NULL DEFAULT false,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS bracket_entries_rank ON public.bracket_entries (event_id, rank);
ALTER TABLE public.bracket_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own bracket entries" ON public.bracket_entries;
CREATE POLICY "Own bracket entries" ON public.bracket_entries
  FOR SELECT TO authenticated USING (user_id = auth.uid());
GRANT SELECT ON public.bracket_entries TO authenticated;
GRANT ALL ON public.bracket_entries TO service_role;

-- New notification switches (all on by default).
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS brackets boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS points boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS live_picks boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS rivalry boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS knockout boolean NOT NULL DEFAULT true;
