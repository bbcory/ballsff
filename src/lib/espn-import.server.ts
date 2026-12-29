/**
 * The ESPN-linked league's season in our own tables: schedule_matchups, playoff_seeds and team_week_scores hold
 * ESPN's matchups, seeds, bracket and scores.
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

/** The admin's "import season" button: the same mirror the sweep runs, with a summary. */
export async function importEspnSeason(leagueId: string) {
  const league = await fetchEspnLeague();
  if (league.error) throw new Error(league.error);
  if (league.matchups.length === 0) throw new Error("ESPN returned no matchups for this season.");
  const { map, unmatched } = await mapEspnTeams(leagueId, league);
  await syncEspnFinalScores(leagueId, league);
  return {
    games: league.matchups.filter((m) => m.awayTeamId !== null).length,
    weeksScored: [...new Set(league.matchups.filter((m) => m.week < league.currentWeek && m.winner !== "UNDECIDED").map((m) => m.week))].sort((a, b) => a - b),
    teamsMatched: map.size,
    unmatched,
    currentWeek: league.currentWeek,
  };
}

/**
 * Ongoing: make our schedule, playoff seeds, bracket and past scores say what ESPN says (espn-schedule.ts). ESPN is
 * the source of truth for the linked league. Runs in the ten-minute sweep, at the weekly rollover and nightly; it
 * writes only what differs, so a run with nothing new only reads.
 */
export async function syncEspnFinalScores(leagueId: string, given?: EspnLeague) {
  const db = await admin();
  const league = given ?? (await fetchEspnLeague());
  if (league.error) throw new Error(league.error);
  const { map, unmatched } = await mapEspnTeams(leagueId, league);
  if (map.size === 0) throw new Error("No teams matched to ESPN.");
  const { espnSeeds, espnSchedule, espnScores, sameWeek } = await import("./espn-schedule");
  const { currentWeek } = await import("./lineup.server");
  const { season, week: nowWeek } = await currentWeek();
  // Never last year's league over this year's.
  if (league.season !== season) throw new Error(`ESPN sent season ${league.season}, we are in ${season}.`);
  const now = new Date().toISOString();
  const fail = (error: { message: string } | null) => { if (error) throw new Error(error.message); };

  // 1) Playoff field and tie rule.
  const { data: settings } = await db.from("league_settings").select("schedule_json").eq("league_id", leagueId).maybeSingle();
  const sched = (settings?.schedule_json ?? {}) as Record<string, unknown>;
  const want: Record<string, unknown> = {};
  if (league.playoffs.teams >= 2 && sched["playoff_teams"] !== league.playoffs.teams) want["playoff_teams"] = league.playoffs.teams;
  if (league.playoffs.regularWeeks && sched["regular_season_weeks"] !== league.playoffs.regularWeeks) want["regular_season_weeks"] = league.playoffs.regularWeeks;
  const tie = league.playoffs.tieRule === "TOTAL_POINTS_SCORED" ? "points_for" : league.playoffs.tieRule === "H2H_RECORD" ? "head_to_head" : null;
  if (tie && (sched["tiebreaker"] ?? "points_for") !== tie) want["tiebreaker"] = tie;
  if (Object.keys(want).length) fail((await db.from("league_settings").update({ schedule_json: { ...sched, ...want } as never }).eq("league_id", leagueId)).error);

  // 2) Seeds.
  const seeds = espnSeeds(league, map);
  let seedsChanged = false;
  if (seeds) {
    const { data: ours, error } = await db.from("playoff_seeds").select("team_id, seed, bracket").eq("league_id", leagueId).eq("season", season);
    fail(error);
    const key = (r: { team: string; seed: number; bracket: string }) => `${r.seed}:${r.team}:${r.bracket}`;
    seedsChanged = (ours ?? []).map((r) => key({ team: r.team_id, seed: r.seed, bracket: r.bracket })).sort().join() !== seeds.map(key).sort().join();
    if (seedsChanged) {
      fail((await db.from("playoff_seeds").upsert(seeds.map((x) => ({ league_id: leagueId, season, team_id: x.team, seed: x.seed, bracket: x.bracket })), { onConflict: "league_id,season,team_id" })).error);
      const extra = (ours ?? []).map((r) => r.team_id).filter((id) => !seeds.some((x) => x.team === id));
      if (extra.length) await db.from("playoff_seeds").delete().eq("league_id", leagueId).eq("season", season).in("team_id", extra);
    }
  }

  // 3) Matchups, every week ESPN lists.
  const schedule = espnSchedule(league, map, seeds);
  const { data: saved, error: savedError } = await db.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff, round_name, home_seed, away_seed").eq("league_id", leagueId);
  fail(savedError);
  const updatedWeeks: number[] = [];
  // First, so our own bracket builder leaves these weeks alone from here on (playoffs.server.ts espnWeeks).
  await db.from("site_settings").upsert({ key: "espn_schedule", value: { leagueId, season, weeks: [...schedule.keys()] } as never, updated_at: now }, { onConflict: "key" });
  for (const [w, rows] of schedule) {
    const ours = (saved ?? []).filter((r) => r.week === w).map((r) => ({ home: r.home_team_id, away: r.away_team_id, is_playoff: r.is_playoff, round_name: r.round_name, home_seed: r.home_seed, away_seed: r.away_seed }));
    if (sameWeek(ours, rows)) continue;
    fail((await db.from("schedule_matchups").delete().eq("league_id", leagueId).eq("week", w)).error);
    fail((await db.from("schedule_matchups").insert(rows.map((r) => ({ league_id: leagueId, week: w, home_team_id: r.home, away_team_id: r.away, is_playoff: r.is_playoff, round_name: r.round_name, home_seed: r.home_seed, away_seed: r.away_seed })))).error);
    updatedWeeks.push(w);
  }

  // 4) Scores of weeks that are over.
  const { data: have, error: haveError } = await db.from("team_week_scores").select("team_id, week, actual, is_final").eq("league_id", leagueId).lt("week", nowWeek);
  fail(haveError);
  const old = new Map((have ?? []).map((r) => [`${r.team_id}:${r.week}`, r]));
  const scores = espnScores(league, map, nowWeek)
    .filter((x) => { const o = old.get(`${x.team}:${x.week}`); return !o || Math.abs(Number(o.actual) - x.actual) > 0.001 || (x.final && !o.is_final); })
    .map((x) => ({ league_id: leagueId, team_id: x.team, week: x.week, actual: x.actual, is_final: x.final || old.get(`${x.team}:${x.week}`)?.is_final === true, updated_at: now }));
  if (scores.length) fail((await db.from("team_week_scores").upsert(scores, { onConflict: "league_id,team_id,week" })).error);

  const changed = updatedWeeks.length > 0 || scores.length > 0 || seedsChanged || Object.keys(want).length > 0;
  if (changed) {
    // A round ESPN hasn't listed yet (the title game until it closes the semifinals) comes from the corrected results.
    await (await import("./playoffs.server")).buildPlayoffBracket(leagueId).catch((e) => console.error("[espn] bracket", e));
    // Screens saved from the old numbers.
    for (const like of [`board:v1:${leagueId}:%`, `pickrace:%:${leagueId}:%`]) await db.from("lab_cache").delete().like("key", like).then(() => null, () => null);
    await (db as unknown as import("@supabase/supabase-js").SupabaseClient).from("fantasy_copies").delete().eq("league_id", leagueId).then(() => null, () => null);
  }
  return { weeks: [...new Set(scores.map((x) => x.week))].sort((a, b) => a - b), rows: scores.length, unmatched, updatedWeeks, seedsChanged, changed };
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
