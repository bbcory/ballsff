/**
 * One-time port of an ESPN season into our own league tables.
 * After this runs the league is fully self-contained: schedule_matchups and
 * team_week_scores hold the real matchups, scores and records.
 */
import { fetchEspnLeague, type EspnLeague } from "./espn.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Pair renamed teams by roster overlap: each of our teams gets the ESPN team
 * sharing the most players, but only when at least half the players match, so
 * a coincidence can never silently merge two different teams. Pure — tested.
 */
export function pairByRosterOverlap(
  ours: { id: string; players: Set<string> }[],
  espn: { id: number; players: string[] }[],
): Map<number, string> {
  const out = new Map<number, string>();
  const taken = new Set<number>();
  for (const team of ours) {
    if (team.players.size === 0) continue;
    let best: { id: number; score: number } | null = null;
    for (const e of espn) {
      if (taken.has(e.id)) continue;
      const shared = e.players.filter((p) => team.players.has(normName(p))).length;
      const score = shared / Math.max(team.players.size, e.players.length, 1);
      if (!best || score > best.score) best = { id: e.id, score };
    }
    if (best && best.score >= 0.5) {
      out.set(best.id, team.id);
      taken.add(best.id);
    }
  }
  return out;
}

/**
 * Match our engine teams to ESPN teams through the legacy teams table (by name).
 * Teams renamed after the original import fall back to roster overlap: the
 * ESPN team sharing the most players with our roster is the same team.
 */
export async function mapEspnTeams(leagueId: string, league?: EspnLeague) {
  const db = await admin();
  const [{ data: engineTeams }, { data: legacy }] = await Promise.all([
    db.from("teams_v2").select("id, name").eq("league_id", leagueId),
    db.from("teams").select("name, espn_team_id"),
  ]);
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const byName = new Map<string, number>();
  for (const t of legacy ?? []) {
    if (typeof t.espn_team_id === "number") byName.set(norm(t.name), t.espn_team_id);
  }
  const map = new Map<number, string>();
  const unmatched: string[] = [];
  const leftover: { id: string; name: string }[] = [];
  for (const t of engineTeams ?? []) {
    const espnId = byName.get(norm(t.name));
    if (espnId === undefined) {
      unmatched.push(t.name);
      leftover.push(t);
    } else map.set(espnId, t.id);
  }

  // Renamed teams: pair each leftover with the unmatched ESPN team whose
  // roster overlaps ours the most. Require a clear majority of shared players
  // so a coincidence can never silently merge two different teams.
  if (leftover.length > 0 && league && !league.error) {
    const espnLeft = league.teams.filter((t) => !map.has(t.id));
    if (espnLeft.length > 0) {
      const { data: spots } = await db
        .from("roster_spots")
        .select("team_id, nfl_players(full_name)")
        .eq("league_id", leagueId)
        .in("team_id", leftover.map((t) => t.id));
      const ourPlayers = new Map<string, Set<string>>();
      for (const s of spots ?? []) {
        const name = s.nfl_players?.full_name;
        if (!name) continue;
        const set = ourPlayers.get(s.team_id) ?? new Set<string>();
        set.add(norm(name));
        ourPlayers.set(s.team_id, set);
      }
      const takenEspn = new Set<number>();
      for (const team of leftover) {
        const ours = ourPlayers.get(team.id);
        if (!ours || ours.size === 0) continue;
        let best: { id: number; score: number } | null = null;
        for (const e of espnLeft) {
          if (takenEspn.has(e.id)) continue;
          const shared = e.roster.filter((r) => ours.has(norm(r.name))).length;
          const score = shared / Math.max(ours.size, e.roster.length, 1);
          if (!best || score > best.score) best = { id: e.id, score };
        }
        if (best && best.score >= 0.5) {
          map.set(best.id, team.id);
          takenEspn.add(best.id);
          const i = unmatched.indexOf(team.name);
          if (i >= 0) unmatched.splice(i, 1);
        }
      }
    }
  }
  return { map, unmatched };
}

export async function importEspnSeason(leagueId: string) {
  const db = await admin();
  const league = await fetchEspnLeague();
  if (league.error) throw new Error(league.error);

  const { map, unmatched } = await mapEspnTeams(leagueId, league);
  if (map.size === 0) throw new Error("No teams could be matched to ESPN by name.");

  const games: { league_id: string; week: number; home_team_id: string; away_team_id: string; is_playoff: boolean }[] = [];
  const scores: {
    league_id: string;
    team_id: string;
    week: number;
    projected: number;
    actual: number;
    is_final: boolean;
    updated_at: string;
  }[] = [];
  const now = new Date().toISOString();
  const regularWeeks = 14;

  for (const m of league.matchups) {
    const home = map.get(m.homeTeamId);
    const away = m.awayTeamId === null ? undefined : map.get(m.awayTeamId);
    if (!home || !away) continue;
    games.push({
      league_id: leagueId,
      week: m.week,
      home_team_id: home,
      away_team_id: away,
      is_playoff: m.week > regularWeeks,
    });
    const played = m.week < league.currentWeek && (m.homeScore > 0 || m.awayScore > 0);
    if (played) {
      scores.push(
        { league_id: leagueId, team_id: home, week: m.week, projected: 0, actual: m.homeScore, is_final: true, updated_at: now },
        { league_id: leagueId, team_id: away, week: m.week, projected: 0, actual: m.awayScore, is_final: true, updated_at: now },
      );
    }
  }

  if (games.length === 0) throw new Error("ESPN returned no matchups for this season.");

  // Replace any generated schedule with the real one.
  await db.from("schedule_matchups").delete().eq("league_id", leagueId);
  for (let i = 0; i < games.length; i += 400) {
    const { error } = await db.from("schedule_matchups").insert(games.slice(i, i + 400));
    if (error) throw new Error(error.message);
  }
  for (let i = 0; i < scores.length; i += 400) {
    const { error } = await db
      .from("team_week_scores")
      .upsert(scores.slice(i, i + 400), { onConflict: "league_id,team_id,week" });
    if (error) throw new Error(error.message);
  }

  return {
    games: games.length,
    weeksScored: [...new Set(scores.map((s) => s.week))].sort((a, b) => a - b),
    teamsMatched: map.size,
    unmatched,
    currentWeek: league.currentWeek,
  };
}

/** Records straight from ESPN, for eyeballing against our imported standings. */
export async function espnRecordCheck(leagueId: string) {
  const league = await fetchEspnLeague();
  if (league.error) throw new Error(league.error);
  const { map } = await mapEspnTeams(leagueId, league);
  return league.teams.map((t) => ({
    espnTeamId: t.id,
    teamId: map.get(t.id) ?? null,
    name: t.name,
    record: `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}`,
    pointsFor: t.pointsFor,
  }));
}
