/* Rotisserie (roto) scoring for daily-sport leagues: season-long category
   standings. Only widens the allowed scoring formats. Idempotent. */

ALTER TABLE public.leagues DROP CONSTRAINT IF EXISTS leagues_scoring_format_chk;
ALTER TABLE public.leagues ADD CONSTRAINT leagues_scoring_format_chk CHECK (scoring_format IN ('points','categories','roto'));
