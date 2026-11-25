-- Bundled roster moves on a waiver claim (IR moves, taxi stashes, extra drops, add straight to taxi).
-- Written and read only by the server (service role); null = a plain claim.
ALTER TABLE public.league_waiver_claims ADD COLUMN IF NOT EXISTS moves jsonb;
