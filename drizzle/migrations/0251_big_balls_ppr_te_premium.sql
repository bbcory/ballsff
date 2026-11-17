UPDATE public.league_settings
SET scoring_json = COALESCE(scoring_json, '{}'::jsonb) || '{"rec": 1, "rec_te_bonus": 0.25, "preset": "custom"}'::jsonb
WHERE league_id = 'f1d20746-4f05-4f58-b75b-8d45d309b832';