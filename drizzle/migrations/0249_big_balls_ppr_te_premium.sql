-- Big Balls is full PPR (1 per catch) with a TE premium of +0.25 (1.25 per TE catch).
-- The ESPN scoring copy had read the TE value as every position's reception value.
UPDATE public.league_settings
SET scoring_json = COALESCE(scoring_json, '{}'::jsonb) || '{"rec": 1, "rec_te_bonus": 0.25, "preset": "custom"}'::jsonb
WHERE league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832';
