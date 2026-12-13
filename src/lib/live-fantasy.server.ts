import { pagedQuery } from "@/lib/paged-read";
import { liveOwnerLeagues } from "./live-owners";

type LeagueRow = { id: string; name: string; sport: string | null; is_test_league: boolean | null; status: string | null; season_year: number | null; league_format: string | null };
async function seasonFor(sport: string): Promise<number> {
  if (sport === "nfl") return (await (await import("./lineup.server")).currentWeek()).season;
  // Daily sports' seasons start in the fall and are labeled by their start year.
  const now = new Date();
  return now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0);
}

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
  const { data: leagues } = await db.from("leagues").select("id, name, sport, is_test_league, status, season_year, league_format").in("id", leagueIds);
  // This season's real leagues only (liveOwnerLeagues): no practice copies, archived or past seasons.
  const inSport = new Map(liveOwnerLeagues((leagues ?? []) as LeagueRow[], await seasonFor(sport)).filter((l) => (l.sport ?? "nfl") === sport).map((l) => [l.id, l.name]));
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

/** One fantasy team that owns a player, from the asker's point of view. */
export interface PlayerOwner {
  leagueId: string;
  league: string;
  teamId: string;
  team: string;
  /** The asker's own team. */
  mine: boolean;
  /** The team the asker plays this week in that league. */
  rival: boolean;
  /** Football: our player record behind the ESPN id, and his NFL team (to catch two records sharing one id). */
  playerId?: string | undefined;
  playerTeam?: string | undefined;
}


/**
 * For each player (keyed by ESPN athlete id) rostered in any of the asker's leagues
 * of one sport: who owns him in each league, marked mine / this week's opponent.
 * Powers the play-card dots and drop-down in the live feed. Football via
 * roster_spots + nfl_players.espn_id; daily sports via fantasy_rosters (ids are
 * ESPN ids) and hoops_matchups. Players are matched by id only.
 */
export async function myLeagueOwners(userId: string, sport: "nfl" | DailySport = "nfl"): Promise<Record<string, PlayerOwner[]>> {
  const db = await admin();
  const { managedTeamIds } = await import("./team-access.server");
  const myTeamIds = new Set(await managedTeamIds(userId));
  if (!myTeamIds.size) return {};
  const { data: mine } = await db.from("teams_v2").select("id, league_id").in("id", [...myTeamIds]);
  const leagueIds = [...new Set((mine ?? []).map((t) => t.league_id as string))];
  if (!leagueIds.length) return {};
  const { data: leagues } = await db.from("leagues").select("id, name, sport, is_test_league, status, season_year, league_format").in("id", leagueIds);
  // This season's real leagues only (liveOwnerLeagues): no practice copies, archived or past seasons.
  const inSport = new Map(liveOwnerLeagues((leagues ?? []) as LeagueRow[], await seasonFor(sport)).filter((l) => (l.sport ?? "nfl") === sport).map((l) => [l.id, l.name]));
  if (!inSport.size) return {};
  const ids = [...inSport.keys()];
  const { data: teams } = await db.from("teams_v2").select("id, name, league_id").in("league_id", ids);
  const teamName = new Map((teams ?? []).map((t) => [t.id as string, t.name as string]));
  const teamLeague = new Map((teams ?? []).map((t) => [t.id as string, t.league_id as string]));
  const rivals = new Set<string>();
  const pair = (h: string | null, a: string | null) => {
    if (h && myTeamIds.has(h) && a) rivals.add(a);
    if (a && myTeamIds.has(a) && h) rivals.add(h);
  };
  const out: Record<string, PlayerOwner[]> = {};
  const push = (espn: string, teamId: string, player?: { id: string; team: string }) => {
    const leagueId = teamLeague.get(teamId);
    if (!espn || !leagueId || !inSport.has(leagueId)) return;
    const list = (out[espn] ??= []);
    if (list.some((o) => o.teamId === teamId && o.playerId === player?.id)) return;
    list.push({ leagueId, league: inSport.get(leagueId)!, teamId, team: teamName.get(teamId) ?? "Team", mine: myTeamIds.has(teamId), rival: rivals.has(teamId), playerId: player?.id, playerTeam: player?.team });
  };

  if (sport === "nfl") {
    const { currentWeek } = await import("./lineup.server");
    const { week } = await currentWeek();
    const [{ data: games }, { data: spots }] = await Promise.all([
      db.from("schedule_matchups").select("home_team_id, away_team_id").in("league_id", ids).eq("week", week),
      pagedQuery(db.from("roster_spots").select("id, team_id, player_id, nfl_players(espn_id, nfl_team)").in("league_id", ids).order("id", { ascending: true }), 5000),
    ]);
    for (const g of games ?? []) pair(g.home_team_id as string | null, g.away_team_id as string | null);
    const recordsPerId = new Map<string, Set<string>>();
    for (const r of spots ?? []) {
      const p = r.nfl_players as { espn_id: string | null; nfl_team: string | null } | null;
      if (!p?.espn_id) continue;
      const espn = String(p.espn_id);
      push(espn, r.team_id as string, { id: r.player_id as string, team: p.nfl_team ?? "" });
      const set = recordsPerId.get(espn) ?? new Set<string>();
      set.add(r.player_id as string);
      recordsPerId.set(espn, set);
    }
    // Two of our player records carrying one ESPN id is a data error; the card sorts it out by team (ownersForPlay).
    const shared = [...recordsPerId].filter(([, s]) => s.size > 1).map(([id]) => id);
    if (shared.length) console.warn("[live-owners] ESPN ids shared by more than one player record:", shared.slice(0, 20));
    return out;
  }

  // Daily sports: each league's own current matchup week.
  const { getHoopsWeekInfo } = await import("./hoops.server");
  await Promise.all(ids.map(async (leagueId) => {
    const info = await getHoopsWeekInfo(leagueId).catch(() => null);
    if (!info) return;
    const { data: games } = await db.from("hoops_matchups").select("team_a, team_b").eq("league_id", leagueId).eq("week", info.week);
    for (const g of games ?? []) pair(g.team_a as string | null, g.team_b as string | null);
  }));
  const allTeams = [...teamName.keys()];
  for (let i = 0; i < allTeams.length; i += 300) {
    const { data: rows } = await pagedQuery(db.from("fantasy_rosters").select("team_id, player_id").in("team_id", allTeams.slice(i, i + 300)), 5000);
    // College Team Offense entries ("T…") aren't athletes.
    for (const r of rows ?? []) if (!String(r.player_id).startsWith("T")) push(String(r.player_id), r.team_id as string);
  }
  return out;
}
