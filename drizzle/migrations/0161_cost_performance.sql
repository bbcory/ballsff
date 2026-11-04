-- Batch 3: indexes for the hottest lookups, and tighter function permissions.

-- P2: every drop and trade clears lineup spots by (league_id, player_id).
CREATE INDEX IF NOT EXISTS lineup_slots_league_player_idx ON public.lineup_slots (league_id, player_id);
-- P2: nearly every server action looks up a member by user id.
CREATE INDEX IF NOT EXISTS league_members_user_league_idx ON public.league_members (user_id, league_id);

-- Round-1 item 9: Supabase grants new functions to anon/authenticated directly, and
-- REVOKE ... FROM PUBLIC does not remove those grants.
-- Lab trending counts are bumped only by the server.
REVOKE ALL ON FUNCTION public.lab_bump_trending(text, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lab_bump_trending(text, text, text) TO service_role;
-- These check the caller inside and are meant for signed-in users only.
REVOKE ALL ON FUNCTION public.set_rivalry_matchups(uuid, integer, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.social_blocked(uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.social_request(uuid, text) FROM anon;
REVOKE ALL ON FUNCTION public.social_respond(uuid, boolean) FROM anon;
REVOKE ALL ON FUNCTION public.social_thread_visible(uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.social_people(text, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.social_last_seen(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.social_profile_leagues(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.social_profile_connections(uuid) FROM anon;
