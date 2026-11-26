/* Jump In online: the settings a friendly match is played under (drives each, pick timer, where drives start,
   no-kicking, style, turbo, overtime). Ranked games ignore it. Shape and limits: lib/rebuild/play/match.ts cleanRules. */
ALTER TABLE public.jump_matches ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;
