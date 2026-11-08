import type { DailySport } from "./fantasy-sports";

/**
 * Your fantasy players for one sport, keyed by ESPN athlete id, so Scores can
 * mark them on score cards, play cards and box scores. Matched by id only
 * (NFL via nfl_players.espn_id; daily sports' player ids are ESPN ids).
 */
export type LiveFantasyAthlete = {
  name: string;
  /** Pro team code (canonical), to count your players in a game. */
  team: string;
  leagues: { leagueId: string; league: string; team: string }[];
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function myLiveFantasyAthletes(userId: string, sport: "nfl" | DailySport): Promise<Record<string, LiveFantasyAthlete>> {
  const db = await admin();
  const { managedTeamIds } = await import("./team-access.server");
  const teamIds = await managedTeamIds(userId);
  if (!teamIds.length) return {};
  const { data: teams } = await db.from("teams_v2").select("id, name, league_id").in("id", teamIds);
  const leagueIds = [...new Set((teams ?? []).map((t) => t.league_id as string))];
  if (!leagueIds.length) return {};
  const { data: leagues } = await db.from("leagues").select("id, name, sport").in("id", leagueIds);
  const inSport = new Map((leagues ?? []).filter((l) => ((l.sport as string | null) ?? "nfl") === sport).map((l) => [l.id as string, l.name as string]));
  const myTeams = (teams ?? []).filter((t) => inSport.has(t.league_id as string));
  if (!myTeams.length) return {};
  const teamInfo = new Map(myTeams.map((t) => [t.id as string, { leagueId: t.league_id as string, league: inSport.get(t.league_id as string) ?? "", team: t.name as string }]));
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  const out: Record<string, LiveFantasyAthlete> = {};
  const add = (espnId: string, name: string, team: string, teamId: string) => {
    const info = teamInfo.get(teamId);
    if (!espnId || !info) return;
    const entry = out[espnId] ?? { name, team: canonicalTeamCode(team), leagues: [] };
    if (!entry.leagues.some((l) => l.leagueId === info.leagueId)) entry.leagues.push(info);
    out[espnId] = entry;
  };

  if (sport === "nfl") {
    const { data } = await db
      .from("roster_spots")
      .select("team_id, nfl_players(espn_id, full_name, nfl_team)")
      .in("team_id", [...teamInfo.keys()]);
    for (const r of data ?? []) {
      const p = r.nfl_players as { espn_id: string | null; full_name: string; nfl_team: string | null } | null;
      if (p?.espn_id) add(String(p.espn_id), p.full_name, p.nfl_team ?? "", r.team_id as string);
    }
    return out;
  }

  const { data: rows } = await db.from("fantasy_rosters").select("team_id, player_id").in("team_id", [...teamInfo.keys()]);
  // College Team Offense entries ("T…") aren't athletes.
  const ids = [...new Set((rows ?? []).map((r) => String(r.player_id)).filter((id) => !id.startsWith("T")))];
  if (!ids.length) return out;
  const { data: players } = await db.from("fantasy_players").select("id, full_name, team_code").eq("sport", sport).in("id", ids);
  const byId = new Map((players ?? []).map((p) => [String(p.id), p]));
  for (const r of rows ?? []) {
    const p = byId.get(String(r.player_id));
    if (p) add(String(p.id), p.full_name as string, (p.team_code as string | null) ?? "", r.team_id as string);
  }
  return out;
}
