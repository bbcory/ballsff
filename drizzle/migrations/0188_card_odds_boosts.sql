/* Site admin pack boosts: better odds (and optional extra free packs) for one
   person, for a number of packs or until a date. Service role only — read and
   written by admin-checked server functions. Idempotent. */

CREATE TABLE IF NOT EXISTS public.card_odds_boosts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  luck numeric(5,2) NOT NULL DEFAULT 1 CHECK (luck >= 1 AND luck <= 100),
  floor_finish text CHECK (floor_finish IS NULL OR floor_finish IN ('holo', 'refractor', 'ice', 'glass', 'nebula', 'goldfoil', 'molten', 'super', 'black')),
  insert_boost numeric(5,2) NOT NULL DEFAULT 1 CHECK (insert_boost >= 1 AND insert_boost <= 50),
  free_per_day integer CHECK (free_per_day IS NULL OR (free_per_day >= 0 AND free_per_day <= 999)),
  packs_left integer CHECK (packs_left IS NULL OR packs_left >= 0),
  expires_at timestamptz,
  note text NOT NULL DEFAULT '',
  packs_used integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.card_odds_boosts ENABLE ROW LEVEL SECURITY;
-- No policies: nobody reads or writes this from the browser.
REVOKE ALL ON public.card_odds_boosts FROM anon, authenticated;
GRANT ALL ON public.card_odds_boosts TO service_role;

NOTIFY pgrst, 'reload schema';
