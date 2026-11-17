-- One draft per league. The draft code always reads "the league's draft" as a
-- single row; two rows (two starts landing at the same moment) broke the draft
-- room and every pick. Keep the running draft (or else the newest) and drop
-- any extra rows, then enforce it.
WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY league_id
           ORDER BY (status IN ('live', 'paused')) DESC,
                    COALESCE(started_at, updated_at) DESC NULLS LAST,
                    id DESC
         ) AS rn
  FROM public.drafts
)
DELETE FROM public.drafts WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS drafts_one_per_league ON public.drafts (league_id);
