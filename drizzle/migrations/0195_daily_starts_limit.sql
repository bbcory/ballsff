/* Daily-sport leagues: weekly starts limit. Baseball counts pitcher starts,
   hockey counts goalie games; starts past the limit don't score. NULL = no
   limit. hoops_leagues already has RLS and grants; this only adds a column.
   Idempotent. */

ALTER TABLE public.hoops_leagues ADD COLUMN IF NOT EXISTS max_starts_week integer;
