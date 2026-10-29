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
      const paired = pairByRosterOverlap(
        leftover.map((t) => ({ id: t.id, players: ourPlayers.get(t.id) ?? new Set<string>() })),
        espnLeft.map((e) => ({ id: e.id, players: e.roster.map((r) => r.name) })),
      );
      for (const [espnId, teamId] of paired) {
        map.set(espnId, teamId);
        const name = leftover.find((t) => t.id === teamId)?.name;
        const i = name ? unmatched.indexOf(name) : -1;
        if (i >= 0) unmatched.splice(i, 1);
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

/**
 * Ongoing: copy ESPN's final scores (and matchup pairings) for every finished
 * week into our tables, so records and points match ESPN exactly. ESPN is the
 * source of truth for linked leagues; stat corrections there flow through here.
 */
export async function syncEspnFinalScores(leagueId: string) {
  const db = await admin();
  const league = await fetchEspnLeague();
  if (league.error) throw new Error(league.error);
  const { map, unmatched } = await mapEspnTeams(leagueId, league);
  if (map.size === 0) throw new Error("No teams matched to ESPN.");
  const now = new Date().toISOString();
  const done = league.matchups.filter(
    (m) => m.week < league.currentWeek && m.awayTeamId != null && m.winner && m.winner !== "UNDECIDED",
  );
  const weeks = [...new Set(done.map((m) => m.week))];
  const scores: { league_id: string; team_id: string; week: number; actual: number; is_final: boolean; updated_at: string }[] = [];
  for (const w of weeks) {
    const games = done.filter((m) => m.week === w);
    const pairs = games
      .map((m) => ({ home: map.get(m.homeTeamId), away: map.get(m.awayTeamId!), m }))
      .filter((p): p is { home: string; away: string; m: (typeof games)[number] } => !!p.home && !!p.away);
    if (pairs.length !== games.length) continue; // never half-write a week
    for (const p of pairs) {
      scores.push(
        { league_id: leagueId, team_id: p.home, week: w, actual: p.m.homeScore, is_final: true, updated_at: now },
        { league_id: leagueId, team_id: p.away, week: w, actual: p.m.awayScore, is_final: true, updated_at: now },
      );
    }
    // Keep pairings identical to ESPN for that week.
    const { data: ours } = await db.from("schedule_matchups").select("home_team_id, away_team_id").eq("league_id", leagueId).eq("week", w);
    const key = (a: string, b: string) => [a, b].sort().join("|");
    const ourSet = new Set((ours ?? []).map((g) => key(g.home_team_id, g.away_team_id)));
    if (ourSet.size !== pairs.length || pairs.some((p) => !ourSet.has(key(p.home, p.away)))) {
      await db.from("schedule_matchups").delete().eq("league_id", leagueId).eq("week", w);
      const { error } = await db.from("schedule_matchups").insert(
        pairs.map((p) => ({ league_id: leagueId, week: w, home_team_id: p.home, away_team_id: p.away, is_playoff: w > 14 })),
      );
      if (error) throw new Error(error.message);
    }
  }
  for (let i = 0; i < scores.length; i += 400) {
    const { error } = await db.from("team_week_scores").upsert(scores.slice(i, i + 400), { onConflict: "league_id,team_id,week" });
    if (error) throw new Error(error.message);
  }
  // Current + upcoming regular-season weeks: mirror ESPN's pairings so schedule
  // edits made on ESPN (including this week's matchups) show up here.
  const upcoming = league.matchups.filter((m) => m.week >= league.currentWeek && m.week <= 14 && m.awayTeamId != null);
  const updatedWeeks: number[] = [];
  for (const w of [...new Set(upcoming.map((m) => m.week))]) {
    const games = upcoming.filter((m) => m.week === w);
    const pairs = games
      .map((m) => ({ home: map.get(m.homeTeamId), away: map.get(m.awayTeamId!) }))
      .filter((p): p is { home: string; away: string } => !!p.home && !!p.away);
    if (pairs.length !== games.length || pairs.length === 0) continue;
    const { data: ours } = await db.from("schedule_matchups").select("home_team_id, away_team_id").eq("league_id", leagueId).eq("week", w);
    const key = (a: string, b: string) => [a, b].sort().join("|");
    const ourSet = new Set((ours ?? []).map((g) => key(g.home_team_id, g.away_team_id)));
    if (ourSet.size === pairs.length && pairs.every((p) => ourSet.has(key(p.home, p.away)))) continue;
    await db.from("schedule_matchups").delete().eq("league_id", leagueId).eq("week", w);
    const { error } = await db.from("schedule_matchups").insert(
      pairs.map((p) => ({ league_id: leagueId, week: w, home_team_id: p.home, away_team_id: p.away, is_playoff: false })),
    );
    if (error) throw new Error(error.message);
    updatedWeeks.push(w);
  }
  return { weeks: weeks.sort((a, b) => a - b), rows: scores.length, unmatched, updatedWeeks };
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
