/* Expansion drafts for daily-sport dynasty leagues (basketball, hockey, baseball,
   college). Their player ids are ESPN ids (text), so protection lists and expansion
   picks store text ids. Existing football uuids convert to their text form. */
ALTER TABLE public.expansion_protections ALTER COLUMN player_ids DROP DEFAULT;
ALTER TABLE public.expansion_protections ALTER COLUMN player_ids TYPE text[] USING player_ids::text[];
ALTER TABLE public.expansion_protections ALTER COLUMN player_ids SET DEFAULT '{}'::text[];
ALTER TABLE public.expansion_picks ALTER COLUMN player_id TYPE text USING player_id::text;
