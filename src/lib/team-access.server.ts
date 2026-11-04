/**
 * Who manages a team: its owner plus any co-managers (team_managers). Every
 * "is this your team?" check goes through here so co-managers can do
 * everything the owner can on that team.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // team_managers is newer than the generated types.
  return supabaseAdmin as unknown as SupabaseClient;
}

/** Teams the user co-manages (not owns), optionally in one league. */
export async function coManagedTeamIds(userId: string, leagueId?: string): Promise<string[]> {
  let q = (await db()).from("team_managers").select("team_id").eq("user_id", userId);
  if (leagueId) q = q.eq("league_id", leagueId);
  const { data } = await q;
  return (data ?? []).map((r) => r.team_id as string);
}

/** Teams the user owns or co-manages, optionally in one league. */
export async function managedTeamIds(userId: string, leagueId?: string): Promise<string[]> {
  const conn = await db();
  let owned = conn.from("teams_v2").select("id").eq("owner_user_id", userId);
  if (leagueId) owned = owned.eq("league_id", leagueId);
  const [o, co] = await Promise.all([owned, coManagedTeamIds(userId, leagueId)]);
  return [...new Set([...(o.data ?? []).map((t) => t.id as string), ...co])];
}

/** The user's team in a league: the one they own, else the one they co-manage. */
export async function myTeamInLeague<T extends { id: string }>(leagueId: string, userId: string, columns = "id"): Promise<T | null> {
  const conn = await db();
  const own = await conn.from("teams_v2").select(columns).eq("league_id", leagueId).eq("owner_user_id", userId).limit(1).maybeSingle();
  if (own.data) return own.data as unknown as T;
  const [coId] = await coManagedTeamIds(userId, leagueId);
  if (!coId) return null;
  const co = await conn.from("teams_v2").select(columns).eq("id", coId).maybeSingle();
  return (co.data as unknown as T) ?? null;
}

/** Owner or co-manager. Pass the owner id when it's already loaded to skip a query. */
export async function managesTeam(teamId: string, userId: string, ownerUserId?: string | null): Promise<boolean> {
  if (ownerUserId === userId) return true;
  const { data } = await (await db()).from("team_managers").select("team_id").eq("team_id", teamId).eq("user_id", userId).maybeSingle();
  return Boolean(data);
}
