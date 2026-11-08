/* Hockey and baseball projections: keep last season's per-game averages next
   to the current ones so the model can blend them by sample size, and record
   which season season_avg holds. fantasy_players already has RLS and grants;
   this only adds columns. Idempotent. */

ALTER TABLE public.fantasy_players ADD COLUMN IF NOT EXISTS prior_avg jsonb;
ALTER TABLE public.fantasy_players ADD COLUMN IF NOT EXISTS prior_gp integer;
ALTER TABLE public.fantasy_players ADD COLUMN IF NOT EXISTS avg_season integer;
