-- Gift boxes (Nov 2026): the site admin sends a box to everyone in a league.
--  * pack_boxes: a gift box has no price, any size 1–30, an optional guaranteed hit, juiced
--    odds (luck: every finish above Base is that many times likelier), who sent it and a
--    note. kind stays empty until the person picks a sport when they open it. seen_at
--    marks the "you've received a gift" pop-up as shown.
--  * pack_gifts.luck: the odds boost for each pack in such a box (1 = normal odds).
ALTER TABLE public.pack_boxes ALTER COLUMN kind DROP NOT NULL;
ALTER TABLE public.pack_boxes DROP CONSTRAINT IF EXISTS pack_boxes_kind_check;
ALTER TABLE public.pack_boxes ADD CONSTRAINT pack_boxes_kind_check CHECK (kind IS NULL OR kind IN ('nba', 'nfl_off', 'nfl_def'));
ALTER TABLE public.pack_boxes DROP CONSTRAINT IF EXISTS pack_boxes_size_check;
ALTER TABLE public.pack_boxes ADD CONSTRAINT pack_boxes_size_check CHECK (size BETWEEN 1 AND 30);
ALTER TABLE public.pack_boxes DROP CONSTRAINT IF EXISTS pack_boxes_price_check;
ALTER TABLE public.pack_boxes ADD CONSTRAINT pack_boxes_price_check CHECK (price >= 0);
ALTER TABLE public.pack_boxes ALTER COLUMN hit DROP NOT NULL;
ALTER TABLE public.pack_boxes DROP CONSTRAINT IF EXISTS pack_boxes_hit_check;
ALTER TABLE public.pack_boxes ADD CONSTRAINT pack_boxes_hit_check CHECK (hit IS NULL OR hit IN ('holo', 'refractor', 'ice', 'glass', 'nebula', 'goldfoil', 'molten', 'super', 'moment', 'black'));
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS luck numeric NOT NULL DEFAULT 1;
ALTER TABLE public.pack_boxes DROP CONSTRAINT IF EXISTS pack_boxes_luck_check;
ALTER TABLE public.pack_boxes ADD CONSTRAINT pack_boxes_luck_check CHECK (luck >= 1 AND luck <= 10);
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS note text NOT NULL DEFAULT '';
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS gift_from uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS gift_from_name text NOT NULL DEFAULT '';
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS league_id uuid;
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS seen_at timestamptz;
CREATE INDEX IF NOT EXISTS pack_boxes_gift_unseen_idx ON public.pack_boxes (user_id) WHERE gift_from IS NOT NULL AND seen_at IS NULL;

ALTER TABLE public.pack_gifts ADD COLUMN IF NOT EXISTS luck numeric NOT NULL DEFAULT 1;
ALTER TABLE public.pack_gifts DROP CONSTRAINT IF EXISTS pack_gifts_luck_check;
ALTER TABLE public.pack_gifts ADD CONSTRAINT pack_gifts_luck_check CHECK (luck >= 1 AND luck <= 10);

NOTIFY pgrst, 'reload schema';
