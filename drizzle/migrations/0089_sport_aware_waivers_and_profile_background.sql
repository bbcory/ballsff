ALTER TABLE public.league_waiver_players
  ADD COLUMN IF NOT EXISTS asset_sport text NOT NULL DEFAULT 'nfl',
  ADD COLUMN IF NOT EXISTS player_key text;

UPDATE public.league_waiver_players
SET player_key = player_id::text
WHERE player_key IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS league_waiver_players_sport_key_uidx
  ON public.league_waiver_players (league_id, asset_sport, player_key);
CREATE INDEX IF NOT EXISTS league_waiver_players_sport_due_idx
  ON public.league_waiver_players (league_id, asset_sport, waiver_until);

ALTER TABLE public.waiver_claims
  ADD COLUMN IF NOT EXISTS asset_sport text NOT NULL DEFAULT 'nfl',
  ADD COLUMN IF NOT EXISTS player_key text,
  ADD COLUMN IF NOT EXISTS drop_player_key text;

UPDATE public.waiver_claims
SET player_key = player_id::text,
    drop_player_key = drop_player_id::text
WHERE player_key IS NULL OR (drop_player_id IS NOT NULL AND drop_player_key IS NULL);

CREATE INDEX IF NOT EXISTS waiver_claims_sport_pending_idx
  ON public.waiver_claims (league_id, asset_sport, status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS waiver_claims_one_pending_team_player_uidx
  ON public.waiver_claims (league_id, team_id, asset_sport, player_key)
  WHERE status = 'pending';

DROP POLICY IF EXISTS "members read claims" ON public.waiver_claims;
CREATE POLICY "members read visible claims" ON public.waiver_claims
  FOR SELECT TO authenticated
  USING (
    public.is_league_member(league_id, auth.uid())
    AND (status <> 'pending' OR created_by = auth.uid())
  );

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS profile_background text NOT NULL DEFAULT 'midnight';

COMMENT ON COLUMN public.league_waiver_players.player_id IS 'Legacy NFL player reference; new sport-aware reads use asset_sport plus player_key.';
COMMENT ON COLUMN public.waiver_claims.player_id IS 'Legacy NFL player reference; new sport-aware reads use asset_sport plus player_key.';
COMMENT ON COLUMN public.waiver_claims.drop_player_id IS 'Legacy NFL player reference; new sport-aware reads use drop_player_key.';

GRANT SELECT ON public.league_waiver_players TO authenticated;
GRANT ALL ON public.league_waiver_players TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.waiver_claims TO authenticated;
GRANT ALL ON public.waiver_claims TO service_role;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;