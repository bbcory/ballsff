-- Batch 6 / C6: managers rank their own waiver claims (1 = wanted most).
ALTER TABLE public.league_waiver_claims ADD COLUMN IF NOT EXISTS rank integer;

-- Existing pending claims keep the order they were placed in.
WITH ordered AS (
  SELECT id, row_number() OVER (PARTITION BY league_id, team_id ORDER BY created_at) AS r
  FROM public.league_waiver_claims
  WHERE status = 'pending'
)
UPDATE public.league_waiver_claims c SET rank = ordered.r FROM ordered WHERE c.id = ordered.id;

CREATE INDEX IF NOT EXISTS league_waiver_claims_team_pending_idx
  ON public.league_waiver_claims (league_id, team_id, rank) WHERE status = 'pending';
