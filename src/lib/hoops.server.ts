/**
 * Basketball fantasy engine: player pool + stat sync from the public NBA feeds,
 * snake draft, daily lineups with tip-off locks, weekly points/category
 * matchups, standings, free agency and trades.
 */
import { pagedQuery } from "@/lib/paged-read";
import type { TopStarter } from "./lineup.server";
import { winChance } from "./win-probability";
import { espnJson } from "./espn-http.server";
import {
  FANTASY_SPORTS,
  isDailySport,
  type DailySport,
  canFill,
  compareCategories,
  formatCategory,
  rotoTable,
  type RotoRow,
  fantasyPoints,
  weightBreakdown,
  sumStats,
  type ScoringFormat,
  type StatLine,
} from "./fantasy-sports";
import { easternDayKey, shiftDate } from "./sports-config";
import { AVG_GAMES_PER_WEEK, HOOPS_WIN, availabilityOf, bestLineup, cappedGames, countsAsStart, startsOverCap, positionLabel, positionRanks, projectLine, rosterStrength, seasonFactor, strengthScores, todayFactor, type Availability } from "./hoops-model";
import { collegeTeamAssetId, currentSeason, espnBase, headshotFor, mapPositions as feedPositions, nextSeasonStart, parseSummary, probablesFrom, rosterAthletes, seasonAverages, seasonStartFloor } from "./daily-feeds.server";
import { dvpGroup } from "./lab-daily";
import { autoLineup, dayAdjusted, expandSlots, lineupLockMode, pickOwnerFor, playValue, rosterCap, savedDayRows, scaleLine, teamForPick, weekDays, weekOf, type HoopsPlayer, type Lineup } from "./daily-engine";
// Re-exported so existing importers of hoops.server keep working.
export { dayAdjusted, playValue, type HoopsPlayer };
import { categoryOdds, matchupWinChance } from "./category-odds";

type Db = { from: (t: string) => any };

export async function db(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}

async function paged<T>(build: (from: number, to: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/* ------------------------------ Player pool ------------------------------ */

function injuryFrom(a: any): string | null {
  const inj = a?.injuries?.[0];
  const s = String(inj?.status ?? inj?.type?.description ?? "").trim();
  return s ? s : null;
}

/**
 * College pool comes from the verified FBS asset import (weekly_fantasy_assets), never a raw ESPN team list,
 * so lower divisions can't leak in. Season averages come from this season's stored box scores.
 */
async function syncCollegePlayers(conn: Db) {
  const [assets, schools] = await Promise.all([
    paged<any>((f, t) => conn.from("weekly_fantasy_assets").select("source_id,kind,name,school_id,position,class_year,status,headshot_url,active").eq("sport", "ncaaf").range(f, t)),
    paged<any>((f, t) => conn.from("college_schools").select("id,code,logo_url").eq("division", "fbs").range(f, t)),
  ]);
  const school = new Map(schools.map((s: any) => [s.id, s]));
  const season = currentSeason("ncaaf");
  const games = await paged<any>((f, t) => conn.from("fantasy_player_games").select("player_id,stats").eq("sport", "ncaaf").gte("game_date", `${season}-08-01`).range(f, t));
  const byPlayer = new Map<string, StatLine[]>();
  for (const g of games) (byPlayer.get(g.player_id) ?? byPlayer.set(g.player_id, []).get(g.player_id)!).push(g.stats);
  const rows = assets.flatMap((a: any) => {
    const sc = school.get(a.school_id);
    if (!sc) return [];
    const id = a.kind === "team_offense" ? collegeTeamAssetId(a.school_id) : a.source_id;
    const lines = byPlayer.get(id) ?? [];
    const tot = sumStats(lines);
    const avg: StatLine = {};
    for (const k of Object.keys(tot)) avg[k] = tot[k]! / Math.max(1, lines.length);
    return [{
      sport: "ncaaf", id, full_name: a.name, team_code: sc.code, team_id: a.school_id,
      positions: a.kind === "team_offense" ? ["TEAM_OFFENSE"] : [a.position],
      jersey: null, headshot_url: a.kind === "team_offense" ? sc.logo_url : headshotFor("ncaaf", a.source_id, a.headshot_url ? { headshot: { href: a.headshot_url } } : undefined),
      injury_status: a.status && !/active/i.test(a.status) ? a.status : null,
      age: null, experience: null, active: a.active !== false,
      season_avg: avg, games_played: lines.length, updated_at: new Date().toISOString(),
    }];
  });
  const injuryChanges = await injuryChangesFor(conn, "ncaaf", rows);
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await conn.from("fantasy_players").upsert(rows.slice(i, i + 500), { onConflict: "sport,id" });
    if (error) throw new Error(error.message);
  }
  const alerts = injuryChanges.length ? await (await import("./hoops-alerts.server")).sendInjuryAlerts(injuryChanges, "ncaaf").catch((e) => ({ error: String(e) })) : null;
  return { players: rows.length, averaged: rows.filter((r: any) => r.games_played > 0).length, alerts };
}

export async function syncDailyPlayers(sport: DailySport) {
  const conn = await db();
  if (sport === "ncaaf") return syncCollegePlayers(conn);
  const BASE_URL = espnBase(sport);
  const teams = await espnJson<any>(`${BASE_URL}/teams`);
  const list: any[] = teams?.sports?.[0]?.leagues?.[0]?.teams ?? [];
  const rows: any[] = [];
  await Promise.all(
    list.map(async (t) => {
      const team = t.team;
      const roster = await espnJson<any>(`${BASE_URL}/teams/${team.id}/roster`);
      for (const a of rosterAthletes(roster)) {
        rows.push({
          sport,
          id: String(a.id),
          full_name: a.fullName ?? a.displayName,
          team_code: team.abbreviation,
          team_id: String(team.id),
          positions: feedPositions(sport, a.position?.abbreviation),
          jersey: a.jersey ?? null,
          headshot_url: headshotFor(sport, String(a.id), a),
          injury_status: injuryFrom(a),
          age: typeof a.age === "number" ? a.age : null,
          experience: typeof a.experience?.years === "number" ? a.experience.years : null,
          active: true,
          updated_at: new Date().toISOString(),
        });
      }
    }),
  );
  if (rows.length < 100) return { players: 0 };
  // Basketball injury changes alert from the ESPN intel sync; the other sports alert from here.
  const injuryChanges = sport === "nba" ? [] : await injuryChangesFor(conn, sport, rows);
  // Basketball positions and injury status come from ESPN's fantasy game (true
  // PG/SG/SF/PF/C eligibility), not the G/F/C on team rosters: keep them for
  // anyone refreshed there in the last 3 days.
  if (sport === "nba") {
    const { data: fresh } = await conn.from("fantasy_players").select("id").eq("sport", "nba").gte("intel_at", new Date(Date.now() - 3 * 86_400_000).toISOString());
    const keep = new Set(((fresh ?? []) as { id: string }[]).map((r) => r.id));
    for (const r of rows) if (keep.has(r.id)) { delete r.positions; delete r.injury_status; }
  }
  await conn.from("fantasy_players").update({ active: false }).eq("sport", sport);
  // Bulk upserts need one key set per batch: rows that keep ESPN's positions go separately.
  for (const batch of [rows.filter((r) => "positions" in r), rows.filter((r) => !("positions" in r))]) {
    for (let i = 0; i < batch.length; i += 500) {
      await conn.from("fantasy_players").upsert(batch.slice(i, i + 500), { onConflict: "sport,id" });
    }
  }
  const averaged = sport === "nba" ? await syncSeasonAverages(conn) : await syncFeedAverages(conn, sport);
  let intel: unknown = null;
  if (sport === "nba") intel = await (await import("./espn-hoops-intel.server")).syncHoopsIntel().catch((e) => ({ error: String(e) }));
  const alerts = injuryChanges.length ? await (await import("./hoops-alerts.server")).sendInjuryAlerts(injuryChanges, sport).catch((e) => ({ error: String(e) })) : null;
  return { players: rows.length, averaged, intel, alerts };
}

/**
 * Injury status changes between what's stored and a fresh roster pull. Only
 * players already stored count (a first pull alerts nobody), and a pull that
 * changes hundreds at once is treated as a feed hiccup, not news.
 */
async function injuryChangesFor(conn: Db, sport: DailySport, rows: { id: string; full_name: string; team_code: string | null; injury_status: string | null }[]) {
  const before = await paged<any>((f, t) => conn.from("fantasy_players").select("id, injury_status").eq("sport", sport).eq("active", true).range(f, t));
  const prev = new Map(before.map((r: any) => [String(r.id), (r.injury_status ?? null) as string | null]));
  const changes = rows
    .filter((r) => prev.has(r.id) && availabilityOf(prev.get(r.id)) !== availabilityOf(r.injury_status))
    .map((r) => ({ id: r.id, name: r.full_name, team: r.team_code, from: prev.get(r.id) ?? null, to: r.injury_status }));
  return changes.length > 150 ? [] : changes;
}

export const syncNbaPlayers = () => syncDailyPlayers("nba");

/**
 * Hockey/baseball season averages. season_avg holds the current season once it
 * has a real sample, otherwise last season (avg_season says which); prior_avg
 * always holds last season, so the projection model (daily-projection.ts) can
 * blend the two by games played. Before migration 0197 the extra columns are
 * skipped and season_avg works as before.
 */
async function syncFeedAverages(conn: Db, sport: DailySport) {
  const season = currentSeason(sport);
  const [cur, prev] = await Promise.all([
    seasonAverages(sport, season).catch(() => new Map<string, { avg: StatLine; gp: number }>()),
    seasonAverages(sport, season - 1).catch(() => new Map<string, { avg: StatLine; gp: number }>()),
  ]);
  // A new season needs a real sample before it replaces last year (recent games blend in meanwhile).
  const meanGp = cur.size ? [...cur.values()].reduce((n, v) => n + v.gp, 0) / cur.size : 0;
  const useCur = cur.size >= 150 && meanGp >= (sport === "mlb" ? 25 : 12);
  const main = useCur ? cur : prev.size >= 150 ? prev : null;
  if (!main) return 0;
  const mainYear = useCur ? season : season - 1;
  const ids = [...new Set([...main.keys(), ...(prev.size >= 150 ? prev.keys() : [])])];
  let split = true;
  const rowFor = (id: string) => {
    const m = main.get(id), pr = prev.get(id);
    const row: Record<string, unknown> = {};
    if (m) { row["season_avg"] = m.avg; row["games_played"] = m.gp; }
    if (split) {
      if (m) row["avg_season"] = mainYear;
      if (pr) { row["prior_avg"] = pr.avg; row["prior_gp"] = pr.gp; }
    }
    return row;
  };
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const results = await Promise.all(batch.map((id) => conn.from("fantasy_players").update(rowFor(id)).eq("sport", sport).eq("id", id)));
    if (split && results.some((r: any) => /prior_avg|prior_gp|avg_season/.test(String(r?.error?.message ?? "")))) {
      // Database without migration 0197: write the classic columns only.
      split = false;
      await Promise.all(batch.map((id) => { const row = rowFor(id); return Object.keys(row).length ? conn.from("fantasy_players").update(row).eq("sport", sport).eq("id", id) : null; }));
    }
  }
  return ids.length;
}

/** Last completed / current season per-game averages for every player (one feed, paged). */
async function syncSeasonAverages(conn: Db) {
  const now = new Date();
  const seasons = [now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear()];
  seasons.push(seasons[0]! - 1);
  let updated = 0;
  for (const season of seasons) {
    const byId = new Map<string, { avg: StatLine; gp: number }>();
    for (let page = 1; page <= 4; page++) {
      const url = `https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&isqualified=false&page=${page}&limit=200&sort=offensive.avgPoints:desc&season=${season}&seasontype=2`;
      const d = await espnJson<any>(url, { timeoutMs: 15_000 });
      if (!d?.athletes?.length) break;
      const names: Record<string, string[]> = {};
      for (const c of d.categories ?? []) names[c.name] = c.names ?? [];
      for (const a of d.athletes) {
        const v: any = {};
        for (const c of a.categories ?? []) {
          (names[c.name] ?? []).forEach((n, i) => (v[n] = Number(c.totals?.[i]) || 0));
        }
        const gp = v.gamesPlayed ?? 0;
        if (!gp) continue;
        byId.set(String(a.athlete.id), {
          gp,
          avg: {
            pts: v.avgPoints ?? 0,
            reb: v.avgRebounds ?? 0,
            ast: v.avgAssists ?? 0,
            stl: v.avgSteals ?? 0,
            blk: v.avgBlocks ?? 0,
            tpm: v.avgThreePointFieldGoalsMade ?? 0,
            to: v.avgTurnovers ?? 0,
            fgm: v.avgFieldGoalsMade ?? 0,
            fga: v.avgFieldGoalsAttempted ?? 0,
            ftm: v.avgFreeThrowsMade ?? 0,
            fta: v.avgFreeThrowsAttempted ?? 0,
            min: v.avgMinutes ?? 0,
          },
        });
      }
      if (page >= (d.pagination?.pages ?? 1)) break;
    }
    // Need a meaningful sample from the current season before trusting it over last year.
    if (byId.size < 150) continue;
    const entries = [...byId.entries()];
    await Promise.all(
      entries.map(([id, s]) =>
        conn.from("fantasy_players").update({ season_avg: s.avg, games_played: s.gp }).eq("sport", "nba").eq("id", id),
      ),
    );
    updated = entries.length;
    break;
  }
  return updated;
}

/* ------------------------------ Game stats ------------------------------ */

/** Pull the scoreboard (start times) and box scores for one Eastern day. */
export async function syncDailyDay(sport: DailySport, day: string) {
  const conn = await db();
  // College: FBS group with a high limit, otherwise the scoreboard only lists ranked games.
  const extra = sport === "ncaaf" ? "&groups=80&limit=300" : "";
  const sb = await espnJson<any>(`${espnBase(sport)}/scoreboard?dates=${day.replace(/-/g, "")}${extra}`);
  const events: any[] = sb?.events ?? [];
  let lines = 0;
  for (const ev of events) {
    const comp = ev.competitions?.[0];
    const home = comp?.competitors?.find((c: any) => c.homeAway === "home")?.team?.abbreviation ?? "";
    const away = comp?.competitors?.find((c: any) => c.homeAway === "away")?.team?.abbreviation ?? "";
    const state = ev.status?.type?.state ?? "pre";
    await conn.from("hoops_game_times").upsert(
      { game_id: String(ev.id), sport, game_date: day, starts_at: ev.date, home_code: home, away_code: away, state, probables: probablesFrom(sport, comp) },
      { onConflict: "game_id" },
    );
    if (state === "pre") continue;
    // Preseason box scores never count: short minutes would skew form, projections and trends.
    if (Number(ev.season?.type) === 1) continue;
    lines += await syncDailyEvent(conn, sport, String(ev.id), day, home, away, state);
  }
  return { games: events.length, lines };
}
export const syncNbaDay = (day: string) => syncDailyDay("nba", day);

/** One game's box score -> fantasy_player_games (same feed Scores uses). */
async function syncDailyEvent(conn: Db, sport: DailySport, id: string, day: string, home: string, away: string, state: string) {
  const sum = await espnJson<any>(`${espnBase(sport)}/summary?event=${id}`);
  const liveState = sum?.header?.competitions?.[0]?.status?.type?.state ?? state;
  const rows = parseSummary(sport, sum).map((l) => ({
    sport,
    player_id: l.playerId,
    game_id: id,
    game_date: day,
    team_code: l.code,
    opp_code: l.code === home ? away : home,
    stats: l.stats,
    final: liveState === "post",
    updated_at: new Date().toISOString(),
  }));
  if (rows.length) await conn.from("fantasy_player_games").upsert(rows, { onConflict: "sport,player_id,game_id" });
  if (liveState !== state) await conn.from("hoops_game_times").update({ state: liveState }).eq("game_id", id);
  return rows.length;
}

const liveLast: Partial<Record<DailySport, number>> = {};
const liveFlight: Partial<Record<DailySport, Promise<unknown> | null>> = {};
/**
 * Fast path while games are on: refresh only today's in-progress games so
 * matchup points move with the Scores box score instead of waiting for cron.
 */
export function syncDailyLive(sport: DailySport) {
  const inFlight = liveFlight[sport];
  if (inFlight) return inFlight;
  if (Date.now() - (liveLast[sport] ?? 0) < 8_000) return Promise.resolve(null);
  liveLast[sport] = Date.now();
  const run = (async () => {
    const conn = await db();
    const day = easternDayKey();
    const { data } = await conn.from("hoops_game_times").select("game_id,game_date,starts_at,home_code,away_code,state").eq("sport", sport).in("game_date", [day, shiftDate(day, -1)]);
    const now = Date.now();
    const live = (data ?? []).filter((g: any) => g.state === "in" || (g.state === "pre" && g.starts_at && new Date(g.starts_at).getTime() <= now));
    for (const g of live) {
      await syncDailyEvent(conn, sport, g.game_id, g.game_date, g.home_code, g.away_code, g.state).catch(() => 0);
    }
    return live.length;
  })().finally(() => (liveFlight[sport] = null));
  liveFlight[sport] = run;
  return run;
}
export const syncNbaLive = () => syncDailyLive("nba");

const seasonTried: Partial<Record<DailySport, number>> = {};

/** Cron entry: yesterday + today (live), plus the next 7 days of start times. */
export async function refreshDailySport(sport: DailySport, opts: { players?: boolean } = {}) {
  const today = easternDayKey();
  const out: any = {};
  if (opts.players) {
    out.players = await syncDailyPlayers(sport);
    if (sport === "nba") {
      // Nightly: football dynasty trade-market values ride along with the basketball player refresh.
      const { refreshDynastyValues } = await import("./dynasty.server");
      out.dynasty = await refreshDynastyValues();
    }
  }
  if (sport === "nba" && !opts.players) {
    // First run after the overhaul: pull ESPN fantasy intel right away instead of waiting for its job.
    const conn = await db();
    const { count } = await conn.from("fantasy_players").select("id", { count: "exact", head: true }).eq("sport", "nba").not("intel_at", "is", null);
    if (!count) out.intel = await (await import("./espn-hoops-intel.server")).syncHoopsIntel().catch((e) => ({ error: String(e) }));
  }
  if (sport !== "ncaaf" && !opts.players && Date.now() - (seasonTried[sport] ?? 0) > 6 * 3_600_000) {
    // Full-season schedule once (week grid, future weeks, fantasy-playoff games), then nightly.
    // Offseason feeds have no future games, so retry at most every 6 hours, not every run.
    const conn = await db();
    const { count: future } = await conn.from("hoops_game_times").select("game_id", { count: "exact", head: true }).eq("sport", sport).gte("game_date", shiftDate(today, 30));
    if (!future) {
      seasonTried[sport] = Date.now();
      out.season = await syncSeasonSchedule(sport).catch((e) => ({ error: String(e) }));
    }
  }
  if (sport !== "ncaaf" && opts.players) out.season = await syncSeasonSchedule(sport).catch((e) => ({ error: String(e) }));
  if (sport === "nba" && opts.players) {
    out.minutes = await (await import("./hoops-alerts.server")).sendMinutesAlerts().catch((e) => ({ error: String(e) }));
  }
  out.yesterday = await syncDailyDay(sport, shiftDate(today, -1));
  out.today = await syncDailyDay(sport, today);
  for (let i = 1; i <= 7; i++) await syncDailyDay(sport, shiftDate(today, i));
  // Today's probable pitchers / starting goalies just refreshed: warn lineups that have the wrong one in.
  if (sport === "mlb" || sport === "nhl") out.probables = await (await import("./hoops-alerts.server")).sendProbableAlerts(sport).catch((e) => ({ error: String(e) }));
  // Projection accuracy: save today's projections before games start, grade finished days.
  out.accuracy = await logDailyProjections(sport).catch((e) => ({ error: String(e) }));
  // Knockout leagues: cut the lowest team once the week's last game is final.
  if (sport !== "ncaaf") out.knockout = await (await import("./knockout.server")).runDailyKnockoutChops(sport).catch((e) => ({ error: String(e) }));
  if (sport === "nba" && (opts.players || new Date().getUTCMinutes() % 30 < 5)) {
    const { buildNbaDailyProjections, gradeNbaProjections } = await import("./nba-projections.server");
    out.graded = await gradeNbaProjections().catch((e) => String(e));
    out.projections = await buildNbaDailyProjections().catch((e) => String(e));
  }
  return out;
}
export const refreshNba = (opts: { players?: boolean } = {}) => refreshDailySport("nba", opts);

/**
 * Every team's full regular-season schedule (NBA, NHL and MLB team feeds) into
 * hoops_game_times, so week grids, future weeks and fantasy-playoff schedules
 * know every game. Only upcoming games are inserted (as "pre"); existing rows
 * only get a moved start time while still upcoming — live/final state is never
 * touched, and an offseason feed that still lists last season adds nothing.
 */
export const syncNbaSeasonSchedule = () => syncSeasonSchedule("nba");
export async function syncSeasonSchedule(sport: Exclude<DailySport, "ncaaf">) {
  const conn = await db();
  const base = espnBase(sport);
  const today = easternDayKey();
  const teams = await espnJson<any>(`${base}/teams`);
  const list: any[] = teams?.sports?.[0]?.leagues?.[0]?.teams ?? [];
  const games = new Map<string, { game_id: string; sport: string; game_date: string; starts_at: string; home_code: string; away_code: string; state: string }>();
  for (let i = 0; i < list.length; i += 6) {
    await Promise.all(list.slice(i, i + 6).map(async (t) => {
      const sched = await espnJson<any>(`${base}/teams/${t.team.id}/schedule?seasontype=2`, { timeoutMs: 15_000 });
      for (const ev of sched?.events ?? []) {
        const comp = ev.competitions?.[0];
        const home = comp?.competitors?.find((c: any) => c.homeAway === "home")?.team?.abbreviation;
        const away = comp?.competitors?.find((c: any) => c.homeAway === "away")?.team?.abbreviation;
        if (!ev.id || !ev.date || !home || !away) continue;
        games.set(String(ev.id), { game_id: String(ev.id), sport, game_date: easternDayKey(new Date(ev.date)), starts_at: ev.date, home_code: home, away_code: away, state: comp?.status?.type?.state ?? "pre" });
      }
    }));
  }
  // A real season: 1,230 NBA, 1,312 NHL, 2,430 MLB games. A short list means a feed hiccup.
  if (games.size < 500) return { games: games.size, inserted: 0 };
  const have = new Map<string, { starts_at: string; state: string }>();
  for (let from = 0; from < 20000; from += 1000) {
    const { data } = await conn.from("hoops_game_times").select("game_id, starts_at, state").eq("sport", sport).range(from, from + 999);
    for (const r of data ?? []) have.set(r.game_id, { starts_at: r.starts_at, state: r.state });
    if (!data || data.length < 1000) break;
  }
  const insert = [...games.values()].filter((g) => !have.has(g.game_id) && g.game_date >= today && g.state === "pre").map((g) => ({ ...g, state: "pre" }));
  for (let i = 0; i < insert.length; i += 500) await conn.from("hoops_game_times").upsert(insert.slice(i, i + 500), { onConflict: "game_id", ignoreDuplicates: true });
  let moved = 0;
  for (const g of games.values()) {
    const h = have.get(g.game_id);
    if (h && h.state === "pre" && Date.parse(h.starts_at) !== Date.parse(g.starts_at)) {
      await conn.from("hoops_game_times").update({ starts_at: g.starts_at, game_date: g.game_date }).eq("game_id", g.game_id);
      moved += 1;
    }
  }
  return { games: games.size, inserted: insert.length, moved };
}

/* ------------------------------ League helpers ------------------------------ */

export async function assertMember(leagueId: string, userId: string) {
  const conn = await db();
  const { data } = await conn
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role as string;
}

async function isCommish(leagueId: string, userId: string) {
  return (await assertMember(leagueId, userId)) === "commissioner";
}

async function leagueBundle(leagueId: string) {
  const conn = await db();
  const [{ data: league }, { data: settings }, { data: teams }, { data: hl }] = await Promise.all([
    conn.from("leagues").select("id,name,sport,scoring_format,status,league_format").eq("id", leagueId).single(),
    conn.from("league_settings").select("roster_slots_json,scoring_json,categories_json,college_json,schedule_json,lock_lineups_at,dynasty_json").eq("league_id", leagueId).maybeSingle(),
    conn.from("teams_v2").select("id,name,abbr,logo_url,owner_user_id,draft_slot").eq("league_id", leagueId).order("created_at"),
    conn.from("hoops_leagues").select("*").eq("league_id", leagueId).maybeSingle(),
  ]);
  if (!league || !isDailySport(league.sport)) throw new Error("This league doesn't use daily lineups.");
  const sport = league.sport as DailySport;
  const def = FANTASY_SPORTS[sport];
  let state = hl;
  if (!state) {
    // Season length: hockey and baseball run longer regular seasons than basketball.
    // College: 14 regular weeks, plus conference-championship and bowl weeks when the league opts in.
    const cfb = league.sport === "ncaaf" ? (await import("./college-fantasy")).normalizeCollegeRules(settings?.college_json) : null;
    const weeks = league.sport === "nhl" ? 22 : league.sport === "mlb" ? 24 : cfb ? 14 + (cfb.championshipWeek ? 1 : 0) + (cfb.bowlWeek ? 1 : 0) : 20;
    const { data } = await conn.from("hoops_leagues").insert({ league_id: leagueId, weeks }).select("*").single();
    state = data;
  }
  const slotsRaw = settings?.roster_slots_json;
  const slots: { slot: string; count: number }[] = Array.isArray(slotsRaw) && slotsRaw.length ? slotsRaw : def.defaultSlots;
  let weights: Record<string, number> =
    settings?.scoring_json && typeof settings.scoring_json === "object" && Object.keys(def.defaultPoints).some((k) => k in settings.scoring_json)
      ? settings.scoring_json
      : def.defaultPoints;
  if (sport === "ncaaf") {
    // College: player weights from scoring, Team Offense weights persisted separately in college rules.
    const { normalizeCollegeRules } = await import("./college-fantasy");
    const player: Record<string, number> = {};
    for (const [k, v] of Object.entries(def.defaultPoints)) {
      const stored = (weights as Record<string, unknown>)[k];
      player[k] = typeof stored === "number" && Number.isFinite(stored) ? stored : v;
    }
    weights = { ...player, ...(normalizeCollegeRules(settings?.college_json).teamScoring ?? {}) };
  }
  const categories: string[] = Array.isArray(settings?.categories_json) && settings.categories_json.some((k: string) => def.categories.some((c) => c.key === k)) ? settings.categories_json : def.defaultCategories;
  const isDynasty = league.league_format === "dynasty" || league.league_format === "keeper";
  // College eligibility: Team Offense only when the league starts one; Power Four pools exclude other schools.
  let eligible: ((p: { team: string | null; positions: string[] }) => boolean) | null = null;
  if (sport === "ncaaf") {
    const { normalizeCollegeRules, collegePoolIncludes } = await import("./college-fantasy");
    const rules = normalizeCollegeRules(settings?.college_json);
    const teamOffense = slots.some((x) => x.slot === "TEAM_OFFENSE" && x.count > 0);
    let codes: Set<string> | null = null;
    if (rules.pool === "power_four") {
      const { data: schools } = await conn.from("college_schools").select("id,code,conference,division");
      codes = new Set((schools ?? []).filter((x: any) => collegePoolIncludes("power_four", x.division, x.conference, x.id)).map((x: any) => x.code));
    }
    eligible = (p) => (teamOffense || !p.positions.includes("TEAM_OFFENSE")) && (!codes || codes.has(p.team ?? ""));
  }
  // Best ball: nobody sets lineups; each day's best scorers start (points once a game starts, projection before).
  const bestBall = Boolean((settings?.schedule_json as { best_ball?: unknown } | null)?.best_ball);
  // Lineup locks: each player at his own game (default), the whole lineup at the day's first
  // game, or one lineup for the whole week that locks at the week's first game.
  const lockMode = lineupLockMode(settings?.lock_lineups_at);
  // Hockey/baseball matchup factors (cached), applied to day values.
  const opp = sport === "nhl" || sport === "mlb" ? await opponentMap(conn, sport) : null;
  // Per-request memo (weekShared): one bundle serves one request, so nothing goes stale.
  const memo = new Map<string, Promise<unknown>>();
  // Dynasty rules (rookie rounds, pick years, order rule) — the same settings football uses.
  const { normalizeDynasty, clampDynasty } = await import("./dynasty");
  const dynasty = clampDynasty(normalizeDynasty(settings?.dynasty_json));
  return { conn, league, sport, def, teams: (teams ?? []) as Team[], state, slots, weights, categories, format: league.scoring_format as ScoringFormat, isDynasty, eligible, bestBall, lockMode, opp, memo, standingsRules: { median: Boolean((settings?.schedule_json as { median_game?: unknown } | null)?.median_game), wildcards: Number((settings?.schedule_json as { points_wildcards?: unknown } | null)?.points_wildcards ?? 0) || 0 }, dynasty, dynastyJson: (settings?.dynasty_json ?? {}) as Record<string, unknown> };
}

type Bundle = Awaited<ReturnType<typeof leagueBundle>>;

/** The league bundle for other daily-sport modules (dynasty HQ, rollover). */
export const hoopsLeagueBundle = (leagueId: string) => leagueBundle(leagueId);


/**
 * When a player's lineup spot locks on a day: at his own game (per-player
 * leagues), at the day's first game, or at the week's first game (weekly
 * leagues). Null = no game, so nothing locks him that day (per-player only).
 */
async function lockClock(b: Bundle, day: string): Promise<(team: string | null | undefined) => number | null> {
  const sched = (await gamesOn(b.conn, [day], b.sport)).get(day) ?? new Map<string, DayGame>();
  if (b.lockMode === "player") return (team) => { const g = team ? sched.get(team) : null; return g ? Date.parse(g.starts) : null; };
  let first = Infinity;
  if (b.lockMode === "day") {
    for (const g of sched.values()) first = Math.min(first, Date.parse(g.starts));
  } else if (b.state.season_start) {
    const days = weekDays(b.state.season_start as string, weekOf(b.state.season_start, day));
    const week = await gamesOn(b.conn, days, b.sport);
    for (const m of week.values()) for (const g of m.values()) first = Math.min(first, Date.parse(g.starts));
  }
  return () => (Number.isFinite(first) ? first : null);
}

/* ------------------------------ Draft ordering (board / dynasty / rookies) ------------------------------ */

/** Order the pool the way the draft room should list it: rookies-only for rookie drafts, dynasty value for dynasty startups, otherwise the admin's published basketball board, then projection. */
async function draftPool(b: Bundle, pool: HoopsPlayer[]): Promise<HoopsPlayer[]> {
  if (b.eligible) pool = pool.filter(b.eligible);
  // Use this league's scored live production, never a default-scoring board.
  const { dynastyAgeMultiplier, nbaCurveKey } = await import("./dynasty-rank");
  const score = (p: HoopsPlayer) => b.isDynasty
    ? b.sport === "nba" ? p.value * dynastyAgeMultiplier(nbaCurveKey(p.positions), p.age, p.experience) : dynastyScore(p)
    : p.value;
  const sorted = [...pool].sort((x, y) => score(y) - score(x) || x.rank - y.rank);
  const eligible = b.state.draft_kind === "rookie" ? sorted.filter((p) => p.experience === 0) : sorted;
  return eligible.map((p, i) => ({ ...p, rank: i + 1 }));
}

/** Hockey/baseball dynasty value: production now, weighted toward youth. */
export function dynastyScore(p: { proj: number; value?: number; age: number | null }) {
  const age = p.age ?? 28;
  const curve = age <= 23 ? 1.25 : age <= 26 ? 1.12 : age <= 29 ? 1 : age <= 32 ? 0.82 : 0.6;
  return (p.value ?? p.proj) * curve;
}

/** Admin-published draft board for any daily sport. */
export async function boardRanks(conn: Db, sport: DailySport) {
  if (sport === "nba") return nbaBoardRanks(conn);
  const rows = await paged<any>((f, t) => conn.from("daily_rank_board").select("player_id,rank").eq("sport", sport).range(f, t));
  return new Map<string, number>(rows.map((r) => [r.player_id, r.rank]));
}

export async function nbaBoardRanks(conn: Db) {
  const rows = await paged<any>((f, t) => conn.from("nba_rank_board").select("player_id,rank").range(f, t));
  return new Map<string, number>(rows.map((r) => [r.player_id, r.rank]));
}

/**
 * Make sure every team owns its own rookie picks: the league's rookie rounds for
 * each of its pick years (Dynasty settings; 2 rounds × 3 years by default). Existing
 * picks (and trades of them) are never touched.
 */
export async function ensureHoopsPicks(b: Bundle) {
  if (!b.isDynasty || !b.teams.length) return;
  const season = b.state.season as number;
  // Leagues that never saved rookie rounds keep the old 2 (football's default is 4).
  const rounds = typeof b.dynastyJson["rookieRounds"] === "number" ? Math.max(1, Math.min(7, b.dynasty.rookieRounds)) : 2;
  const years = Math.max(1, Math.min(5, b.dynasty.pickYears || 3));
  const rows: any[] = [];
  for (let s = season + 1; s <= season + years; s++)
    for (let r = 1; r <= rounds; r++)
      for (const t of b.teams) rows.push({ league_id: b.league.id, season: s, round: r, original_team: t.id, owner_team: t.id });
  await b.conn.from("hoops_draft_picks").upsert(rows, { onConflict: "league_id,season,round,original_team", ignoreDuplicates: true });
}

interface Team { id: string; name: string; abbr: string; logo_url: string | null; owner_user_id: string | null }


const poolCache = new Map<string, { at: number; pool: Promise<HoopsPlayer[]> }>();
/** How long a loaded pool is reused. Players and averages change on the nightly/2-hourly syncs; injuries within minutes. */
const POOL_TTL = 90_000;

/**
 * The sport's player pool scored with these weights. Reused for 90 seconds per
 * sport + scoring (it reads every active player and weeks of box scores), so a
 * screen that asks for the scoreboard, a team week and the matchup builds it
 * once. Callers must not mutate the players.
 */
export function loadPool(conn: Db, weights: Record<string, number>, sport: DailySport = "nba"): Promise<HoopsPlayer[]> {
  const key = `${sport}:${JSON.stringify(Object.entries(weights).sort())}`;
  const hit = poolCache.get(key);
  if (hit && Date.now() - hit.at < POOL_TTL) return hit.pool;
  const pool = loadPoolFresh(conn, weights, sport);
  poolCache.set(key, { at: Date.now(), pool });
  pool.catch(() => poolCache.delete(key));
  if (poolCache.size > 40) for (const [k, v] of poolCache) if (Date.now() - v.at >= POOL_TTL) poolCache.delete(k);
  return pool;
}

async function loadPoolFresh(conn: Db, weights: Record<string, number>, sport: DailySport): Promise<HoopsPlayer[]> {
  if (sport === "nba") return loadHoopsPool(conn, weights);
  if (sport === "nhl" || sport === "mlb") return loadModelPool(conn, weights, sport);
  const rows = await paged<any>((f, t) =>
    conn.from("fantasy_players").select("id,full_name,team_code,positions,headshot_url,injury_status,season_avg,games_played,age,experience").eq("sport", sport).eq("active", true).range(f, t),
  );
  // Recent form: last 21 days of box scores.
  const since = shiftDate(easternDayKey(), -21);
  const recent = await paged<any>((f, t) =>
    conn.from("fantasy_player_games").select("player_id,stats").eq("sport", sport).gte("game_date", since).range(f, t),
  );
  const recentBy = new Map<string, StatLine[]>();
  for (const r of recent) (recentBy.get(r.player_id) ?? recentBy.set(r.player_id, []).get(r.player_id)!).push(r.stats);
  const players = rows.map((r) => {
    const season = (r.season_avg ?? {}) as StatLine;
    // Skip short-minute games (preseason, blowouts, early exits) so they can't drag a star down.
    const seasonMin = typeof season["min"] === "number" ? season["min"] : 0;
    const rec = (recentBy.get(r.id) ?? []).filter((g) => !(seasonMin >= 15 && typeof g["min"] === "number" && g["min"] < seasonMin * 0.75));
    let avg = season;
    if (rec.length >= 3) {
      const tot = sumStats(rec);
      const recAvg: StatLine = {};
      for (const k of Object.keys(tot)) recAvg[k] = tot[k]! / rec.length;
      avg = {};
      const keys = new Set([...Object.keys(season), ...Object.keys(recAvg)]);
      // Recent form earns weight with sample size: 3 games barely move a full season.
      const w = Object.keys(season).length ? 0.45 * Math.min(1, rec.length / 8) : 1;
      for (const k of keys) avg[k] = (season[k] ?? 0) * (1 - w) + (recAvg[k] ?? 0) * w;
    }
    const out = /^out|injured|suspen/i.test(r.injury_status ?? "") ? 0.35 : 1;
    return {
      id: r.id,
      name: r.full_name,
      team: r.team_code,
      positions: r.positions ?? [],
      headshot: r.headshot_url,
      injury: r.injury_status,
      avg,
      proj: Math.round(fantasyPoints(avg, weights) * out * 10) / 10,
      value: 0,
      gp: r.games_played ?? 0,
      age: r.age ?? null,
      experience: r.experience ?? null,
      rank: 0,
    } satisfies HoopsPlayer;
  });
  for (const p of players) p.value = Math.round(playValue(sport, p) * 100) / 100;
  players.sort((a, b) => b.value - a.value);
  players.forEach((p, i) => (p.rank = i + 1));
  return players;
}

/**
 * Basketball pool: per-game line from ESPN's season projection, this season's
 * averages and the last 10 box scores (hoops-model.projectLine), scored with the
 * league's weights. `proj` is a healthy per-game number; `value` is the season
 * value used for ranks and trades (Out players keep half); ranks are by value,
 * overall and at every eligible position.
 */
let intelTried = 0;
async function readHoopsRows(conn: Db): Promise<any[]> {
  try {
    return await paged<any>((f, t) =>
      conn.from("fantasy_players").select("id,full_name,team_code,positions,headshot_url,injury_status,season_avg,games_played,age,experience,intel,intel_at").eq("sport", "nba").eq("active", true).range(f, t),
    );
  } catch {
    // The intel columns arrive with migration 0176; until it's applied, run on the old columns.
    return paged<any>((f, t) =>
      conn.from("fantasy_players").select("id,full_name,team_code,positions,headshot_url,injury_status,season_avg,games_played,age,experience").eq("sport", "nba").eq("active", true).range(f, t),
    );
  }
}

async function loadHoopsPool(conn: Db, weights: Record<string, number>): Promise<HoopsPlayer[]> {
  let rows = await readHoopsRows(conn);
  // First open after the overhaul: no player has ESPN fantasy intel (true positions,
  // projections) yet — pull it now instead of waiting for the scheduled job. Once per 10 min per server.
  if (rows.length && rows.every((r) => !r.intel_at) && "intel_at" in rows[0] && Date.now() - intelTried > 10 * 60_000) {
    intelTried = Date.now();
    const { runJob } = await import("./job-guard.server");
    const r = await runJob("refresh-hoops-intel", 110_000, async () => (await import("./espn-hoops-intel.server")).syncHoopsIntel()).catch((e) => { console.error("[hoops] first intel sync", e); return null; });
    if (r && !r.skipped) rows = await readHoopsRows(conn);
  }
  const since = shiftDate(easternDayKey(), -30);
  const recent = await paged<any>((f, t) =>
    conn.from("fantasy_player_games").select("player_id,game_date,stats").eq("sport", "nba").eq("final", true).gte("game_date", since).range(f, t),
  );
  const recentBy = new Map<string, { d: string; s: StatLine }[]>();
  for (const r of recent) (recentBy.get(r.player_id) ?? recentBy.set(r.player_id, []).get(r.player_id)!).push({ d: r.game_date, s: r.stats });
  for (const list of recentBy.values()) list.sort((a, b) => (a.d < b.d ? 1 : -1));
  const players: HoopsPlayer[] = rows.map((r) => {
    const intel = (r.intel ?? {}) as import("./espn-hoops-intel.server").HoopsIntel;
    const seasonAvg = (r.season_avg ?? {}) as StatLine;
    // Season averages: ESPN's season split when it is fresh, else the stats feed's.
    const season = intel.season?.gp ? intel.season : (seasonAvg["min"] ?? 0) > 0 && (r.games_played ?? 0) > 0 ? { avg: seasonAvg, gp: r.games_played as number } : null;
    const proj = projectLine({ prior: intel.proj ?? null, season, recent: (recentBy.get(r.id) ?? []).map((x) => x.s), lastSeason: null });
    const availability = availabilityOf(r.injury_status);
    const perGame = Math.round(fantasyPoints(proj.line, weights) * 10) / 10;
    const intelRank = intel.rater ?? null;
    return {
      id: r.id,
      name: r.full_name,
      team: r.team_code,
      positions: (r.positions ?? []) as string[],
      headshot: r.headshot_url,
      injury: r.injury_status,
      avg: proj.line,
      proj: perGame,
      value: Math.round(perGame * seasonFactor(availability) * Math.min(1, (proj.evidence + 3) / 10) * 100) / 100,
      gp: season?.gp ?? (r.games_played ?? 0),
      age: r.age ?? null,
      experience: r.experience ?? null,
      rank: 0,
      availability,
      basis: proj.basis,
      market: { owned: intel.owned ?? null, started: intel.started ?? null, adp: intel.adp ?? null, rank: intelRank?.rank ?? null, posRank: intelRank?.posRank ?? null, draftRank: intel.draftRank ?? null },
    };
  });
  players.sort((a, b) => b.value - a.value);
  const ranks = positionRanks(players);
  players.forEach((p, i) => {
    p.rank = ranks.get(p.id)?.overall ?? i + 1;
    p.posRanks = ranks.get(p.id)?.byPos ?? {};
  });
  return players;
}

/**
 * Hockey and baseball pool on the projection model (daily-projection.ts): last
 * season as the prior, this season by games played, recent box scores on top.
 */
async function loadModelPool(conn: Db, weights: Record<string, number>, sport: "nhl" | "mlb"): Promise<HoopsPlayer[]> {
  const { projectDailyLine } = await import("./daily-projection");
  // select * so a database without migration 0197 (prior_avg, avg_season) still loads.
  const rows = await paged<any>((f, t) => conn.from("fantasy_players").select("*").eq("sport", sport).eq("active", true).range(f, t));
  const since = shiftDate(easternDayKey(), -40);
  const recent = await paged<any>((f, t) => conn.from("fantasy_player_games").select("player_id,game_date,stats").eq("sport", sport).gte("game_date", since).range(f, t));
  const recentBy = new Map<string, { d: string; s: StatLine }[]>();
  for (const r of recent) (recentBy.get(r.player_id) ?? recentBy.set(r.player_id, []).get(r.player_id)!).push({ d: r.game_date, s: r.stats ?? {} });
  const cur = currentSeason(sport);
  const players = rows.map((r) => {
    const positions: string[] = r.positions ?? [];
    const arm = sport === "mlb" ? positions.length > 0 && positions.every((x) => x === "SP" || x === "RP") : positions.includes("G");
    const avg = (r.season_avg ?? {}) as StatLine;
    const hasAvg = Object.keys(avg).length > 0 && (r.games_played ?? 0) > 0;
    // Old rows don't say which season season_avg is: treat it as this season, like before.
    const seasonIsCurrent = r.avg_season == null || Number(r.avg_season) === cur;
    const season = hasAvg && seasonIsCurrent ? { avg, gp: r.games_played as number } : null;
    const lastSeason = r.prior_avg && (r.prior_gp ?? 0) > 0 ? { avg: r.prior_avg as StatLine, gp: r.prior_gp as number } : hasAvg && !seasonIsCurrent ? { avg, gp: r.games_played as number } : null;
    const games = (recentBy.get(r.id) ?? []).sort((a, b) => b.d.localeCompare(a.d)).map((g) => g.s);
    const line = projectDailyLine({ sport, arm, season, lastSeason, recent: games }).line;
    const out = /^out|injured|suspen/i.test(r.injury_status ?? "") ? 0.35 : 1;
    return {
      id: r.id,
      name: r.full_name,
      team: r.team_code,
      positions,
      headshot: r.headshot_url,
      injury: r.injury_status,
      avg: line,
      proj: Math.round(fantasyPoints(line, weights) * out * 10) / 10,
      value: 0,
      gp: season?.gp ?? lastSeason?.gp ?? 0,
      age: r.age ?? null,
      experience: r.experience ?? null,
      rank: 0,
    } satisfies HoopsPlayer;
  });
  for (const p of players) p.value = Math.round(playValue(sport, p) * 10) / 10;
  players.sort((a, b) => b.value - a.value);
  players.forEach((p, i) => (p.rank = i + 1));
  return players;
}

const oppCache = new Map<string, { at: number; map: Promise<Map<string, number>> }>();
/**
 * Matchup factors for hockey/baseball (30-minute cache): fantasy points each
 * team allowed to each position group over the last 30 days vs the league
 * average, shrunk and capped (daily-projection.opponentFactors).
 */
function opponentMap(conn: Db, sport: "nhl" | "mlb"): Promise<Map<string, number>> {
  const hit = oppCache.get(sport);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.map;
  const map = (async () => {
    const { opponentFactors } = await import("./daily-projection");
    const { dvpGroup } = await import("./lab-daily");
    const W = FANTASY_SPORTS[sport].defaultPoints as Record<string, number>;
    const since = shiftDate(easternDayKey(), -30);
    const [logs, ps] = await Promise.all([
      paged<any>((f, t) => conn.from("fantasy_player_games").select("player_id,game_id,opp_code,stats").eq("sport", sport).eq("final", true).gte("game_date", since).range(f, t)),
      paged<any>((f, t) => conn.from("fantasy_players").select("id,positions").eq("sport", sport).range(f, t)),
    ]);
    const pos = new Map(ps.map((p: any) => [String(p.id), (p.positions ?? []) as string[]]));
    return opponentFactors(logs.filter((l: any) => pos.has(String(l.player_id))).map((l: any) => ({ opp: l.opp_code ?? "", group: dvpGroup(pos.get(String(l.player_id))!, sport), pts: fantasyPoints(l.stats ?? {}, W), game: String(l.game_id) })));
  })().catch(() => new Map<string, number>());
  oppCache.set(sport, { at: Date.now(), map });
  return map;
}

async function rosters(conn: Db, leagueId: string) {
  const { data } = await conn.from("fantasy_rosters").select("team_id,player_id").eq("league_id", leagueId);
  const by = new Map<string, string[]>();
  for (const r of data ?? []) (by.get(r.team_id) ?? by.set(r.team_id, []).get(r.team_id)!).push(r.player_id);
  return by;
}

/** Players stashed on a dynasty taxi squad (fantasy_rosters.taxi, 0263). Empty before the migration. */
export async function hoopsTaxiIds(conn: Db, leagueId: string): Promise<Set<string>> {
  const { data, error } = await conn.from("fantasy_rosters").select("player_id").eq("league_id", leagueId).eq("taxi", true);
  if (error) return new Set();
  return new Set((data ?? []).map((r: any) => String(r.player_id)));
}

/**
 * Rosters without taxi players: who can be in a lineup and counts against the
 * roster limit. Ownership checks (trades, drops, who's a free agent) use rosters().
 */
async function activeRosters(conn: Db, leagueId: string) {
  const [all, taxi] = await Promise.all([rosters(conn, leagueId), hoopsTaxiIds(conn, leagueId)]);
  if (!taxi.size) return all;
  return new Map([...all].map(([team, ids]) => [team, ids.filter((id) => !taxi.has(id))]));
}



type SavedLineupRow = { lineup_date: string; slot: string; slot_index: number; player_id: string };

/**
 * Reads every team's week shares: the schedule, every rostered player's box
 * scores for the week, saved lineups (latest first, with 45 days of lead-in so
 * carried-forward lineups are found) and basketball's saved projections. Kept
 * on the bundle, so one request reads them once instead of once per team.
 */
function weekShared(b: Bundle, week: number, days: string[], ros: Map<string, string[]>) {
  const key = `week:${week}`;
  const hit = b.memo.get(key);
  if (hit) return hit as ReturnType<typeof loadWeekShared>;
  const p = loadWeekShared(b, days, ros);
  b.memo.set(key, p);
  return p;
}
async function loadWeekShared(b: Bundle, days: string[], ros: Map<string, string[]>) {
  const ids = [...new Set([...ros.values()].flat())];
  const today = easternDayKey();
  const [lines, sched, lineupRows, dproj] = await Promise.all([
    (async () => {
      const out: { player_id: string; game_date: string; stats: StatLine }[] = [];
      for (let i = 0; i < ids.length; i += 300) {
        const { data } = await b.conn.from("fantasy_player_games").select("player_id,game_date,stats").eq("sport", b.sport).in("player_id", ids.slice(i, i + 300)).gte("game_date", days[0]).lte("game_date", days[6]);
        out.push(...((data ?? []) as typeof out));
      }
      return out;
    })(),
    gamesOn(b.conn, days, b.sport),
    paged<SavedLineupRow & { team_id: string }>((f, t) => b.conn.from("daily_lineups").select("team_id,lineup_date,slot,slot_index,player_id").eq("league_id", b.league.id).gte("lineup_date", shiftDate(days[0]!, -45)).lte("lineup_date", days[6]).order("lineup_date", { ascending: false }).range(f, t)),
    dayProjections(b.sport, b.conn, days.filter((d) => d >= today), ids),
  ]);
  // Players who were in a lineup this week but are on no roster now (dropped, released):
  // their games those days still count for the team that started them.
  const rostered = new Set(ids);
  const gone = [...new Set(lineupRows.filter((r) => r.lineup_date >= days[0]! && r.lineup_date <= days[6]! && !rostered.has(r.player_id)).map((r) => r.player_id))];
  for (let i = 0; i < gone.length; i += 300) {
    const { data } = await b.conn.from("fantasy_player_games").select("player_id,game_date,stats").eq("sport", b.sport).in("player_id", gone.slice(i, i + 300)).gte("game_date", days[0]).lte("game_date", days[6]);
    lines.push(...((data ?? []) as typeof lines));
  }
  const lineups = new Map<string, SavedLineupRow[]>();
  for (const r of lineupRows) (lineups.get(r.team_id) ?? lineups.set(r.team_id, []).get(r.team_id)!).push(r);
  return { lines, sched, lineups, dproj };
}

/* ------------------------------ Draft ------------------------------ */


function nextMonday(from: string) {
  let d = from;
  for (let i = 0; i < 8; i++) {
    const [y, m, dd] = d.split("-").map(Number);
    if (new Date(Date.UTC(y!, m! - 1, dd!)).getUTCDay() === 1 && d > from) return d;
    d = shiftDate(d, 1);
  }
  return d;
}

async function finishDraft(conn: Db, leagueId: string, teams: Team[], weeks: number, s?: any, sport: DailySport = "nba") {
  const rookie = s?.draft_kind === "rookie";
  const floor = seasonStartFloor(sport);
  // After a rookie draft the new season starts with the real one (opening week),
  // not next Monday — a summer rookie draft used to run the whole season with no games.
  const start = [nextMonday(easternDayKey()), rookie ? nextSeasonStart(sport, easternDayKey()) : nextMonday(shiftDate(floor, -1))].sort().reverse()[0]!;
  // Save the season that just ended to History before its schedule is replaced.
  if (rookie && s?.season) await (await import("./dynasty-season.server")).archiveDailySeason(leagueId, Number(s.season)).catch((e: unknown) => console.error("archiveDailySeason", e));
  const upd: Record<string, unknown> = { status: "active", season_start: start, pick_expires_at: null, draft_kind: "startup", rookie_pick_ids: [] };
  // A finished rookie draft opens the next season: new schedule, pick window rolls forward.
  if (rookie) upd['season'] = (s.season ?? 2026) + 1;
  await conn.from("hoops_leagues").update(upd).eq("league_id", leagueId);
  await conn.from("leagues").update({ status: "active" }).eq("id", leagueId);
  // Round-robin schedule (circle method).
  const ids: (string | null)[] = teams.map((t) => t.id);
  if (ids.length % 2) ids.push(null);
  const n = ids.length;
  const rows: any[] = [];
  const arr = [...ids];
  for (let w = 1; w <= weeks; w++) {
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      const home = a ?? b;
      if (!home) continue;
      rows.push({ league_id: leagueId, week: w, team_a: home, team_b: a && b ? b : null });
    }
    arr.splice(1, 0, arr.pop()!);
  }
  await conn.from("hoops_matchups").delete().eq("league_id", leagueId);
  if (rows.length) await conn.from("hoops_matchups").insert(rows);
}

/** Scheduled draft clock: autopicks any expired picks even when nobody has the room open. */
export async function sweepHoopsDraftClock(leagueId: string) {
  const b = await leagueBundle(leagueId);
  await advanceDraft(b);
}

/** Traded startup picks (startup_pick_owners), only for the startup draft; rookie drafts use their own pick table. */
async function startupOwnersFor(leagueId: string, s: { draft_kind?: string | null }) {
  if (s.draft_kind === "rookie") return null;
  return (await import("./startup-picks.server")).startupOwners(leagueId).catch(() => null);
}

async function advanceDraft(b: Bundle, pool?: HoopsPlayer[]) {
  const { conn, state, league, teams } = b;
  if (state.status !== "drafting") return state;
  let s = state;
  const owners = await startupOwnersFor(league.id, state);
  const total = s.draft_order.length * s.rounds;
  // Autopick any expired clocks (lazy, whenever someone looks at the room).
  let ordered: HoopsPlayer[] | null = null;
  while (s.status === "drafting" && s.pick_expires_at && new Date(s.pick_expires_at).getTime() < Date.now() && s.current_pick < total) {
    pool = pool ?? (await loadPool(conn, b.weights, b.sport));
    ordered = ordered ?? (await draftPool({ ...b, state: s }, pool));
    const taken = new Set(((await conn.from("fantasy_rosters").select("player_id").eq("league_id", league.id)).data ?? []).map((r: any) => r.player_id));
    const onClock = pickOwnerFor(s.draft_order, s.current_pick, owners);
    const q: string[] = ((s.queues ?? {}) as Record<string, string[]>)[onClock] ?? [];
    const okIds = new Set(ordered.map((p) => p.id));
    // College: never autopick a second Team Offense onto one roster.
    const hasTeamOffense = b.sport === "ncaaf" && ((await rosters(conn, league.id)).get(onClock) ?? []).some((id) => id.startsWith("T"));
    const allowed = (id: string) => !taken.has(id) && okIds.has(id) && !(hasTeamOffense && id.startsWith("T"));
    const fromQueue = q.find(allowed);
    const best = fromQueue ?? ordered.find((p) => allowed(p.id))?.id;
    if (!best) break;
    s = await recordPick({ ...b, state: s }, onClock, best, true, s);
  }
  if (s.current_pick >= total && s.status === "drafting") {
    await finishDraft(conn, league.id, teams, s.weeks, s, b.sport);
    s = { ...s, status: "active", draft_kind: "startup", season: s.draft_kind === "rookie" ? s.season + 1 : s.season };
  }
  return s;
}

/**
 * Seconds for the startup pick at 0-based index `pick` — the league's later-rounds clock
 * once its round comes (rookie drafts keep one clock). Basketball clocks stay 30s–5 min.
 */
async function hoopsPickSeconds(leagueId: string, s: any, pick: number): Promise<number> {
  const base = Number(s.seconds_per_pick ?? 90);
  if (s.draft_kind === "rookie") return base;
  const { clockForRound, roundForPick } = await import("./draft-rules");
  const settings = await (await import("./engine.server")).getLeagueSettings(leagueId).catch(() => null);
  const teams = Math.max(1, (s.draft_order ?? []).length);
  return Math.min(300, Math.max(30, clockForRound(base, roundForPick(pick + 1, teams), settings?.draft.late_clock)));
}

async function recordPick(b: Bundle, teamId: string, playerId: string, auto: boolean, s: any) {
  const { conn, league } = b;
  // Rookie drafts keep appending to the same pick log, after the startup picks.
  const overall = s.draft_kind === "rookie" ? 10_000 * (s.season - 2025) + s.current_pick : s.current_pick;
  const { error } = await conn.from("hoops_picks").insert({ league_id: league.id, overall, team_id: teamId, player_id: playerId, auto });
  if (error) throw new Error("That pick was just made — refresh.");
  await conn.from("fantasy_rosters").insert({ league_id: league.id, team_id: teamId, player_id: playerId, acquired_via: s.draft_kind === "rookie" ? "rookie_draft" : "draft" });
  if (s.draft_kind === "rookie") {
    const pickId = (s.rookie_pick_ids ?? [])[s.current_pick];
    if (pickId) await conn.from("hoops_draft_picks").update({ used: true, used_player_id: playerId }).eq("id", pickId);
  }
  const next = {
    current_pick: s.current_pick + 1,
    pick_expires_at: new Date(Date.now() + (await hoopsPickSeconds(league.id, s, s.current_pick + 1)) * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  };
  await conn.from("hoops_leagues").update(next).eq("league_id", league.id);
  return { ...s, ...next };
}

export async function startHoopsDraft(leagueId: string, userId: string, opts: { rounds?: number | undefined; seconds?: number | undefined }) {
  if (!(await isCommish(leagueId, userId))) throw new Error("Only the commissioner can start the draft.");
  const b = await leagueBundle(leagueId);
  if (b.state.status !== "predraft") throw new Error("The draft already started.");
  if (b.teams.length < 2) throw new Error("You need at least 2 teams.");
  if (b.sport === "ncaaf") {
    // The commissioner must confirm the player pool, roster and scoring before a college draft opens.
    const { data: cs } = await b.conn.from("league_settings").select("college_json").eq("league_id", leagueId).maybeSingle();
    const { normalizeCollegeRules } = await import("./college-fantasy");
    if (!normalizeCollegeRules(cs?.college_json).draftConfirmed) throw new Error("Confirm the player pool, roster and scoring in league settings before starting the draft.");
  }
  await ensurePlayerPool(b.sport);
  const slotted = (b.teams as (Team & { draft_slot?: number | null })[]).filter((t) => t.draft_slot != null);
  const order = slotted.length === b.teams.length
    ? [...slotted].sort((x, y) => (x.draft_slot ?? 0) - (y.draft_slot ?? 0)).map((t) => t.id)
    : [...b.teams.map((t) => t.id)].sort(() => Math.random() - 0.5);
  const reserve = b.slots.filter((x) => x.slot === "IR").reduce((n, x) => n + x.count, 0);
  const rounds = Math.min(30, Math.max(1, opts.rounds ?? rosterCap(b.slots) - reserve));
  const seconds = Math.min(300, Math.max(30, opts.seconds ?? 90));
  await b.conn.from("hoops_leagues").update({
    status: "drafting",
    draft_kind: "startup",
    draft_order: order,
    rounds,
    seconds_per_pick: seconds,
    current_pick: 0,
    pick_expires_at: new Date(Date.now() + seconds * 1000).toISOString(),
  }).eq("league_id", leagueId);
  await b.conn.from("leagues").update({ status: "drafting" }).eq("id", leagueId);
  await ensureHoopsPicks(b);
  return { ok: true };
}

/**
 * Dynasty: open next season's rookie draft once the season is over (a test league
 * can start early). Order = round, then the league's rookie order rule (reverse
 * standings, points, lottery, commissioner) — the same order Dynasty HQ shows.
 * The finished season is saved to History first.
 */
export async function startHoopsRookieDraft(leagueId: string, userId: string, seconds?: number) {
  if (!(await isCommish(leagueId, userId))) throw new Error("Only the commissioner can start the rookie draft.");
  const b = await leagueBundle(leagueId);
  if (!b.isDynasty) throw new Error("Rookie drafts are for dynasty leagues.");
  if (b.state.status !== "active") throw new Error("Finish the current draft first.");
  const { data: openExp } = await b.conn.from("league_expansions").select("id").eq("league_id", leagueId).in("status", ["protect", "draft"]).maybeSingle();
  if (openExp) throw new Error("Finish the expansion draft first.");
  await ensureHoopsPicks(b);
  const { dailyRookieOrderFor } = await import("./hoops-dynasty.server");
  const ctx = await dailyRookieOrderFor(leagueId);
  if (!ctx.seasonOver) {
    const { data: lg } = await b.conn.from("leagues").select("is_test_league").eq("id", leagueId).maybeSingle();
    if (!lg?.is_test_league) throw new Error("The rookie draft opens once the season (and playoffs) are over.");
  }
  await (await import("./dynasty-season.server")).archiveDailySeason(leagueId, Number(b.state.season)).catch((e: unknown) => console.error("archiveDailySeason", e));
  const slot = new Map(ctx.order.map((id, i) => [id, i]));
  const { data: picks } = await b.conn.from("hoops_draft_picks").select("*").eq("league_id", leagueId).eq("season", b.state.season + 1).eq("used", false);
  const ordered = (picks ?? []).sort((x: any, y: any) => x.round - y.round || (slot.get(x.original_team) ?? 99) - (slot.get(y.original_team) ?? 99));
  if (!ordered.length) throw new Error("No rookie picks left for next season.");
  const secs = Math.min(300, Math.max(30, seconds ?? 90));
  await b.conn.from("hoops_leagues").update({
    status: "drafting",
    draft_kind: "rookie",
    draft_order: ordered.map((p: any) => p.owner_team),
    rookie_pick_ids: ordered.map((p: any) => p.id),
    rounds: 1,
    seconds_per_pick: secs,
    current_pick: 0,
    pick_expires_at: new Date(Date.now() + secs * 1000).toISOString(),
  }).eq("league_id", leagueId);
  return { ok: true };
}

export async function makeHoopsPick(leagueId: string, userId: string, playerId: string) {
  const b = await leagueBundle(leagueId);
  const s = await advanceDraft(b);
  if (s.status !== "drafting") throw new Error("The draft isn't running.");
  if (s.paused) throw new Error("The draft is paused.");
  const onClock = pickOwnerFor(s.draft_order, s.current_pick, await startupOwnersFor(leagueId, s));
  const mine = Boolean(onClock) && (await (await import("./team-access.server")).managesTeam(onClock!, userId, b.teams.find((t) => t.id === onClock)?.owner_user_id));
  if (!mine && !(await isCommish(leagueId, userId))) throw new Error("You're not on the clock.");
  const { data: taken } = await b.conn.from("fantasy_rosters").select("id").eq("league_id", leagueId).eq("player_id", playerId).maybeSingle();
  if (taken) throw new Error("That player is gone.");
  if (s.draft_kind === "rookie") {
    const { data: fp } = await b.conn.from("fantasy_players").select("experience").eq("sport", b.sport).eq("id", playerId).maybeSingle();
    if (fp?.experience !== 0) throw new Error("Only rookies can be taken in the rookie draft.");
  }
  await assertTeamOffenseLimit(b, onClock, playerId, null);
  if (b.eligible) {
    const { data: fp } = await b.conn.from("fantasy_players").select("team_code,positions").eq("sport", b.sport).eq("id", playerId).maybeSingle();
    if (!fp || !b.eligible({ team: fp.team_code, positions: fp.positions ?? [] })) throw new Error("That player isn't eligible in this league.");
  }
  const after = await recordPick({ ...b, state: s }, onClock, playerId, false, s);
  await advanceDraft({ ...b, state: after });
  return { ok: true };
}

/** College rosters may hold at most one Team Offense. */
async function assertTeamOffenseLimit(b: Bundle, teamId: string, addId: string, dropId: string | null) {
  if (b.sport !== "ncaaf" || !addId.startsWith("T")) return;
  const ros = ((await rosters(b.conn, b.league.id)).get(teamId) ?? []).filter((id) => id !== dropId);
  if (ros.some((id) => id.startsWith("T"))) throw new Error("A roster can hold only one Team Offense.");
}

/* ------------------------------ Weeks, lineups, scoring ------------------------------ */


type DayGame = { starts: string; opp: string; home: boolean; state: string; probables: string[] };
async function gamesOn(conn: Db, days: string[], sport: DailySport = "nba") {
  const { data } = await conn.from("hoops_game_times").select("*").eq("sport", sport).in("game_date", days);
  const map = new Map<string, Map<string, DayGame>>();
  for (const g of data ?? []) {
    const m = map.get(g.game_date) ?? map.set(g.game_date, new Map()).get(g.game_date)!;
    // Doubleheaders: keep the first game for locks.
    if (!m.has(g.home_code)) m.set(g.home_code, { starts: g.starts_at, opp: g.away_code, home: true, state: g.state, probables: g.probables ?? [] });
    if (!m.has(g.away_code)) m.set(g.away_code, { starts: g.starts_at, opp: g.home_code, home: false, state: g.state, probables: g.probables ?? [] });
  }
  return map;
}



/**
 * opts.past: the day is over. Its own saved lineup counts as it was (savedDayRows) and empty
 * starting spots are never filled after the fact (ESPN doesn't, and football only fills before
 * kickoff). opts.canStillPlay: on today, only a bench player whose game hasn't started may fill
 * an empty spot.
 */
async function lineupFor(conn: Db, leagueId: string, teamId: string, day: string, slots: any, roster: HoopsPlayer[], playing: Set<string> | null, sport: DailySport = "nba", prefetched?: SavedLineupRow[], opts?: { past?: boolean; canStillPlay?: (p: HoopsPlayer) => boolean }): Promise<{ lineup: Lineup; saved: boolean }> {
  const ELIG = FANTASY_SPORTS[sport].slotEligibility;
  // Prefetched rows (newest first) cover the week; only fall back to a read when none are on or before this day.
  const pre = prefetched?.filter((r) => r.lineup_date <= day) ?? [];
  const rows: any[] = pre.length
    ? pre
    : (((await conn
        .from("daily_lineups")
        .select("lineup_date,slot,slot_index,player_id")
        .eq("team_id", teamId)
        .lte("lineup_date", day)
        .order("lineup_date", { ascending: false })
        .limit(40)).data ?? []) as any[]);
  const latest = rows[0]?.lineup_date;
  const ids = new Set(roster.map((p) => p.id));
  if (!latest) return { lineup: autoLineup(slots, roster, playing, sport), saved: false };
  const picked = savedDayRows(rows, latest, day, ids, Boolean(opts?.past));
  const record = Boolean(opts?.past) && latest === day;
  const all = expandSlots(slots);
  const used = new Set<string>();
  const lineup: Lineup = all.map((s) => {
    const r = picked.find((x) => x.slot === s.slot && x.slot_index === s.index);
    if (r) used.add(r.player_id);
    return { slot: s.slot, index: s.index, playerId: r?.player_id ?? null };
  });
  // New pickups since then drop onto the bench (not onto a past day's own saved lineup: they weren't there).
  let extra = 0;
  for (const p of record ? [] : roster) if (!used.has(p.id)) {
    const open = lineup.find((l) => l.slot === "BN" && !l.playerId);
    if (open) open.playerId = p.id;
    else lineup.push({ slot: "BN", index: 100 + extra++, playerId: p.id });
  }
  // Empty starting spots get the best-projected benched player who fits
  // (restrictive spots first, UTIL last). Nobody already starting is moved.
  const byId = new Map(roster.map((p) => [p.id, p]));
  const starting = new Set(lineup.filter((l) => l.slot !== "BN" && l.slot !== "IR" && l.playerId).map((l) => l.playerId!));
  const empty = lineup
    .filter((l) => l.slot !== "BN" && l.slot !== "IR" && !l.playerId)
    .sort((a, b) => (ELIG[a.slot]?.length ?? 9) - (ELIG[b.slot]?.length ?? 9));
  for (const e of opts?.past ? [] : empty) {
    const best = lineup
      .filter((l) => l.slot === "BN" && l.playerId && !starting.has(l.playerId))
      .map((l) => ({ l, p: byId.get(l.playerId!)! }))
      .filter(({ p }) => p && canFill(sport, e.slot, p.positions) && !/^out/i.test(p.injury ?? "") && (!playing || playing.has(p.team ?? "")) && (!opts?.canStillPlay || opts.canStillPlay(p)))
      .sort((a, b) => b.p.proj - a.p.proj)[0];
    if (!best) continue;
    e.playerId = best.p.id;
    best.l.playerId = null;
    starting.add(best.p.id);
  }
  return { lineup, saved: latest === day };
}

async function teamWeek(b: Awaited<ReturnType<typeof leagueBundle>>, teamId: string, week: number, pool: Map<string, HoopsPlayer>, ros: Map<string, string[]>) {
  const { conn, state } = b;
  const days = weekDays(state.season_start, week);
  const roster = (ros.get(teamId) ?? []).map((id) => pool.get(id)).filter(Boolean) as HoopsPlayer[];
  // One read per league and week, shared by every team computed in this request
  // (scoreboards, standings, knockout and roto compute every team's week).
  const shared = await weekShared(b, week, days, ros);
  const savedRows = shared.lineups.get(teamId) ?? [];
  // Players in this team's lineups this week count even if they've left since (their games those days were for this team).
  const mine = new Set([...roster.map((p) => p.id), ...savedRows.filter((r) => r.lineup_date >= days[0]! && r.lineup_date <= days[6]!).map((r) => r.player_id)]);
  const games = shared.lines.filter((x) => mine.has(x.player_id));
  const sched = shared.sched;
  const dproj = shared.dproj;
  const lines: StatLine[] = [];
  let remaining = 0;
  let yetToPlay = 0;
  let inPlay = 0;
  let projRest = 0;
  const today = easternDayKey();
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const weekPts = new Map<string, number>();
  const weekLines = new Map<string, StatLine[]>();
  const focusDay = today < days[0]! ? days[0]! : today > days[6]! ? days[6]! : today;
  let focusLineup: Lineup = [];
  const dayTotals: { day: string; points: number; projected: number; games: number }[] = [];
  const entries: { key: string; day: string; pid: string; starts: string; proj: number; played: boolean; stats: StatLine | null; pts: number; state: string; start: boolean; projLine?: StatLine }[] = [];
  let capped = 0;
  for (const d of days) {
    const playing = new Set([...(sched.get(d)?.keys() ?? [])]);
    const set = await lineupFor(conn, b.league.id, teamId, d, b.slots, roster, playing, b.sport, savedRows, {
      past: d < today,
      ...(d === today ? { canStillPlay: (p: HoopsPlayer) => (sched.get(d)?.get(p.team ?? "")?.state ?? "pre") === "pre" } : {}),
    });
    let lineup: Lineup = set.lineup;
    if (b.bestBall) {
      // Best ball: the day's highest scorers start — real points once his game has a line,
      // the day projection before. IR stays IR; everyone else not starting is bench.
      const ir = set.lineup.filter((l) => l.slot === "IR" && l.playerId);
      const irIds = new Set(ir.map((l) => l.playerId!));
      const candidates = roster
        .filter((p) => !irIds.has(p.id) && p.team && playing.has(p.team))
        .map((p) => {
          const line = (games ?? []).find((x: any) => x.player_id === p.id && x.game_date === d);
          const value = line ? fantasyPoints(line.stats, b.weights) : d >= today ? dayValue(b, p, sched.get(d)?.get(p.team!), dproj.get(`${d}|${p.id}`)) : 0;
          return { id: p.id, positions: p.positions, value };
        });
      const best = bestLineup(b.slots, candidates, FANTASY_SPORTS[b.sport].slotEligibility);
      const startIds = new Set(best.starters.map((x) => x.id).filter(Boolean) as string[]);
      const bench = roster.filter((p) => !startIds.has(p.id) && !irIds.has(p.id));
      lineup = [
        ...best.starters.map((x) => ({ slot: x.slot, index: x.index, playerId: x.id })),
        ...bench.map((p, i) => ({ slot: "BN", index: i, playerId: p.id })),
        ...ir,
      ];
    } else if (d > today && !set.saved && b.lockMode !== "week") {
      // Days not set yet: assume the manager sets the best lineup from players
      // with a game that day (how the week is actually played), not today's
      // lineup carried forward with bench players' games uncounted. Each sport's
      // day value applies (probable pitchers, confirmed goalies).
      const candidates = roster
        .filter((p) => p.team && playing.has(p.team) && availabilityOf(p.injury) !== "out")
        .map((p) => ({ id: p.id, positions: p.positions, value: dayValue(b, p, sched.get(d)?.get(p.team!), dproj.get(`${d}|${p.id}`)) }));
      const best = bestLineup(b.slots, candidates, FANTASY_SPORTS[b.sport].slotEligibility);
      lineup = best.starters.map((x) => ({ slot: x.slot, index: x.index, playerId: x.id }));
    }
    if (d === focusDay) focusLineup = lineup;
    const starters = lineup.filter((l) => l.playerId && l.slot !== "BN" && l.slot !== "IR").map((l) => l.playerId!);
    dayTotals.push({ day: d, points: 0, projected: 0, games: 0 });
    for (const pid of starters) {
      const p = pool.get(pid);
      const game = p?.team ? sched.get(d)?.get(p.team) : undefined;
      const g = (games ?? []).find((x: any) => x.player_id === pid && x.game_date === d);
      const listed = Boolean(game?.probables?.includes(pid));
      const known = (game?.probables?.length ?? 0) >= 2;
      if (g) {
        entries.push({ key: `${d}|${pid}`, day: d, pid, starts: game?.starts ?? `${d}T23:00:00Z`, proj: 0, played: true, stats: g.stats, pts: fantasyPoints(g.stats, b.weights), state: game?.state ?? "post", start: countsAsStart(b.sport, p?.positions ?? [], g.stats, listed, known) });
      } else if (d >= today && game && game.state !== "post") {
        const dp = dproj.get(`${d}|${pid}`);
        const est = dayValue(b, p!, game, dp);
        // The projected stat line behind est (category leagues need stats, not points).
        const raw = dp ? null : fantasyPoints(p!.avg, b.weights);
        const projLine = dp ? dp.stats : raw && raw > 0 ? scaleLine(p!.avg, est / raw) : {};
        entries.push({ key: `${d}|${pid}`, day: d, pid, starts: game.starts, proj: est, played: false, stats: null, pts: 0, state: game.state, start: countsAsStart(b.sport, p?.positions ?? [], null, listed, known), projLine });
      }
    }
  }
  // Weekly games cap (league setting): starter games count in tip order until the cap; later games don't score.
  const counted = cappedGames(entries.map((e) => ({ key: e.key, starts: e.starts, proj: e.played ? 1e6 : e.proj })), (state.max_games_week as number | null) ?? null);
  // Baseball pitcher starts / hockey goalie starts limit: starts past it don't score.
  const startsCap = b.sport === "mlb" || b.sport === "nhl" ? ((state.max_starts_week as number | null) ?? null) : null;
  const overStarts = startsOverCap(entries.filter((e) => counted.has(e.key)), startsCap);
  let startsCapped = 0;
  const restLines: StatLine[] = [];
  for (const e of entries) {
    const dayTotal = dayTotals.find((x) => x.day === e.day)!;
    if (!counted.has(e.key)) { capped += 1; continue; }
    if (overStarts.has(e.key)) { startsCapped += 1; continue; }
    if (e.played) {
      lines.push(e.stats!);
      weekPts.set(e.pid, (weekPts.get(e.pid) ?? 0) + e.pts);
      weekLines.set(e.pid, [...(weekLines.get(e.pid) ?? []), e.stats!]);
      dayTotal.points += e.pts;
      dayTotal.games += 1;
      // A live game already has some points; what's left of it still counts as in play.
      if (e.state === "in") { remaining++; inPlay++; }
    } else {
      remaining++;
      if (e.state === "in") inPlay++;
      else yetToPlay++;
      projRest += e.proj;
      if (e.projLine) restLines.push(e.projLine);
      dayTotal.projected += e.proj;
      dayTotal.games += 1;
    }
  }
  for (const t of dayTotals) { t.points = r1(t.points); t.projected = r1(t.projected); }
  const gamesLeft = entries.filter((e) => !e.played && counted.has(e.key)).length;
  const totals = sumStats(lines);
  const rows = focusLineup.map((l) => {
    const p = l.playerId ? pool.get(l.playerId) ?? null : null;
    const game = p?.team ? sched.get(focusDay)?.get(p.team) : undefined;
    const g = p ? (games ?? []).find((x: any) => x.player_id === p.id && x.game_date === focusDay) : undefined;
    const dp = p ? dproj.get(`${focusDay}|${p.id}`) : undefined;
    return {
      slot: l.slot,
      index: l.index,
      player: p ? { id: p.id, name: p.name, team: p.team, positions: p.positions, headshot: p.headshot, injury: p.injury } : null,
      weekPts: p ? r1(weekPts.get(p.id) ?? 0) : 0,
      breakdown: p ? weightBreakdown(sumStats(weekLines.get(p.id) ?? []), b.weights) : [],
      dayPts: g ? r1(fantasyPoints(g.stats, b.weights)) : null,
      dayProj: p && game ? r1(dp ? fantasyPoints(dp.stats, b.weights) : dayAdjusted(b.sport, p, game)) : null,
      game: game ? { opp: game.opp, home: game.home, state: game.state, starts: game.starts } : null,
    };
  });
  const startEntries = entries.filter((e) => e.start && counted.has(e.key) && !overStarts.has(e.key));
  const starts = { cap: startsCap, used: startEntries.filter((e) => e.played).length, planned: startEntries.filter((e) => !e.played).length, over: startsCapped };
  return { totals, restTotals: sumStats(restLines), points: fantasyPoints(totals, b.weights), remaining, yetToPlay, inPlay, projRest: r1(projRest), gamesPlayed: lines.length, gamesLeft, gamesCap: (state.max_games_week as number | null) ?? null, capped, starts, rows, focusDay, days: dayTotals };
}

type SharedSide = {
  id: string;
  name: string;
  abbr: string;
  logo_url: string | null;
  owner_user_id: string | null;
  actual: number;
  projected: number;
  liveProjected: number;
  started: boolean;
  yetToPlay: number;
  inPlay: number;
  /** Football clock share for live win odds; basketball keeps the per-game spread model. */
  inPlayShare?: number | undefined;
  /** Basketball swing sizes for win odds (hoops-model.HOOPS_WIN). */
  swing?: { sdShare: number; sdFloor: number; systematic: number } | undefined;
  /** Daily sports: starter games played / still to play this week, the weekly cap, and day-by-day totals. */
  games?: { played: number; left: number; cap: number | null; capped: number } | undefined;
  /** Baseball pitcher / hockey goalie starts this week against the league's weekly limit. */
  starts?: { cap: number | null; used: number; planned: number; over: number } | undefined;
  /** Categories leagues: this side's chance to win the matchup from category odds (0–100). */
  categoryWinPct?: number | undefined;
  /** Categories leagues: this side's category score in the matchup (wins-losses-ties). */
  categories?: { wins: number; losses: number; ties: number; results: { key: string; label: string; mine: string; theirs: string; winner: "mine" | "theirs" | "tie" }[] } | undefined;
  days?: { day: string; points: number; projected: number; games: number }[] | undefined;
  top: TopStarter[];
};

function sharedSide(team: Team, week: Awaited<ReturnType<typeof teamWeek>>): SharedSide {
  const actual = Math.round(week.points * 100) / 100;
  const liveProjected = Math.round((week.points + week.projRest) * 100) / 100;
  const top: TopStarter[] = week.rows
    .filter((row) => row.player)
    .map((row) => ({
      id: row.player!.id,
      name: row.player!.name,
      position: row.player!.positions.join("/") || "UTIL",
      team: row.player!.team ?? "FA",
      headshot: row.player!.headshot,
      points: row.weekPts,
      projected: 0,
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 3);
  return {
    id: team.id,
    name: team.name,
    abbr: team.abbr,
    logo_url: team.logo_url,
    owner_user_id: team.owner_user_id,
    actual,
    projected: liveProjected,
    liveProjected,
    started: week.gamesPlayed > 0,
    yetToPlay: week.yetToPlay,
    inPlay: week.inPlay,
    swing: HOOPS_WIN,
    games: { played: week.gamesPlayed, left: week.gamesLeft, cap: week.gamesCap, capped: week.capped },
    ...(week.starts.cap != null ? { starts: week.starts } : {}),
    days: week.days,
    top,
  };
}


/** One side's view of a category matchup, values formatted like a box score (.287, 3.46). */
function categorySide(sport: DailySport, c: ReturnType<typeof compareCategories>, side: "a" | "b"): NonNullable<SharedSide["categories"]> {
  const defs = FANTASY_SPORTS[sport].categories;
  const mineWins = side === "a" ? c.wins : c.losses;
  return {
    wins: mineWins,
    losses: side === "a" ? c.losses : c.wins,
    ties: c.ties,
    results: c.results.map((r) => {
      const def = defs.find((d) => d.key === r.key) ?? {};
      const mine = side === "a" ? r.a : r.b;
      const theirs = side === "a" ? r.b : r.a;
      return { key: r.key, label: r.label, mine: formatCategory(def, mine), theirs: formatCategory(def, theirs), winner: r.winner === "tie" ? "tie" : (r.winner === side ? "mine" : "theirs") };
    }),
  };
}

/** Win chance for the first side of a daily-sport matchup, 0–100, with basketball swing sizes. */
function hoopsWinPct(a: Awaited<ReturnType<typeof teamWeek>>, c: Awaited<ReturnType<typeof teamWeek>>): number {
  const side = (w: typeof a) => ({ actual: w.points, projected: w.points + w.projRest, liveProjected: w.points + w.projRest, yetToPlay: w.yetToPlay, inPlay: w.inPlay, swing: HOOPS_WIN });
  return winChance(side(a), side(c)).mine;
}

async function sharedHoopsContext(leagueId: string) {
  const b = await leagueBundle(leagueId);
  const pool = await loadPool(b.conn, b.weights, b.sport);
  return { b, poolMap: new Map(pool.map((p) => [p.id, p])), ros: await activeRosters(b.conn, leagueId) };
}

/** Basketball adapters consumed by the same dashboard and matchup routes as football. */
export async function getHoopsWeekInfo(leagueId: string) {
  const b = await leagueBundle(leagueId);
  const week = Math.min(b.state.weeks as number, weekOf(b.state.season_start, easternDayKey()));
  return { week, season: b.state.season as number, weeks: b.state.weeks as number };
}

export async function getHoopsScoreboard(leagueId: string, week: number, onlyTeam?: string) {
  const { b, poolMap, ros } = await sharedHoopsContext(leagueId);
  const { data: all } = await b.conn.from("hoops_matchups").select("week,team_a,team_b").eq("league_id", leagueId).eq("week", week);
  // The home screen only needs one game: skip computing everyone else's week.
  const matchups = onlyTeam ? (all ?? []).filter((m: any) => m.team_a === onlyTeam || m.team_b === onlyTeam) : all;
  const games = [];
  const performers: TopStarter[] = [];
  for (const matchup of matchups ?? []) {
    const home = b.teams.find((team) => team.id === matchup.team_a);
    const away = b.teams.find((team) => team.id === matchup.team_b);
    if (!home || !away) continue;
    const [homeWeek, awayWeek] = await Promise.all([
      teamWeek(b, home.id, week, poolMap, ros),
      teamWeek(b, away.id, week, poolMap, ros),
    ]);
    for (const side of [home, away]) {
      const weekResult = side === home ? homeWeek : awayWeek;
      for (const row of weekResult.rows) {
        if (!row.player || row.weekPts <= 0) continue;
        performers.push({
          id: row.player.id,
          name: row.player.name,
          position: row.player.positions.join("/") || "UTIL",
          team: row.player.team ?? "FA",
          headshot: row.player.headshot,
          points: row.weekPts,
          projected: 0,
        });
      }
    }
    // Categories leagues: each side carries its category score so matchup screens show 6-3-1, not points.
    // Roto leagues see the same weekly category comparison (playoff rounds are decided by it).
    const cats = b.format !== "points" ? compareCategories(b.sport, b.categories, homeWeek.totals, awayWeek.totals) : null;
    // Category win odds from category chances (category-odds.ts), never points.
    const catPct = cats ? Math.round(matchupWinChance(categoryOdds(b.sport, b.categories, { now: homeWeek.totals, rest: homeWeek.restTotals }, { now: awayWeek.totals, rest: awayWeek.restTotals })) * 1000) / 10 : null;
    games.push({
      id: `${leagueId}:${week}:${matchup.team_a}`, week, isPlayoff: week > (b.state.weeks as number),
      home: { ...sharedSide(home, homeWeek), ...(cats ? { categories: categorySide(b.sport, cats, "a"), categoryWinPct: catPct! } : {}) },
      away: { ...sharedSide(away, awayWeek), ...(cats ? { categories: categorySide(b.sport, cats, "b"), categoryWinPct: Math.round((100 - catPct!) * 10) / 10 } : {}) },
    });
  }
  return {
    week,
    season: b.state.season as number,
    live: games.some((game) => game.home.inPlay > 0 || game.away.inPlay > 0),
    liveStale: false,
    liveSyncedAt: null,
    weeks: b.state.weeks as number,
    teams: b.teams,
    games,
    topPerformers: performers.sort((a, b) => b.points - a.points).slice(0, 5),
  };
}

/**
 * Every team's week (no matchups) — for knockout leagues, where each week's
 * lowest score goes out. weekDone = every game of that week is final.
 */
export async function getHoopsTeamTotals(leagueId: string, week: number) {
  const { b, poolMap, ros } = await sharedHoopsContext(leagueId);
  const teamTotals = [];
  for (const t of b.teams) {
    const w = await teamWeek(b, t.id, week, poolMap, ros);
    teamTotals.push({ ...sharedSide(t, w), bench: 0 });
  }
  let weekDone = false;
  if (b.state.season_start) {
    const days = weekDays(b.state.season_start as string, week);
    const today = easternDayKey();
    if (days[6]! < today) {
      const { data } = await b.conn.from("hoops_game_times").select("state").eq("sport", b.sport).gte("game_date", days[0]).lte("game_date", days[6]).neq("state", "post").limit(1);
      // Postponed games can sit as "pre" forever: two days past the week counts as done regardless.
      weekDone = !(data ?? []).length || shiftDate(days[6]!, 2) < today;
    }
  }
  return { season: b.state.season as number, weeks: b.state.weeks as number, live: teamTotals.some((t) => t.inPlay > 0), weekDone, teamTotals };
}

export async function getHoopsMyMatchup(leagueId: string, userId: string, weekArg?: number) {
  return getHoopsTeamMatchup(leagueId, await hoopsMyTeamId(leagueId, userId), weekArg);
}

/** The caller's team in a daily-sports league (owner or co-manager). */
export async function hoopsMyTeamId(leagueId: string, userId: string): Promise<string | null> {
  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));
  const { data: teamRows } = await (await db()).from("teams_v2").select("id").eq("league_id", leagueId);
  return ((teamRows ?? []) as { id: string }[]).find((t) => mineIds.has(t.id))?.id ?? null;
}

/** The home-screen matchup for one team (shared copies key on the team). */
export async function getHoopsTeamMatchup(leagueId: string, myId: string | null, weekArg?: number) {
  const info = await getHoopsWeekInfo(leagueId);
  const week = Math.min(weekArg ?? info.week, info.weeks);
  const board = await getHoopsScoreboard(leagueId, week, myId ?? undefined);
  const myTeam = myId ? board.teams.find((team) => team.id === myId) ?? null : null;
  return { ...info, week, live: board.live, liveStale: false, liveSyncedAt: null, myTeamId: myTeam?.id ?? null, game: myTeam ? board.games.find((game) => game.home.id === myTeam.id || game.away.id === myTeam.id) ?? null : null };
}

export async function getHoopsTeamWeek(leagueId: string, teamId: string, week: number) {
  const { b, poolMap, ros } = await sharedHoopsContext(leagueId);
  const team = b.teams.find((item) => item.id === teamId) ?? null;
  const result = await teamWeek(b, teamId, week, poolMap, ros);
  const statusFor = (state?: string): "pre" | "in" | "post" | "bye" => state === "in" ? "in" : state === "post" ? "post" : state ? "pre" : "bye";
  return {
    week,
    season: b.state.season as number,
    live: result.inPlay > 0,
    liveStale: false,
    liveSyncedAt: null,
    team,
    lineupId: `${leagueId}:${teamId}:${result.focusDay}`,
    status: "active",
    slots: result.rows.map((row) => ({
      slotId: `${teamId}:${row.slot}:${row.index}`,
      slot: row.slot,
      index: row.index,
      player: row.player ? {
        id: row.player.id,
        name: row.player.name,
        position: row.player.positions.join("/") || "UTIL",
        nflTeam: row.player.team ?? "FA",
        injury: row.player.injury ?? "",
        headshot: row.player.headshot,
        rank: poolMap.get(row.player.id)?.rank ?? 9999,
        // Like ESPN: today's points and today's projection per player; the week total is the team number.
        points: row.dayPts ?? 0,
        projected: row.dayProj ?? 0,
        liveProjected: row.game?.state === "post" ? row.dayPts ?? 0 : row.game?.state === "in" ? Math.max(row.dayPts ?? 0, row.dayProj ?? 0) : row.dayProj ?? 0,
        gameStatus: statusFor(row.game?.state),
        period: 0,
        clock: "",
        opponent: row.game?.opp ?? "",
        matchupGrade: null,
        matchupDetail: null,
        projectionSource: "app" as const,
        projectionUpdatedAt: null,
        statLine: `${row.weekPts.toFixed(1)} this week`,
        stats: {},
        breakdown: row.breakdown,
        isRedZone: false,
        isStale: false,
        hasPossession: false,
        gameScore: "",
        kickoff: row.game?.starts ?? null,
      } : null,
    })),
    unassigned: [],
    projected: result.points + result.projRest,
    liveProjected: result.points + result.projRest,
    actual: result.points,
    emptyStarters: result.rows.filter((row) => row.slot !== "BN" && row.slot !== "IR" && !row.player).length,
    yetToPlay: result.yetToPlay,
    inPlay: result.inPlay,
  };
}

export async function getHoopsStandings(leagueId: string) {
  const { b, poolMap, ros } = await sharedHoopsContext(leagueId);
  const info = await getHoopsWeekInfo(leagueId);
  const rows = await computeStandings(b, poolMap, ros, Math.min(info.week, info.weeks + 1));
  // Roto: each team's points and rank in every category, values formatted like a box score.
  const roto = b.format === "roto" ? (await rotoStandings(b, poolMap, ros)).rows : null;
  const defs = FANTASY_SPORTS[b.sport].categories;
  return {
    season: info.season,
    week: info.week,
    format: b.format,
    tiebreaker: b.format === "roto" ? "Roto points" : "Points for",
    median: b.format === "points" && b.standingsRules.median,
    wildcards: b.format === "points" ? b.standingsRules.wildcards : 0,
    categories: b.format === "roto" ? b.categories.map((k) => ({ key: k, label: defs.find((d) => d.key === k)?.label ?? k })) : [],
    standings: rows.map((row) => {
      const team = b.teams.find((item) => item.id === row.teamId);
      const r = roto?.find((x) => x.teamId === row.teamId);
      return {
        id: row.teamId, name: team?.name ?? "Team", abbr: team?.abbr ?? "", logo_url: team?.logo_url ?? null, owner_user_id: team?.owner_user_id ?? null, wins: row.w, losses: row.l, ties: row.t, pointsFor: row.pf, ...(row.mw != null ? { medianWins: row.mw, medianLosses: row.ml ?? 0, medianTies: row.mt ?? 0 } : {}), ...(row.wildcard ? { wildcard: true } : {}),
        ...(r ? { roto: { points: r.points, cats: Object.fromEntries(Object.entries(r.cats).map(([k, c]) => [k, { value: formatCategory(defs.find((d) => d.key === k) ?? {}, c.value), points: c.points, rank: c.rank }])) } } : {}),
      };
    }),
  };
}

/** Basketball bracket adapted to the same shape used by the shared playoff screen. */
export async function getHoopsPlayoffs(leagueId: string) {
  const { b, poolMap, ros } = await sharedHoopsContext(leagueId);
  const info = await getHoopsWeekInfo(leagueId);
  // getHoopsWeekInfo stops at the last regular week; the bracket needs the real
  // week so playoff rounds can finish (a round is done once its week has passed).
  const field = Math.min(Number(b.state.playoff_teams) || 0, b.teams.length);
  const rounds = field >= 2 ? Math.ceil(Math.log2(field)) : 0;
  const playWeek = b.state.season_start ? Math.min(info.weeks + rounds + 1, weekOf(b.state.season_start, easternDayKey())) : info.week;
  const standings = await computeStandings(b, poolMap, ros, Math.min(playWeek, info.weeks + 1));
  const bracket = await computeBracket(b, poolMap, ros, standings, playWeek);
  const team = (id: string) => b.teams.find((item) => item.id === id);
  const seeds = standings.slice(0, bracket?.field ?? 0).map((row, index) => ({ seed: index + 1, bracket: "championship", teamId: row.teamId, name: team(row.teamId)?.name ?? "Team", logo: team(row.teamId)?.logo_url ?? null }));
  const games = (bracket?.rounds ?? []).flatMap((round) => round.games.flatMap((game, index) => {
    if (!game.a || !game.b) return [];
    const home = game.a.seed <= game.b.seed ? game.a : game.b;
    const away = home === game.a ? game.b : game.a;
    return [{ id: `${leagueId}:${round.round}:${index}`, week: round.week, round: round.name, home: { id: home.teamId, seed: home.seed, name: team(home.teamId)?.name ?? "Team", logo: team(home.teamId)?.logo_url ?? null, points: home.score ?? 0 }, away: { id: away.teamId, seed: away.seed, name: team(away.teamId)?.name ?? "Team", logo: team(away.teamId)?.logo_url ?? null, points: away.score ?? 0 }, final: game.status === "done" }];
  }));
  return { season: info.season, week: playWeek, playoffWeeks: bracket?.rounds.map((round) => round.week) ?? [], fieldSize: bracket?.field ?? 0, seeded: seeds.length > 0, seeds, games, bracket };
}

export async function getHoopsProjectedBracket(leagueId: string) {
  const result = await getHoopsPlayoffs(leagueId);
  const team = (id: string) => result.seeds.find((seed) => seed.teamId === id);
  return {
    week: result.week,
    fieldSize: result.fieldSize,
    weeks: result.playoffWeeks,
    rounds: (result.bracket?.rounds ?? []).map((round) => ({
      round: round.round,
      label: round.name,
      week: round.week,
      games: round.games.map((game) => ({
        home: game.a ? { teamId: game.a.teamId, seed: game.a.seed, name: team(game.a.teamId)?.name ?? "Team", logo: team(game.a.teamId)?.logo ?? null } : null,
        away: game.b ? { teamId: game.b.teamId, seed: game.b.seed, name: team(game.b.teamId)?.name ?? "Team", logo: team(game.b.teamId)?.logo ?? null } : null,
        bye: !game.a || !game.b,
      })),
    })),
    champion: result.bracket?.champion ? { teamId: result.bracket.champion, seed: team(result.bracket.champion)?.seed ?? 0, name: team(result.bracket.champion)?.name ?? "Team", logo: team(result.bracket.champion)?.logo ?? null } : null,
  };
}

/* ------------------------------ Standings + playoffs ------------------------------ */

type StandRow = { teamId: string; w: number; l: number; t: number; pf: number; cw: number; cl: number; ct: number; /** League median results, already inside w/l/t (standings-rules.ts). */ mw?: number; ml?: number; mt?: number; /** In the playoff field on points. */ wildcard?: boolean };

type ScoredWeek = { points: number; totals: StatLine };

/**
 * Finished weeks never change (box scores are final a day later), so their
 * scores are kept in hoops_team_weeks. Standings, playoffs and history read
 * them instead of re-scoring every lineup of the season on each page open.
 */
async function finishedWeeks(b: Bundle, poolMap: Map<string, HoopsPlayer>, ros: Map<string, string[]>, pairs: { week: number; teams: string[] }[]): Promise<Map<string, ScoredWeek>> {
  const out = new Map<string, ScoredWeek>();
  if (!b.state.season_start) return out;
  const today = easternDayKey();
  const closed = (w: number) => shiftDate(weekDays(b.state.season_start, w)[6]!, 1) < today;
  const { data: saved } = await b.conn.from("hoops_team_weeks").select("team_id,week,points,totals").eq("league_id", b.league.id);
  for (const r of (saved ?? []) as any[]) out.set(`${r.team_id}:${r.week}`, { points: Number(r.points), totals: (r.totals ?? {}) as StatLine });
  const toSave: any[] = [];
  for (const { week, teams } of pairs) {
    for (const teamId of teams) {
      const key = `${teamId}:${week}`;
      if (out.has(key)) continue;
      const w = await teamWeek(b, teamId, week, poolMap, ros);
      const scored = { points: w.points, totals: w.totals };
      out.set(key, scored);
      if (closed(week)) toSave.push({ league_id: b.league.id, team_id: teamId, week, points: Math.round(w.points * 100) / 100, totals: w.totals, games: w.gamesPlayed, stamp: String(w.gamesPlayed), updated_at: new Date().toISOString() });
    }
  }
  if (toSave.length) await b.conn.from("hoops_team_weeks").upsert(toSave, { onConflict: "league_id,team_id,week" }).then(() => null, () => null);
  return out;
}

/**
 * Roto leagues: season totals for every team through the week in progress
 * (finished weeks come from the saved weekly totals), ranked by rotoTable.
 */
async function rotoStandings(b: Bundle, poolMap: Map<string, HoopsPlayer>, ros: Map<string, string[]>): Promise<{ rows: RotoRow[]; pf: Map<string, number> }> {
  const totals = new Map<string, StatLine>(b.teams.map((t) => [t.id, {}]));
  const pf = new Map<string, number>(b.teams.map((t) => [t.id, 0]));
  if (b.state.season_start) {
    const through = Math.min(b.state.weeks as number, weekOf(b.state.season_start, easternDayKey()));
    const ids = b.teams.map((t) => t.id);
    const pairs = Array.from({ length: Math.max(0, through) }, (_, i) => ({ week: i + 1, teams: ids }));
    const scored = await finishedWeeks(b, poolMap, ros, pairs);
    for (const { week } of pairs) for (const id of ids) {
      const w = scored.get(`${id}:${week}`);
      if (!w) continue;
      totals.set(id, sumStats([totals.get(id)!, w.totals]));
      pf.set(id, (pf.get(id) ?? 0) + w.points);
    }
  }
  return { rows: rotoTable(b.sport, b.categories, totals), pf };
}

async function computeStandings(b: Bundle, poolMap: Map<string, HoopsPlayer>, ros: Map<string, string[]>, throughWeekExclusive: number): Promise<StandRow[]> {
  const rec = new Map(b.teams.map((t) => [t.id, { teamId: t.id, w: 0, l: 0, t: 0, pf: 0, cw: 0, cl: 0, ct: 0 }]));
  if (!b.state.season_start) return [...rec.values()];
  if (b.format === "roto") {
    // Roto has no weekly wins: order (and playoff seeds) come from roto points; cw carries them.
    const { rows, pf } = await rotoStandings(b, poolMap, ros);
    return rows.map((r) => ({ ...rec.get(r.teamId)!, pf: Math.round((pf.get(r.teamId) ?? 0) * 10) / 10, cw: r.points }));
  }
  const { data: games } = await b.conn.from("hoops_matchups").select("week,team_a,team_b").eq("league_id", b.league.id);
  const last = Math.min(throughWeekExclusive, b.state.weeks + 1);
  const pairs = (games ?? []).filter((x: any) => x.week >= 1 && x.week < last && x.team_b).map((x: any) => ({ week: x.week as number, teams: [x.team_a as string, x.team_b as string] }));
  const scored = await finishedWeeks(b, poolMap, ros, pairs);
  for (let w = 1; w < last; w++) {
    for (const g of (games ?? []).filter((x: any) => x.week === w && x.team_b)) {
      const a = scored.get(`${g.team_a}:${w}`)!;
      const c = scored.get(`${g.team_b}:${w}`)!;
      const ra = rec.get(g.team_a), rb = rec.get(g.team_b);
      if (!ra || !rb) continue;
      ra.pf += a.points; rb.pf += c.points;
      let aWin: number;
      if (b.format === "categories") {
        const r = compareCategories(b.sport, b.categories, a.totals, c.totals);
        ra.cw += r.wins; ra.cl += r.losses; ra.ct += r.ties;
        rb.cw += r.losses; rb.cl += r.wins; rb.ct += r.ties;
        aWin = Math.sign(r.wins - r.losses);
      } else aWin = Math.sign(a.points - c.points);
      if (aWin > 0) { ra.w++; rb.l++; } else if (aWin < 0) { rb.w++; ra.l++; } else { ra.t++; rb.t++; }
    }
  }
  // League median game and points wildcards (standings-rules.ts), points leagues only: categories and roto have no weekly point total to take a median of.
  const points = b.format !== "categories";
  const { medianResults, wildcardOrder } = await import("./standings-rules");
  const extra = new Map<string, { mw: number; ml: number; mt: number }>();
  if (points && b.standingsRules.median) {
    for (let w = 1; w < last; w++) {
      const played = (games ?? []).filter((x: any) => x.week === w && x.team_b && rec.has(x.team_a) && rec.has(x.team_b)).flatMap((g: any) => [{ id: g.team_a as string, pts: scored.get(`${g.team_a}:${w}`)!.points }, { id: g.team_b as string, pts: scored.get(`${g.team_b}:${w}`)!.points }]);
      if (played.every((x: { pts: number }) => x.pts === 0)) continue;
      for (const [id, res] of medianResults(played)) {
        const r = rec.get(id)!, m = extra.get(id) ?? { mw: 0, ml: 0, mt: 0 };
        if (res === 1) { r.w++; m.mw++; } else if (res === -1) { r.l++; m.ml++; } else { r.t++; m.mt++; }
        extra.set(id, m);
      }
    }
  }
  const sorted = [...rec.values()].sort((x, y) => (y.w + y.t / 2) - (x.w + x.t / 2) || (y.cw - x.cw) || y.pf - x.pf).map((r) => ({ id: r.teamId, ...r, pf: Math.round(r.pf * 10) / 10 }));
  const field = Math.min(Number(b.state.playoff_teams) || 0, b.teams.length);
  const wc = points && field >= 2 ? wildcardOrder(sorted, field, b.standingsRules.wildcards, (r) => r.pf) : { order: sorted, wildcardIds: new Set<string>() };
  return wc.order.map(({ id: _id, ...r }) => ({ ...r, ...(extra.get(r.teamId) ?? {}), ...(wc.wildcardIds.has(r.teamId) ? { wildcard: true } : {}) }));
}

export interface BracketSide { teamId: string; seed: number; score: number | null }
export interface BracketGame { a: BracketSide | null; b: BracketSide | null; winner: string | null; status: "done" | "live" | "upcoming" | "bye" }
export interface Bracket { projected: boolean; field: number; rounds: { round: number; week: number; name: string; games: BracketGame[] }[]; champion: string | null }

function seedOrder(size: number) {
  let arr = [1, 2];
  while (arr.length < size) { const n = arr.length * 2 + 1; arr = arr.flatMap((s) => [s, n - s]); }
  return arr;
}

async function computeBracket(b: Bundle, poolMap: Map<string, HoopsPlayer>, ros: Map<string, string[]>, standings: StandRow[], curWeek: number): Promise<Bracket | null> {
  const field = Math.min(b.state.playoff_teams as number, standings.length);
  if (field < 2) return null;
  const roundsN = Math.ceil(Math.log2(field));
  const size = 2 ** roundsN;
  const seeds = standings.slice(0, field).map((s, i) => ({ teamId: s.teamId, seed: i + 1 }));
  const projected = curWeek <= b.state.weeks;
  const order = seedOrder(size);
  let current: (BracketSide | null)[] = order.map((sd) => (sd <= field ? { ...seeds[sd - 1]!, score: null } : null));
  const rounds: Bracket["rounds"] = [];
  const names = (r: number) => (r === roundsN ? "Final" : r === roundsN - 1 ? "Semifinals" : r === roundsN - 2 ? "Quarterfinals" : `Round ${r}`);
  for (let r = 1; r <= roundsN; r++) {
    const week = b.state.weeks + r;
    const games: BracketGame[] = [];
    const next: (BracketSide | null)[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const A = current[i] ?? null, B = current[i + 1] ?? null;
      if (!A || !B) {
        const adv = A ?? B;
        games.push({ a: A, b: B, winner: adv?.teamId ?? null, status: "bye" });
        next.push(adv ? { ...adv, score: null } : null);
        continue;
      }
      if (projected || week > curWeek) { games.push({ a: A, b: B, winner: null, status: "upcoming" }); next.push(null); continue; }
      const ta = await teamWeek(b, A.teamId, week, poolMap, ros);
      const tb = await teamWeek(b, B.teamId, week, poolMap, ros);
      let sa = ta.points, sb = tb.points;
      if (b.format !== "points") { const c = compareCategories(b.sport, b.categories, ta.totals, tb.totals); sa = c.wins; sb = c.losses; }
      const done = week < curWeek;
      const winner = done ? (sa > sb ? A : sb > sa ? B : A.seed < B.seed ? A : B) : null;
      games.push({ a: { ...A, score: Math.round(sa * 10) / 10 }, b: { ...B, score: Math.round(sb * 10) / 10 }, winner: winner?.teamId ?? null, status: done ? "done" : "live" });
      next.push(winner ? { ...winner, score: null } : null);
    }
    rounds.push({ round: r, week, name: names(r), games });
    current = next;
  }
  const finalGame = rounds[rounds.length - 1]?.games[0];
  return { projected, field, rounds, champion: finalGame?.status === "done" ? finalGame.winner : null };
}

function pickLabel(picks: any[], teams: Team[], id: string) {
  const p = picks.find((x) => x.id === id);
  if (!p) return "Draft pick";
  const t = teams.find((x) => x.id === p.original_team);
  return `${p.season} R${p.round}${t ? ` (${t.name})` : ""}`;
}

/* ------------------------------ Hub (single read for the UI) ------------------------------ */

export async function getHoopsHub(leagueId: string, userId: string, opts: { day?: string | undefined; week?: number | undefined; viewTeamId?: string | undefined }) {
  const role = await assertMember(leagueId, userId);
  const b = await leagueBundle(leagueId);
  await ensureHoopsPicks(b).catch(() => null);
  const pool = await loadPool(b.conn, b.weights, b.sport);
  const state = await advanceDraft(b, pool);
  b.state = state;
  const poolMap = new Map(pool.map((p) => [p.id, p]));
  const ros = await rosters(b.conn, leagueId);
  const hubTaxi = b.isDynasty ? await hoopsTaxiIds(b.conn, leagueId) : new Set<string>();
  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));
  const myTeam = b.teams.find((t) => mineIds.has(t.id)) ?? null;
  const today = easternDayKey();
  const day = opts.day ?? today;
  const rosteredIds = new Set([...ros.values()].flat());

  const base = {
    role,
    league: { id: b.league.id, name: b.league.name, format: b.format, sport: b.sport },
    status: state.status as string,
    slots: b.slots,
    weights: b.weights,
    categories: b.categories,
    teams: b.teams.map((t) => ({ id: t.id, name: t.name, abbr: t.abbr, logo: t.logo_url, isMine: t.id === myTeam?.id, size: (ros.get(t.id) ?? []).filter((id) => !hubTaxi.has(id)).length })),
    myTeamId: myTeam?.id ?? null,
    cap: rosterCap(b.slots),
    isDynasty: b.isDynasty,
    season: b.state.season as number,
    draftKind: (state.draft_kind ?? "startup") as string,
    playoffTeams: state.playoff_teams as number,
  };
  const futurePicks = b.isDynasty
    ? (((await b.conn.from("hoops_draft_picks").select("id,season,round,original_team,owner_team,used").eq("league_id", leagueId).eq("used", false).order("season").order("round")).data ?? []) as any[])
    : [];
  const dynastyValue: Record<string, number> = {};
  if (b.isDynasty && b.sport === "nba") {
    const { nbaDynastyBoard } = await import("./dynasty-rank.server");
    for (const r of await nbaDynastyBoard()) dynastyValue[r.id] = r.score;
  } else if (b.isDynasty) {
    for (const p of pool) dynastyValue[p.id] = Math.round(dynastyScore(p) * 10) / 10;
  }
  const boardRankMap = Object.fromEntries(await boardRanks(b.conn, b.sport)) as Record<string, number>;

  // Draft view.
  const { data: picks } = await b.conn.from("hoops_picks").select("overall,team_id,player_id,auto").eq("league_id", leagueId).order("overall");
  const draft = {
    order: state.draft_order as string[],
    rounds: state.rounds as number,
    currentPick: state.current_pick as number,
    onClock: state.status === "drafting" && state.draft_order.length ? pickOwnerFor(state.draft_order, state.current_pick, await startupOwnersFor(leagueId, state)) : null,
    expiresAt: state.pick_expires_at as string | null,
    seconds: state.seconds_per_pick as number,
    picks: (picks ?? []).map((p: any) => ({ ...p, player: poolMap.get(p.player_id) ?? null })),
  };
  const available = (state.status === "active" ? pool : await draftPool(b, pool)).filter((p) => !rosteredIds.has(p.id)).slice(0, 250);
  const extras = { futurePicks, dynastyValue, boardRanks: boardRankMap };

  if (state.status !== "active") return { ...base, ...extras, draft, available, lineup: null, matchup: null, standings: [], bracket: null as Bracket | null, week: 0, curWeek: 0, weeks: state.weeks as number, day, trades: [], rosters: {} as Record<string, HoopsPlayer[]> };

  // Lineup for the selected day.
  const teamId = opts.viewTeamId ?? myTeam?.id ?? b.teams[0]!.id;
  if (day === easternDayKey()) void syncDailyLive(b.sport).catch(() => null);
  const sched = await gamesOn(b.conn, [day], b.sport);
  const dayGames = sched.get(day) ?? new Map();
  const roster = (ros.get(teamId) ?? []).map((id) => poolMap.get(id)).filter(Boolean) as HoopsPlayer[];
  const { lineup, saved } = await lineupFor(b.conn, leagueId, teamId, day, b.slots, roster, new Set(dayGames.keys()), b.sport);
  const { data: dayLines } = roster.length
    ? await b.conn.from("fantasy_player_games").select("player_id,stats,final").eq("sport", b.sport).eq("game_date", day).in("player_id", roster.map((p) => p.id))
    : { data: [] };
  const now = Date.now();
  const dproj = await dayProjections(b.sport, b.conn, [day], roster.map((p) => p.id));
  const lineupView = lineup.map((l) => {
    const dp = l.playerId ? dproj.get(`${day}|${l.playerId}`) : undefined;
    const p = l.playerId ? poolMap.get(l.playerId) ?? null : null;
    const g = p?.team ? dayGames.get(p.team) : undefined;
    const line = (dayLines ?? []).find((x: any) => x.player_id === l.playerId);
    return {
      ...l,
      player: p,
      game: g ? { opp: g.opp, home: g.home, starts: g.starts, state: g.state } : null,
      locked: !!g && (Date.parse(g.starts) <= now || day < today),
      line: line?.stats ?? null,
      fpts: line ? fantasyPoints(line.stats, b.weights) : null,
      dayProj: dp ? Math.round(fantasyPoints(dp.stats, b.weights) * 10) / 10 : p && g ? Math.round(dayAdjusted(b.sport, p, g) * 10) / 10 : null,
      projLine: dp?.stats ?? null,
    };
  });

  // Matchup for the week.
  const playoffRounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, Math.min(state.playoff_teams, b.teams.length)))));
  const curWeek = Math.min(state.weeks + playoffRounds, weekOf(state.season_start, today));
  const week = opts.week ?? curWeek;
  const { data: games } = await b.conn.from("hoops_matchups").select("week,team_a,team_b").eq("league_id", leagueId);
  const pairOf = (w: number, t: string) => (games ?? []).find((g: any) => g.week === w && (g.team_a === t || g.team_b === t));
  const focus = myTeam?.id ?? b.teams[0]!.id;
  const pair = pairOf(week, focus);
  let matchup: any = null;
  if (pair) {
    const a = await teamWeek(b, pair.team_a, week, poolMap, ros);
    const bb = pair.team_b ? await teamWeek(b, pair.team_b, week, poolMap, ros) : null;
    const cats = bb ? compareCategories(b.sport, b.categories, a.totals, bb.totals) : null;
    const winA = bb ? hoopsWinPct(a, bb) : 100;
    matchup = { week, days: weekDays(state.season_start, week), a: { teamId: pair.team_a, ...a }, b: bb && pair.team_b ? { teamId: pair.team_b, ...bb } : null, cats, winA };
  }

  const standings = await computeStandings(b, poolMap, ros, Math.min(curWeek, state.weeks + 1));
  const bracket = await computeBracket(b, poolMap, ros, standings, curWeek);
  if (!pair && week > state.weeks && bracket) {
    const g = bracket.rounds.flatMap((r) => r.games.map((x) => ({ ...x, week: r.week }))).find((x) => x.week === week && x.a && (x.a.teamId === focus || x.b?.teamId === focus));
    if (g?.a && g.b) {
      const a = await teamWeek(b, g.a.teamId, week, poolMap, ros);
      const bb = await teamWeek(b, g.b.teamId, week, poolMap, ros);
      matchup = { week, days: weekDays(state.season_start, week), a: { teamId: g.a.teamId, ...a }, b: { teamId: g.b.teamId, ...bb }, cats: compareCategories(b.sport, b.categories, a.totals, bb.totals), winA: hoopsWinPct(a, bb), playoff: true };
    }
  }

  const { data: trades } = await b.conn.from("hoops_trades").select("*").eq("league_id", leagueId).order("created_at", { ascending: false }).limit(30);
  const rosterMap: Record<string, HoopsPlayer[]> = {};
  for (const t of b.teams) rosterMap[t.id] = (ros.get(t.id) ?? []).map((id) => poolMap.get(id)).filter(Boolean).sort((x: any, y: any) => y.value - x.value) as HoopsPlayer[];
  const tradeView = (trades ?? []).map((t: any) => ({ ...t, sendPlayers: t.send.map((id: string) => poolMap.get(id)?.name ?? "Player"), receivePlayers: t.receive.map((id: string) => poolMap.get(id)?.name ?? "Player"), sendPickLabels: (t.send_picks ?? []).map((id: string) => pickLabel(futurePicks, b.teams, id)), receivePickLabels: (t.receive_picks ?? []).map((id: string) => pickLabel(futurePicks, b.teams, id)) }));

  return {
    ...base,
    ...extras,
    bracket,
    draft,
    available,
    lineup: { teamId, day, saved, slots: lineupView, gamesToday: dayGames.size, canEdit: teamId === myTeam?.id || role === "commissioner" },
    matchup,
    standings,
    week,
    curWeek,
    weeks: state.weeks as number,
    day,
    trades: tradeView,
    rosters: rosterMap,
  };
}

/* ------------------------------ Writes ------------------------------ */

async function assertOwnsTeam(leagueId: string, userId: string, teamId: string) {
  const conn = await db();
  const role = await assertMember(leagueId, userId);
  const { data } = await conn.from("teams_v2").select("owner_user_id,league_id").eq("id", teamId).single();
  if (!data || data.league_id !== leagueId) throw new Error("Team not found.");
  if (role !== "commissioner" && !(await (await import("./team-access.server")).managesTeam(teamId, userId, data.owner_user_id))) throw new Error("That's not your team.");
  return conn;
}

export async function saveHoopsLineup(leagueId: string, userId: string, teamId: string, day: string, slots: { slot: string; index: number; playerId: string | null }[]) {
  const today = easternDayKey();
  if (day < today) throw new Error("That day is over.");
  // The lookups don't depend on each other, so they run together.
  const [conn, b] = await Promise.all([assertOwnsTeam(leagueId, userId, teamId), leagueBundle(leagueId), import("./knockout.server").then((k) => k.assertNotEliminated(leagueId, teamId))]);
  const [poolRows, rosters, lockAt] = await Promise.all([loadPool(conn, b.weights, b.sport), activeRosters(conn, leagueId), lockClock(b, day)]);
  const pool = new Map(poolRows.map((p) => [p.id, p]));
  const ros = new Set(rosters.get(teamId) ?? []);
  const isLocked = (pid: string | null) => {
    const at = lockAt(pid ? pool.get(pid)?.team : null);
    return at != null && at <= Date.now();
  };
  const lockedMsg = (name: string) => b.lockMode === "week" ? `Lineups are locked for this week (they locked at the week's first game). ${name} stays put until Monday.` : b.lockMode === "day" ? `Lineups locked at today's first game — ${name} can't move until tomorrow.` : `${name} is locked — his game started.`;
  // Previous lineup for lock checks.
  const roster = [...ros].map((id) => pool.get(id)).filter(Boolean) as HoopsPlayer[];
  const prev = (await lineupFor(conn, leagueId, teamId, day, b.slots, roster, null, b.sport)).lineup;
  // The league's IR rule (ir-rules.ts), stored with the waiver settings.
  const [{ irEligible }, { data: wRow }] = await Promise.all([import("./ir-rules"), conn.from("league_settings").select("waiver_json").eq("league_id", leagueId).maybeSingle()]);
  const irRule = (wRow?.waiver_json as { ir_rule?: string } | null)?.ir_rule ?? "out";
  const seen = new Set<string>();
  for (const s of slots) {
    if (!s.playerId) continue;
    if (!ros.has(s.playerId)) throw new Error("A player isn't on your roster.");
    if (seen.has(s.playerId)) throw new Error("A player is in two slots.");
    seen.add(s.playerId);
    const p = pool.get(s.playerId);
    if (!p || !canFill(b.sport, s.slot, p.positions)) throw new Error(`${p?.name ?? "Player"} can't play ${s.slot}.`);
    // The league's IR rule (ir-rules.ts). Daily sports have no separate IR list, so "IR only" means Out here.
    if (s.slot === "IR" && !(prev.some((x) => x.playerId === s.playerId && x.slot === "IR")) && availabilityOf(p.injury) !== "out" && !irEligible(p.injury, irRule === "ir_only" ? "out" : irRule)) {
      throw new Error(`${p.name} isn't listed ${b.sport === "mlb" ? "on the IL" : irRule === "doubtful" ? "Doubtful or Out" : irRule === "questionable" ? "with an injury" : "Out"} — only injured players can go on IR.`);
    }
    const before = prev.find((x) => x.playerId === s.playerId);
    if (isLocked(s.playerId) && before && (before.slot !== s.slot)) throw new Error(lockedMsg(p.name));
  }
  for (const before of prev) {
    if (before.playerId && isLocked(before.playerId) && before.slot !== "BN" && !slots.some((s) => s.playerId === before.playerId && s.slot === before.slot)) {
      throw new Error(lockedMsg(pool.get(before.playerId)?.name ?? "A player"));
    }
  }
  // Weekly leagues keep one lineup per week, saved on the week's first day; stray later days are cleared
  // so every day of the week reads that one lineup.
  let saveDay = day;
  if (b.lockMode === "week" && b.state.season_start) {
    const wk = weekDays(b.state.season_start as string, weekOf(b.state.season_start, day));
    saveDay = wk[0]! < today ? today : wk[0]!;
    await conn.from("daily_lineups").delete().eq("team_id", teamId).gte("lineup_date", saveDay).lte("lineup_date", wk[6]!);
  }
  // The day's lineup is replaced as a set. Keep what was there so a failed write can be put back: a save must
  // never leave the day with no lineup, and it must never say "saved" when it wasn't.
  const { data: before } = await conn.from("daily_lineups").select("league_id, team_id, lineup_date, slot, slot_index, player_id").eq("team_id", teamId).eq("lineup_date", saveDay);
  const cleared = await conn.from("daily_lineups").delete().eq("team_id", teamId).eq("lineup_date", saveDay);
  if (cleared.error) throw new Error("Your lineup didn't save. Try again.");
  const rows = slots.filter((s) => s.playerId).map((s) => ({ league_id: leagueId, team_id: teamId, lineup_date: saveDay, slot: s.slot, slot_index: s.index, player_id: s.playerId }));
  if (rows.length) {
    const { error } = await conn.from("daily_lineups").insert(rows);
    if (error) {
      if (before?.length) await conn.from("daily_lineups").insert(before).then(() => null, () => null);
      throw new Error("Your lineup didn't save. Try again.");
    }
  }
  return { ok: true };
}

export async function startActiveHoops(leagueId: string, userId: string, teamId: string, day: string) {
  const conn = await assertOwnsTeam(leagueId, userId, teamId);
  const b = await leagueBundle(leagueId);
  if (b.lockMode === "week" && b.state.season_start) {
    await startActiveHoopsWeek(leagueId, userId, teamId, weekOf(b.state.season_start, day));
    return { ok: true };
  }
  const pool = new Map((await loadPool(conn, b.weights, b.sport)).map((p) => [p.id, p]));
  const baseRoster = ((await activeRosters(conn, leagueId)).get(teamId) ?? []).map((id) => pool.get(id)).filter(Boolean) as HoopsPlayer[];
  const dproj = await dayProjections(b.sport, conn, [day], baseRoster.map((p) => p.id));
  const sched = (await gamesOn(conn, [day], b.sport)).get(day) ?? new Map();
  // Start/sit off today's projection, not the season number.
  const roster = baseRoster.map((p) => {
    const dp = dproj.get(`${day}|${p.id}`);
    if (dp) return { ...p, proj: fantasyPoints(dp.stats, b.weights) };
    const g = p.team ? sched.get(p.team) : undefined;
    return g ? { ...p, proj: dayAdjusted(b.sport, p, g) } : p;
  });
  const lockAt = await lockClock(b, day);
  const unlocked = roster.filter((p) => { const at = lockAt(p.team); return at == null || at > Date.now(); });
  const prev = (await lineupFor(conn, leagueId, teamId, day, b.slots, roster, null, b.sport)).lineup;
  // Keep locked players where they are; auto-fill around them.
  const lockedSlots = prev.filter((l) => l.playerId && !unlocked.some((u) => u.id === l.playerId));
  let auto = autoLineup(b.slots, unlocked, new Set(sched.keys()), b.sport);
  {
    // Optimal lineup over the open slots: players with a game today, by today's projection
    // (restrictive slots first, then swaps that raise the total). Out players and IR stay put.
    const lockedIds = new Set(lockedSlots.map((l) => l.playerId!));
    const openSlots = b.slots.map((x) => ({ slot: x.slot, count: x.slot === "BN" || x.slot === "IR" ? x.count : x.count - lockedSlots.filter((l) => l.slot === x.slot).length }));
    const irKeep = prev.filter((l) => l.slot === "IR" && l.playerId && !lockedIds.has(l.playerId)).map((l) => l.playerId!);
    const cands = unlocked.filter((p) => !irKeep.includes(p.id) && p.team && sched.has(p.team) && availabilityOf(p.injury) !== "out").map((p) => ({ id: p.id, positions: p.positions, value: p.proj * todayFactor(availabilityOf(p.injury)) }));
    const best = bestLineup(openSlots, cands, FANTASY_SPORTS[b.sport].slotEligibility);
    const startIds = new Set(best.starters.map((x) => x.id).filter(Boolean) as string[]);
    const counters: Record<string, number> = {};
    const out: Lineup = [];
    for (const x of best.starters) {
      // Slot indexes skip those taken by locked players.
      let idx = counters[x.slot] ?? 0;
      while (lockedSlots.some((l) => l.slot === x.slot && l.index === idx)) idx += 1;
      counters[x.slot] = idx + 1;
      out.push({ slot: x.slot, index: idx, playerId: x.id });
    }
    const bench = unlocked.filter((p) => !startIds.has(p.id) && !irKeep.includes(p.id) && !lockedIds.has(p.id));
    let bi = 0;
    for (const sl of expandSlots(b.slots).filter((x) => x.slot === "BN")) out.push({ slot: "BN", index: sl.index, playerId: bench[bi++]?.id ?? null });
    while (bi < bench.length) out.push({ slot: "BN", index: 100 + bi, playerId: bench[bi++]!.id });
    irKeep.forEach((id, i) => out.push({ slot: "IR", index: i, playerId: id }));
    auto = [...out, ...lockedSlots];
  }
  const merged = auto;
  const dedup = new Set<string>();
  const clean = merged.map((m) => { if (m.playerId && dedup.has(m.playerId)) return { ...m, playerId: null }; if (m.playerId) dedup.add(m.playerId); return m; });
  return saveHoopsLineup(leagueId, userId, teamId, day, clean);
}

/**
 * Weekly-lock leagues: one lineup for the week, chosen by each player's total
 * projected points across the week's games (two-start pitchers and goalies
 * with more starts rank higher). IR stays as is.
 */
async function setWeeklyLineup(b: Bundle, leagueId: string, userId: string, teamId: string, week: number) {
  const conn = await assertOwnsTeam(leagueId, userId, teamId);
  const days = weekDays(b.state.season_start as string, week);
  const today = easternDayKey();
  if (days[6]! < today) return { ok: true, days: 0 };
  const lockAt = (await lockClock(b, days[0]! < today ? today : days[0]!))(null);
  if (lockAt != null && lockAt <= Date.now()) throw new Error("This week's lineups already locked. Next week's open Monday.");
  const pool = new Map((await loadPool(conn, b.weights, b.sport)).map((p) => [p.id, p]));
  const roster = ((await activeRosters(conn, leagueId)).get(teamId) ?? []).map((id) => pool.get(id)).filter(Boolean) as HoopsPlayer[];
  const sched = await gamesOn(conn, days, b.sport);
  const dproj = await dayProjections(b.sport, conn, days, roster.map((p) => p.id));
  const prev = (await lineupFor(conn, leagueId, teamId, days[0]! < today ? today : days[0]!, b.slots, roster, null, b.sport)).lineup;
  const irKeep = prev.filter((l) => l.slot === "IR" && l.playerId).map((l) => l.playerId!);
  const weekValue = (p: HoopsPlayer) => days.reduce((n, d) => { const g = p.team ? sched.get(d)?.get(p.team) : undefined; return n + (g ? dayValue(b, p, g, dproj.get(`${d}|${p.id}`)) : 0); }, 0);
  const cands = roster.filter((p) => !irKeep.includes(p.id)).map((p) => ({ id: p.id, positions: p.positions, value: weekValue(p) }));
  const best = bestLineup(b.slots, cands, FANTASY_SPORTS[b.sport].slotEligibility);
  const startIds = new Set(best.starters.map((x) => x.id).filter(Boolean) as string[]);
  const bench = roster.filter((p) => !startIds.has(p.id) && !irKeep.includes(p.id));
  const lineup: Lineup = [
    ...best.starters.map((x) => ({ slot: x.slot, index: x.index, playerId: x.id })),
    ...bench.map((p, i) => ({ slot: "BN", index: i, playerId: p.id })),
    ...irKeep.map((id, i) => ({ slot: "IR", index: i, playerId: id })),
  ];
  await saveHoopsLineup(leagueId, userId, teamId, days[0]! < today ? today : days[0]!, lineup);
  return { ok: true, days: days.filter((d) => d >= today).length };
}

/** ESPN-style "Start active players" for every remaining day of the given week. */
export async function startActiveHoopsWeek(leagueId: string, userId: string, teamId: string, week: number) {
  const b = await leagueBundle(leagueId);
  const today = easternDayKey();
  if (b.lockMode === "week") return setWeeklyLineup(b, leagueId, userId, teamId, week);
  const days = weekDays(b.state.season_start as string, week).filter((d) => d >= today);
  let done = 0;
  for (const day of days) {
    await startActiveHoops(leagueId, userId, teamId, day);
    done++;
  }
  return { ok: true, days: done };
}

export async function hoopsAddDrop(leagueId: string, userId: string, teamId: string, addId: string, dropId: string | null, viaWaiver = false) {
  const conn = await assertOwnsTeam(leagueId, userId, teamId);
  const b = await leagueBundle(leagueId);
  if (b.state.status !== "active") throw new Error("Free agency opens after the draft.");
  await (await import("./knockout.server")).assertNotEliminated(leagueId, teamId);
  const ros = (await rosters(conn, leagueId)).get(teamId) ?? [];
  const { data: taken } = await conn.from("fantasy_rosters").select("id").eq("league_id", leagueId).eq("player_id", addId).maybeSingle();
  if (taken) throw new Error("Someone already has him.");
  if (!viaWaiver) {
    const { isOnWaivers } = await import("./waivers.server");
    if (await isOnWaivers(leagueId, addId)) throw new Error("That player is on waivers — put in a claim instead.");
  }
  if (dropId && !ros.includes(dropId)) throw new Error("You don't have the player you're dropping.");
  // Taxi players don't use a roster spot (dropping one doesn't free one either).
  const taxiIds = b.isDynasty ? await hoopsTaxiIds(conn, leagueId) : new Set<string>();
  const activeCount = ros.filter((id) => !taxiIds.has(id)).length;
  if (activeCount - (dropId && !taxiIds.has(dropId) ? 1 : 0) >= rosterCap(b.slots)) throw new Error("Roster full — pick someone to drop.");
  {
    // Weekly acquisitions cap (league setting); waiver claims count too.
    const cap = (b.state.max_adds_week as number | null) ?? null;
    if (cap != null && b.state.season_start) {
      const used = await addsThisWeek(conn, leagueId, teamId, b.state.season_start as string);
      if (used >= cap) throw new Error(`You've used all ${cap} adds this week. They reset Monday.`);
    }
    // IR: a player who's no longer out must come off IR before any add.
    const irBlock = await healthyOnIr(conn, b, leagueId, teamId);
    if (irBlock && irBlock.split("|")[0] !== dropId) throw new Error(`${irBlock.split("|")[1] ?? "A player"} is back from injury — move him out of IR (or drop him) before adding.`);
  }
  await assertTeamOffenseLimit(b, teamId, addId, dropId);
  if (b.eligible) {
    const { data: fp } = await conn.from("fantasy_players").select("team_code,positions").eq("sport", b.sport).eq("id", addId).maybeSingle();
    if (!fp || !b.eligible({ team: fp.team_code, positions: fp.positions ?? [] })) throw new Error("That player isn't eligible in this league.");
  }
  // Dynasty: between the end of the season (playoffs done) and the rookie draft,
  // first-year players are saved for the draft — the same rule football has.
  if (b.isDynasty && b.state.season_start) {
    const field = Math.min(Number(b.state.playoff_teams) || 0, b.teams.length);
    const rounds = field >= 2 ? Math.ceil(Math.log2(field)) : 0;
    if (weekOf(b.state.season_start, easternDayKey()) > Number(b.state.weeks) + rounds) {
      const { data: fp } = await conn.from("fantasy_players").select("experience").eq("sport", b.sport).eq("id", addId).maybeSingle();
      if (fp?.experience === 0) throw new Error("Rookies are saved for the rookie draft. They can be added once it's over.");
    }
  }
  if (dropId) {
    await conn.from("fantasy_rosters").delete().eq("league_id", leagueId).eq("player_id", dropId);
    const { placeOnWaivers } = await import("./waivers.server");
    await placeOnWaivers(leagueId, dropId);
  }
  const { error } = await conn.from("fantasy_rosters").insert({ league_id: leagueId, team_id: teamId, player_id: addId, acquired_via: viaWaiver ? "waiver" : "free_agent" });
  if (error) throw new Error(error.message);
  // Logged so weekly add limits count every add (even if he's dropped again), recaps list
  // the move and Superlatives credit pickups — every daily sport, not just basketball.
  if (b.state.season_start) {
    await conn.from("league_transactions").insert({ league_id: leagueId, team_id: teamId, created_by: userId, kind: "add", summary: "Added a player", detail: { addPlayerId: addId, dropPlayerId: dropId, week: weekOf(b.state.season_start, easternDayKey()), via: viaWaiver ? "waiver" : "free_agent" } }).then(() => null, () => null);
  }
  return { ok: true };
}

/** Adds made this fantasy week (Monday–Sunday, ET) by a team. */
async function addsThisWeek(conn: Db, leagueId: string, teamId: string, seasonStart: string) {
  const week = weekOf(seasonStart, easternDayKey());
  const { data } = await conn.from("league_transactions").select("detail").eq("league_id", leagueId).eq("team_id", teamId).eq("kind", "add").gte("created_at", new Date(Date.now() - 8 * 86_400_000).toISOString());
  return ((data ?? []) as { detail: { week?: number } }[]).filter((r) => Number(r.detail?.week) === week).length;
}

/** "id|name" of a player sitting in IR today who isn't listed Out (IR is only for injured players). */
async function healthyOnIr(conn: Db, b: Bundle, leagueId: string, teamId: string): Promise<string | null> {
  const today = easternDayKey();
  const { data } = await conn.from("daily_lineups").select("lineup_date, slot, player_id").eq("team_id", teamId).lte("lineup_date", today).order("lineup_date", { ascending: false }).limit(40);
  const rows = (data ?? []) as { lineup_date: string; slot: string; player_id: string }[];
  const latest = rows[0]?.lineup_date;
  const ir = rows.filter((r) => r.lineup_date === latest && r.slot === "IR").map((r) => r.player_id);
  if (!ir.length) return null;
  const { data: ps } = await conn.from("fantasy_players").select("id, full_name, injury_status").eq("sport", b.sport).in("id", ir);
  const healthy = ((ps ?? []) as { id: string; full_name: string; injury_status: string | null }[]).find((p) => availabilityOf(p.injury_status) !== "out");
  void leagueId;
  return healthy ? `${healthy.id}|${healthy.full_name}` : null;
}

export async function proposeHoopsTrade(leagueId: string, userId: string, fromTeam: string, toTeam: string, send: string[], receive: string[], note: string, sendPicks: string[] = [], receivePicks: string[] = []) {
  const conn = await assertOwnsTeam(leagueId, userId, fromTeam);
  if (!send.length && !receive.length && !sendPicks.length && !receivePicks.length) throw new Error("Add at least one player or pick.");
  if (sendPicks.length || receivePicks.length) {
    const { data: pk } = await conn.from("hoops_draft_picks").select("id,owner_team,used").eq("league_id", leagueId).in("id", [...sendPicks, ...receivePicks]);
    const own = new Map<string, any>((pk ?? []).map((p: any) => [p.id, p]));
    if (sendPicks.some((id) => own.get(id)?.owner_team !== fromTeam || own.get(id)?.used)) throw new Error("You don't own a pick you're sending.");
    if (receivePicks.some((id) => own.get(id)?.owner_team !== toTeam || own.get(id)?.used)) throw new Error("They don't own a pick you asked for.");
  }
  const ros = await rosters(conn, leagueId);
  if (send.some((p) => !(ros.get(fromTeam) ?? []).includes(p))) throw new Error("You don't own a player you're sending.");
  if (receive.some((p) => !(ros.get(toTeam) ?? []).includes(p))) throw new Error("They don't own a player you asked for.");
  await conn.from("hoops_trades").insert({ league_id: leagueId, from_team: fromTeam, to_team: toTeam, send, receive, send_picks: sendPicks, receive_picks: receivePicks, note: note.slice(0, 300) });
  return { ok: true };
}

export async function respondHoopsTrade(leagueId: string, userId: string, tradeId: string, action: "accept" | "reject" | "cancel") {
  const conn = await db();
  const { data: t } = await conn.from("hoops_trades").select("*").eq("id", tradeId).eq("league_id", leagueId).single();
  if (!t || t.status !== "pending") throw new Error("That trade is no longer open.");
  await assertOwnsTeam(leagueId, userId, action === "cancel" ? t.from_team : t.to_team);
  if (action !== "accept") {
    await conn.from("hoops_trades").update({ status: action === "cancel" ? "cancelled" : "rejected", resolved_at: new Date().toISOString() }).eq("id", tradeId);
    return { ok: true };
  }
  const b = await leagueBundle(leagueId);
  const ros = await rosters(conn, leagueId);
  const fromR = ros.get(t.from_team) ?? [], toR = ros.get(t.to_team) ?? [];
  if (t.send.some((p: string) => !fromR.includes(p)) || t.receive.some((p: string) => !toR.includes(p))) throw new Error("Rosters changed — this trade can't go through.");
  const cap = rosterCap(b.slots);
  // Taxi players don't count; a traded taxi player joins the other team's active roster.
  const taxiIds = b.isDynasty ? await hoopsTaxiIds(conn, leagueId) : new Set<string>();
  const act = (ids: string[]) => ids.filter((id) => !taxiIds.has(id)).length;
  if (act(fromR) - act(t.send) + t.receive.length > cap || act(toR) - act(t.receive) + t.send.length > cap) throw new Error("A roster would go over the limit.");
  for (const p of t.send) await conn.from("fantasy_rosters").update({ team_id: t.to_team, acquired_via: "trade", ...(taxiIds.has(p) ? { taxi: false } : {}) }).eq("league_id", leagueId).eq("player_id", p);
  for (const p of t.receive) await conn.from("fantasy_rosters").update({ team_id: t.from_team, acquired_via: "trade", ...(taxiIds.has(p) ? { taxi: false } : {}) }).eq("league_id", leagueId).eq("player_id", p);
  const { data: pk } = await conn.from("hoops_draft_picks").select("id,owner_team,used").eq("league_id", leagueId).in("id", [...(t.send_picks ?? []), ...(t.receive_picks ?? [])]);
  const own = new Map<string, any>((pk ?? []).map((p: any) => [p.id, p]));
  if ((t.send_picks ?? []).some((id: string) => own.get(id)?.owner_team !== t.from_team || own.get(id)?.used) || (t.receive_picks ?? []).some((id: string) => own.get(id)?.owner_team !== t.to_team || own.get(id)?.used)) throw new Error("Pick ownership changed — this trade can't go through.");
  for (const id of t.send_picks ?? []) await conn.from("hoops_draft_picks").update({ owner_team: t.to_team }).eq("id", id);
  for (const id of t.receive_picks ?? []) await conn.from("hoops_draft_picks").update({ owner_team: t.from_team }).eq("id", id);
  await conn.from("hoops_trades").update({ status: "accepted", resolved_at: new Date().toISOString() }).eq("id", tradeId);
  return { ok: true };
}

export type HoopsHub = Awaited<ReturnType<typeof getHoopsHub>>;


/* ------------------------------ Daily projections view ------------------------------ */

export async function getHoopsProjections(leagueId: string, userId: string, day: string) {
  await assertMember(leagueId, userId);
  const b = await leagueBundle(leagueId);
  const [dproj, ros, { data: players }, { data: grades }, { data: params }] = await Promise.all([
    dayProjections(b.sport, b.conn, [day]),
    activeRosters(b.conn, leagueId),
    b.conn.from("fantasy_players").select("id,full_name,team_code,positions,headshot_url,injury_status,season_avg").eq("sport", b.sport),
    b.sport === "nba" ? b.conn.from("nba_projection_grades").select("*").order("game_date", { ascending: false }).limit(14) : Promise.resolve({ data: [] as any[] }),
    b.sport === "nba" ? b.conn.from("nba_projection_params").select("*") : Promise.resolve({ data: [] as any[] }),
  ]);
  const owner = new Map<string, string>();
  for (const [t, ids] of ros) for (const id of ids) owner.set(id, t);
  const meta = new Map((players ?? []).map((p: any) => [p.id, p]));
  const rows = [...dproj.entries()].map(([k, v]) => {
    const id = k.split("|")[1]!;
    const m: any = meta.get(id);
    const scale = fantasyPoints(v.stats, b.weights) / Math.max(0.1, fantasyPoints(v.stats, b.def.defaultPoints as Record<string, number>));
    return {
      id,
      name: m?.full_name ?? "Player",
      team: m?.team_code ?? null,
      positions: (m?.positions ?? []) as string[],
      headshot: m?.headshot_url ?? null,
      injury: m?.injury_status ?? null,
      opp: v.opp,
      home: v.home,
      starts: v.starts,
      stats: v.stats,
      fpts: Math.round(fantasyPoints(v.stats, b.weights) * 10) / 10,
      floor: Math.round(v.floor * scale * 10) / 10,
      ceiling: Math.round(v.ceiling * scale * 10) / 10,
      seasonFpts: m?.season_avg ? Math.round(fantasyPoints(m.season_avg, b.weights) * 10) / 10 : null,
      factors: v.factors,
      ownerTeam: owner.get(id) ?? null,
    };
  }).sort((x, y) => y.fpts - x.fpts);
  return { day, rows, grades: grades ?? [], params: params ?? [] };
}
export type HoopsProjections = Awaited<ReturnType<typeof getHoopsProjections>>;

/* ------------------------------ Shared draft room (same screen as football) ------------------------------ */

const TIERS = ["Elite", "Strong", "Starter", "Depth"];

export async function getHoopsDraftRoom(leagueId: string, userId: string) {
  const role = await assertMember(leagueId, userId);
  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));
  const b = await leagueBundle(leagueId);
  const pool = await loadPool(b.conn, b.weights, b.sport);
  const s: any = await advanceDraft(b, pool);
  const n = Math.max(1, (s.draft_order ?? []).length || b.teams.length);
  const rookie = s.draft_kind === "rookie";
  const base = rookie ? 10_000 * (s.season - 2025) : 0;
  const { data: rawPicks } = await b.conn.from("hoops_picks").select("overall,team_id,player_id,auto,made_at").eq("league_id", leagueId).order("overall");
  const byId = new Map<string, { name: string; positions: string[]; team: string | null; headshot: string | null }>(pool.map((p) => [p.id, p]));
  const missing = (rawPicks ?? []).map((p: any) => p.player_id).filter((id: string) => !byId.has(id));
  if (missing.length) {
    const { data: extra } = await b.conn.from("fantasy_players").select("id,full_name,positions,team_code,headshot_url").eq("sport", b.sport).in("id", missing);
    for (const r of extra ?? []) byId.set(r.id, { name: r.full_name, positions: r.positions ?? [], team: r.team_code, headshot: r.headshot_url });
  }
  const picks = (rawPicks ?? [])
    .filter((p: any) => (rookie ? p.overall >= base : p.overall < 10_000))
    .map((p: any) => {
      const overall = p.overall - base + 1;
      const pl = byId.get(p.player_id);
      const round = Math.ceil(overall / n);
      const inRound = overall - (round - 1) * n;
      return {
        id: `${p.overall}`,
        round,
        pickInRound: round % 2 === 1 ? inRound : n - inRound + 1,
        overall,
        teamId: p.team_id,
        playerId: p.player_id,
        playerName: pl?.name ?? null,
        position: pl?.positions[0] ?? null,
        nflTeam: pl?.team ?? null,
        headshot: pl?.headshot ?? null,
        isAutopick: !!p.auto,
        pickedAt: p.made_at ?? null,
      };
    });
  const taken = new Set(((await b.conn.from("fantasy_rosters").select("player_id").eq("league_id", leagueId)).data ?? []).map((r: any) => r.player_id));
  const ordered = (await draftPool({ ...b, state: s }, pool)).filter((p) => !taken.has(p.id)).slice(0, 400);
  // Recent form: last 3 games in this league's scoring.
  const since = shiftDate(easternDayKey(), -45);
  const games = await paged<any>((f, t) => b.conn.from("fantasy_player_games").select("player_id,game_date,stats").eq("sport", b.sport).gte("game_date", since).order("game_date").range(f, t));
  const form = new Map<string, number[]>();
  for (const g of games) (form.get(g.player_id) ?? form.set(g.player_id, []).get(g.player_id)!).push(Math.round(fantasyPoints(g.stats, b.weights) * 10) / 10);
  const repl = [...pool].sort((x, y) => y.value - x.value)[Math.min(pool.length - 1, n * 10)]?.value ?? 0;
  const board = ordered.map((p, i) => {
    const tier = i < n ? 1 : i < n * 3 ? 2 : i < n * 7 ? 3 : 4;
    return {
      id: p.id,
      name: p.name,
      position: p.positions[0] ?? "UTIL",
      nflTeam: p.team ?? "",
      injury: p.injury ?? "",
      headshot: p.headshot,
      rank: p.rank,
      age: p.age,
      basis: b.isDynasty ? "dynasty" : "redraft",
      dynastyValue: null,
      adp: null as number | null,
      proj: p.proj,
      vor: Math.max(0, p.value - repl),
      tier,
      tierLabel: TIERS[tier - 1]!,
      bye: null as number | null,
      form: (form.get(p.id) ?? []).slice(-3),
      rookieLabel: rookie ? "Rookie" : null,
    };
  });
  const drafting = s.status === "drafting";
  const started = drafting || s.status === "active";
  const orderIdx = new Map<string, number>((s.draft_order ?? []).map((id: string, i: number) => [id, i + 1]));
  const teams = b.teams.map((t: any) => ({
    id: t.id,
    name: t.name,
    abbr: t.abbr ?? null,
    draftSlot: (drafting ? orderIdx.get(t.id) : null) ?? t.draft_slot ?? null,
    logoUrl: t.logo_url ?? null,
    ownerUserId: t.owner_user_id ?? null,
    isMine: mineIds.has(t.id),
  }));
  const my = teams.find((t) => t.isMine) ?? null;
  const total = n * s.rounds;
  return {
    sport: b.sport,
    draft: started
      ? {
          id: leagueId,
          status: drafting ? (s.paused ? "paused" : "live") : "complete",
          type: "snake",
          kind: s.draft_kind ?? null,
          rounds: s.rounds,
          secondsPerPick: drafting ? await hoopsPickSeconds(leagueId, s, s.current_pick) : s.seconds_per_pick,
          lateClock: s.draft_kind === "rookie" ? null : await (async () => {
            const { lateClockOf } = await import("./draft-rules");
            const l = lateClockOf((await (await import("./engine.server")).getLeagueSettings(leagueId).catch(() => null))?.draft.late_clock);
            return l ? { fromRound: l.from_round, seconds: Math.min(300, Math.max(30, l.seconds)) } : null;
          })(),
          currentOverallPick: drafting ? s.current_pick + 1 : null,
          currentTeamId: drafting && s.current_pick < total ? pickOwnerFor(s.draft_order, s.current_pick, await startupOwnersFor(leagueId, s)) : null,
          pickExpiresAt: s.pick_expires_at,
          startedAt: null,
          completedAt: null,
          season: s.season ?? null,
        }
      : null,
    teams,
    picks,
    board,
    myTeamId: my?.id ?? null,
    queue: my ? (((s.queues ?? {}) as Record<string, string[]>)[my.id] ?? []) : [],
    isCommish: role === "commissioner" || role === "co_commissioner",
    grades: [],
    leagueName: b.league.name,
    isDynasty: b.isDynasty,
    now: new Date().toISOString(),
    slots: expandSlots(b.slots).filter((x) => x.slot !== "BN" && x.slot !== "IR").map((x) => ({ label: x.slot, accepts: b.def.slotEligibility[x.slot] ?? b.def.positions })),
    positions: b.def.positions,
  };
}

export type HoopsDraftAction =
  | { kind: "pick"; playerId: string }
  | { kind: "autopick" }
  | { kind: "tick" }
  | { kind: "queue"; playerIds: string[] }
  | { kind: "status"; status: "live" | "paused" }
  | { kind: "start"; rounds: number; seconds: number }
  | { kind: "rookie" };

export async function hoopsDraftAction(leagueId: string, userId: string, a: HoopsDraftAction) {
  if (a.kind === "pick") return makeHoopsPick(leagueId, userId, a.playerId);
  if (a.kind === "start") return startHoopsDraft(leagueId, userId, { rounds: a.rounds, seconds: a.seconds });
  if (a.kind === "rookie") return startHoopsRookieDraft(leagueId, userId);
  await assertMember(leagueId, userId);
  const b = await leagueBundle(leagueId);
  if (a.kind === "tick") { await advanceDraft(b); return { ok: true }; }
  if (a.kind === "queue") {
    const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));
    const mine = b.teams.find((t) => mineIds.has(t.id));
    if (!mine) throw new Error("Claim a team before building a queue.");
    const queues = { ...((b.state.queues ?? {}) as Record<string, string[]>), [mine.id]: a.playerIds.slice(0, 100) };
    await b.conn.from("hoops_leagues").update({ queues }).eq("league_id", leagueId);
    return { ok: true };
  }
  if (!(await isCommish(leagueId, userId))) throw new Error("Commissioner only.");
  if (a.kind === "status") {
    const paused = a.status === "paused";
    await b.conn.from("hoops_leagues").update({
      paused,
      pick_expires_at: paused ? null : new Date(Date.now() + (await hoopsPickSeconds(leagueId, b.state, b.state.current_pick)) * 1000).toISOString(),
    }).eq("league_id", leagueId);
    return { ok: true };
  }
  // Force autopick: expire the clock, then let the normal sweep pick (queue first).
  await b.conn.from("hoops_leagues").update({ pick_expires_at: new Date(Date.now() - 1000).toISOString(), paused: false }).eq("league_id", leagueId);
  await advanceDraft({ ...b, state: { ...b.state, pick_expires_at: new Date(Date.now() - 1000).toISOString(), paused: false } });
  return { ok: true };
}

/** Site-admin test helper: make every remaining basketball pick now, then open the season. */
export async function simulateRestOfHoopsDraft(leagueId: string) {
  const b = await leagueBundle(leagueId);
  let s: any = b.state;
  if (s.status !== "drafting") throw new Error("No draft is running.");
  const pool = await loadPool(b.conn, b.weights, b.sport);
  const ordered = await draftPool(b, pool);
  const taken = new Set(((await b.conn.from("fantasy_rosters").select("player_id").eq("league_id", leagueId)).data ?? []).map((r: any) => r.player_id));
  const total = s.draft_order.length * s.rounds;
  let made = 0;
  const teamOffense = new Set<string>();
  if (b.sport === "ncaaf") for (const [team, ids] of await rosters(b.conn, leagueId)) if (ids.some((id) => id.startsWith("T"))) teamOffense.add(team);
  const owners = await startupOwnersFor(leagueId, s);
  while (s.current_pick < total) {
    const onClock = pickOwnerFor(s.draft_order, s.current_pick, owners);
    const best = ordered.find((p) => !taken.has(p.id) && !(b.sport === "ncaaf" && p.id.startsWith("T") && teamOffense.has(onClock)))?.id;
    if (best?.startsWith("T") && b.sport === "ncaaf") teamOffense.add(onClock);
    if (!best) break;
    taken.add(best);
    s = await recordPick({ ...b, state: s }, onClock, best, true, s);
    made++;
  }
  await finishDraft(b.conn, leagueId, b.teams, s.weeks, s, b.sport);
  await b.conn.from("hoops_leagues").update({ paused: false }).eq("league_id", leagueId);
  return { picks: made };
}

export async function quickDraftHoops(leagueId: string, userId: string) {
  await startHoopsDraft(leagueId, userId, {});
  return simulateRestOfHoopsDraft(leagueId);
}

/** Roster rankings for basketball: guard, forward and center rooms by projected value above replacement. */
export async function getHoopsTeamRanks(leagueId: string) {
  const { b, poolMap, ros } = await sharedHoopsContext(leagueId);
  if (b.sport === "nba") return hoopsTeamRanks(b, poolMap, ros);
  const { groups, groupOf, depth } = rankGroups(b.sport);
  const pool = [...poolMap.values()];
  const repl: Record<string, number> = {};
  for (const g of groups) {
    const list = pool.filter((p) => groupOf(p.positions) === g).map((p) => p.value).sort((x, y) => y - x);
    repl[g] = list[Math.min(list.length - 1, depth[g]! * b.teams.length)] ?? 0;
  }
  const entries: { team_id: string; position_group: string; rank: number; score: number; surplus: number; players: { name: string; rank: number; value: number; ros: number; role: "starter"; offMarket: boolean }[] }[] = [];
  const placed = new Map<string, Map<string, HoopsPlayer[]>>();
  const unrated = new Map<string, string[]>();
  for (const t of b.teams) {
    const rooms = new Map(groups.map((g) => [g, [] as HoopsPlayer[]]));
    const mine = (ros.get(t.id) ?? []).map((id) => poolMap.get(id)).filter((p): p is HoopsPlayer => Boolean(p)).sort((x, y) => y.value - x.value);
    for (const p of mine) {
      if (p.value <= 0) { (unrated.get(t.id) ?? unrated.set(t.id, []).get(t.id)!).push(p.name); continue; }
      const room = [groupOf(p.positions)].find((g) => (rooms.get(g)?.length ?? 99) < depth[g]!);
      if (room) rooms.get(room)!.push(p);
    }
    placed.set(t.id, rooms);
  }
  for (const g of groups) {
    const rows = b.teams.map((t) => {
      const mine = placed.get(t.id)?.get(g) ?? [];
      const players = mine.map((p) => ({ name: p.name, rank: p.rank, value: Math.round(Math.max(0, p.value - repl[g]!) * 10) / 10, ros: p.value, role: "starter" as const, offMarket: false }));
      return { team_id: t.id, position_group: g as string, surplus: Math.round(players.reduce((s, p) => s + p.value, 0) * 10) / 10, players };
    });
    const vals = rows.map((r) => r.surplus);
    const min = Math.min(...vals), span = Math.max(Math.max(...vals) - min, 1);
    rows.sort((x, y) => y.surplus - x.surplus).forEach((r, i) => entries.push({ ...r, rank: i + 1, score: Math.round(55 + ((r.surplus - min) / span) * 45) }));
  }
  const totals = new Map<string, number>();
  for (const e of entries) totals.set(e.team_id, (totals.get(e.team_id) ?? 0) + e.surplus);
  const tv = [...totals.values()];
  const tmin = Math.min(...tv), tspan = Math.max(Math.max(...tv) - tmin, 1);
  const composite = [...totals.entries()].sort((x, y) => y[1] - x[1]).map(([team_id, total], i) => ({ team_id, avgRank: 0, score: Math.round(55 + ((total - tmin) / tspan) * 45), rank: i + 1, surplus: Math.round(total * 10) / 10 }));
  return { teams: b.teams.map((t) => ({ id: t.id, name: t.name, abbr: t.abbr })), entries, composite, hasCustomBoard: false, groups: [...groups] as string[], unrated: Object.fromEntries(unrated) as Record<string, string[]> };
}

/**
 * Basketball roster rankings, lineup-first like football: each team's best
 * daily lineup from its real slots and true positions (healthy players at
 * average games per week) plus discounted bench depth. Position rooms show
 * who fills G / F / C spots in that lineup, measured above the waiver line.
 */
async function hoopsTeamRanks(b: Bundle, poolMap: Map<string, HoopsPlayer>, ros: Map<string, string[]>) {
  const ELIG = FANTASY_SPORTS.nba.slotEligibility;
  const rostered = new Set([...ros.values()].flat());
  // Waiver line per position: the best unrostered per-game value at each spot.
  const free = [...poolMap.values()].filter((p) => !rostered.has(p.id) && p.availability !== "out");
  const freeSorted = [...free].sort((x, y) => y.proj - x.proj);
  const waiver: Record<string, number> = {};
  for (const pos of ["PG", "SG", "SF", "PF", "C"]) waiver[pos] = freeSorted.find((p) => p.positions.includes(pos))?.proj ?? 0;
  const unrated = new Map<string, string[]>();
  const strengths = b.teams.map((t) => {
    const mine = (ros.get(t.id) ?? []).map((id) => poolMap.get(id)).filter((p): p is HoopsPlayer => Boolean(p));
    for (const p of mine) if (p.proj <= 0) (unrated.get(t.id) ?? unrated.set(t.id, []).get(t.id)!).push(p.name);
    return rosterStrength(t.id, mine.map((p) => ({ id: p.id, name: p.name, positions: p.positions, value: p.proj, perGame: p.proj, availability: p.availability ?? availabilityOf(p.injury), gamesThisWeek: null })), b.slots, ELIG);
  });
  const scores = strengthScores(strengths);
  const groups = ["G", "F", "C"];
  const groupOfSlot = (slot: string) => (slot === "PG" || slot === "SG" || slot === "G" ? "G" : slot === "SF" || slot === "PF" || slot === "F" ? "F" : slot === "C" ? "C" : "UTIL");
  const entries: { team_id: string; position_group: string; rank: number; score: number; surplus: number; players: { name: string; rank: number; value: number; ros: number; role: "starter" | "bench"; offMarket: boolean }[] }[] = [];
  for (const g of groups) {
    const rows = strengths.map((st) => {
      const players = st.lineup
        .filter((l) => l.id && groupOfSlot(l.slot) === g)
        .map((l) => {
          const p = poolMap.get(l.id!)!;
          const line = Math.min(...p.positions.map((x) => waiver[x] ?? 0).filter((x) => x > 0), p.proj);
          return { name: p.name, rank: p.rank, value: Math.round(Math.max(0, l.value - line) * AVG_GAMES_PER_WEEK * 10) / 10, ros: Math.round(p.value * 10) / 10, role: "starter" as const, offMarket: false };
        });
      return { team_id: st.teamId, position_group: g, surplus: Math.round(players.reduce((s, p) => s + p.value, 0) * 10) / 10, players };
    });
    const vals = rows.map((r) => r.surplus);
    const min = Math.min(...vals), span = Math.max(Math.max(...vals) - min, 1);
    rows.sort((x, y) => y.surplus - x.surplus).forEach((r, i) => entries.push({ ...r, rank: i + 1, score: Math.round(55 + ((r.surplus - min) / span) * 45) }));
  }
  // UTIL starters and bench depth as their own room so flex value isn't lost.
  {
    const rows = strengths.map((st) => {
      const util = st.lineup.filter((l) => l.id && groupOfSlot(l.slot) === "UTIL").map((l) => { const p = poolMap.get(l.id!)!; return { name: p.name, rank: p.rank, value: Math.round(l.value * AVG_GAMES_PER_WEEK * 10) / 10, ros: Math.round(p.value * 10) / 10, role: "starter" as const, offMarket: false }; });
      const starters = new Set(st.lineup.map((l) => l.id));
      const bench = (ros.get(st.teamId) ?? []).map((id) => poolMap.get(id)).filter((p): p is HoopsPlayer => Boolean(p) && !starters.has(p!.id) && p!.proj > 0).sort((x, y) => y.proj - x.proj).slice(0, 4)
        .map((p) => ({ name: p.name, rank: p.rank, value: Math.round(p.proj * (p.availability === "out" ? 0 : 1) * AVG_GAMES_PER_WEEK * 0.3 * 10) / 10, ros: Math.round(p.value * 10) / 10, role: "bench" as const, offMarket: false }));
      const players = [...util, ...bench];
      return { team_id: st.teamId, position_group: "UTIL + bench", surplus: Math.round(players.reduce((s, p) => s + p.value, 0) * 10) / 10, players };
    });
    const vals = rows.map((r) => r.surplus);
    const min = Math.min(...vals), span = Math.max(Math.max(...vals) - min, 1);
    rows.sort((x, y) => y.surplus - x.surplus).forEach((r, i) => entries.push({ ...r, rank: i + 1, score: Math.round(55 + ((r.surplus - min) / span) * 45) }));
  }
  const composite = scores.map((sc) => {
    const st = strengths.find((x) => x.teamId === sc.teamId)!;
    return { team_id: sc.teamId, avgRank: 0, score: sc.score, rank: sc.rank, surplus: st.score, starters: st.starters, bench: st.bench, hurt: st.hurt };
  });
  return { teams: b.teams.map((t) => ({ id: t.id, name: t.name, abbr: t.abbr })), entries, composite, hasCustomBoard: false, groups: [...groups, "UTIL + bench"], unrated: Object.fromEntries(unrated) as Record<string, string[]> };
}

/* ------------------------------ Sport helpers ------------------------------ */

/** Position rooms used by roster rankings and the trade tools. */
export function rankGroups(sport: DailySport): { groups: string[]; groupOf: (positions: string[]) => string; depth: Record<string, number> } {
  const HIT = ["C", "1B", "2B", "3B", "SS", "OF", "DH"];
  if (sport === "ncaaf") {
    return {
      groups: ["QB", "RB", "WR", "TE", "TEAM"],
      groupOf: (pos) => (pos.includes("TEAM_OFFENSE") ? "TEAM" : pos.find((x) => ["QB", "RB", "WR", "TE"].includes(x)) ?? "WR"),
      depth: { QB: 1, RB: 2, WR: 3, TE: 1, TEAM: 1 },
    };
  }
  if (sport === "nhl") {
    return {
      groups: ["F", "D", "G"],
      groupOf: (pos) => (pos.includes("G") ? "G" : pos.includes("D") && !pos.some((x) => ["C", "LW", "RW"].includes(x)) ? "D" : "F"),
      depth: { F: 7, D: 4, G: 2 },
    };
  }
  if (sport === "mlb") {
    return {
      groups: ["IF", "OF", "SP", "RP"],
      groupOf: (pos) => {
        const hitter = pos.some((x) => HIT.includes(x));
        if (!hitter && pos.includes("SP")) return "SP";
        if (!hitter && pos.includes("RP")) return "RP";
        return pos.includes("OF") ? "OF" : "IF";
      },
      depth: { IF: 6, OF: 4, SP: 4, RP: 3 },
    };
  }
  return {
    groups: ["G", "F", "C"],
    groupOf: (pos) => {
      const p = pos.map((x) => x.toUpperCase());
      if (p.includes("C")) return "C";
      if (p.some((x) => x === "SF" || x === "PF" || x === "F")) return "F";
      return "G";
    },
    depth: { G: 4, F: 4, C: 2 },
  };
}

/** Saved per-game projections (basketball's model); other sports use the in-pool estimate. */
async function dayProjections(sport: DailySport, conn: Db, days: string[], ids?: string[]) {
  const { dailyProjections } = await import("./nba-projections.server");
  if (sport !== "nba") return new Map() as Awaited<ReturnType<typeof dailyProjections>>;
  return dailyProjections(conn, days, ids);
}

/**
 * One player's value for one day of the week: the saved model row when there
 * is one (basketball), else the sport's day estimate — probable pitchers and
 * confirmed goalies — times the injury factor. Used by the optimizer, the
 * matchup projection, the week grid, streams and Tonight so they all agree.
 */
function dayValue(b: { sport: DailySport; weights: Record<string, number>; opp?: Map<string, number> | null }, p: HoopsPlayer, game: { probables?: string[]; state?: string; opp?: string } | undefined, dp: { stats: StatLine } | undefined): number {
  if (dp) return fantasyPoints(dp.stats, b.weights);
  // Hockey/baseball: nudge by what tonight's opponent allows to his position group.
  const matchup = b.opp && game?.opp ? (b.opp.get(`${game.opp}|${dvpGroup(p.positions, b.sport)}`) ?? 1) : 1;
  return dayAdjusted(b.sport, p, game) * todayFactor(availabilityOf(p.injury)) * matchup;
}


/** Hockey / baseball "this week" rankings: every game in the next 7 days, scored with default points. */
export async function readDailyWeeklyRankings(sport: "nhl" | "mlb" | "ncaaf") {
  const conn = await db();
  const def = FANTASY_SPORTS[sport];
  const start = easternDayKey();
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(start, i));
  const [pool, sched] = await Promise.all([loadPool(conn, def.defaultPoints, sport), gamesOn(conn, days, sport)]);
  const { groupOf } = rankGroups(sport);
  const rows = pool
    .filter((p) => !/^(out|injured|suspen|10-day|15-day|60-day)/i.test(p.injury ?? ""))
    .map((p) => {
      let score = 0;
      let starts = 0;
      const opps: string[] = [];
      for (const d of days) {
        const g = p.team ? sched.get(d)?.get(p.team) : undefined;
        if (!g) continue;
        score += dayAdjusted(sport, p, g);
        opps.push(`${g.home ? "vs" : "@"} ${g.opp}`);
        if (g.probables?.includes(p.id)) starts++;
      }
      score = Math.round(score * 10) / 10;
      const startTag = (sport === "mlb" || sport === "nhl") && starts ? `${starts} start${starts === 1 ? "" : "s"} · ` : "";
      return {
        player_id: p.id, position: groupOf(p.positions), pos_rank: 0, overall_rank: 0, score,
        starts,
        opponent: `${startTag}${opps.length} game${opps.length === 1 ? "" : "s"}${opps.length ? ` · ${opps.slice(0, 4).join(", ")}` : ""}`,
        matchup_grade: null as number | null, espn_pos_rank: null as number | null, our_proj: score, market_proj: null as number | null,
        games: opps.length, full_name: p.name, nfl_team: p.team ?? "", headshot_url: p.headshot, injury_status: p.injury ?? "",
      };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
  // No games in the next 7 days (offseason or a break): rank by season value instead of an empty page.
  const noGames = ![...sched.values()].some((m) => m.size > 0);
  if (noGames) {
    for (const p of pool.filter((x) => x.value > 0 && !/^(out|injured|suspen|10-day|15-day|60-day)/i.test(x.injury ?? "")).slice(0, 600)) {
      rows.push({
        player_id: p.id, position: groupOf(p.positions), pos_rank: 0, overall_rank: 0, score: Math.round(p.value * 10) / 10, starts: 0,
        opponent: "No games this week", matchup_grade: null, espn_pos_rank: null, our_proj: Math.round(p.value * 10) / 10, market_proj: null,
        games: 0, full_name: p.name, nfl_team: p.team ?? "", headshot_url: p.headshot, injury_status: p.injury ?? "",
      });
    }
  }
  const n = new Map<string, number>();
  rows.forEach((r, i) => { r.overall_rank = i + 1; const c = (n.get(r.position) ?? 0) + 1; n.set(r.position, c); r.pos_rank = c; });
  return { season: null, week: null, publishedAt: new Date().toISOString(), startDay: start as string | null, endDay: days[6] as string | null, noGames, players: rows.filter((r) => r.pos_rank <= 60) };
}


/** First league in a sport: pull the player pool and this week's schedule before the draft opens. */
export async function ensurePlayerPool(sport: DailySport) {
  const conn = await db();
  const { count } = await conn.from("fantasy_players").select("id", { count: "exact", head: true }).eq("sport", sport).eq("active", true);
  if (count && count >= 100) return;
  await syncDailyPlayers(sport);
  const today = easternDayKey();
  for (let i = -1; i <= 7; i++) await syncDailyDay(sport, shiftDate(today, i)).catch(() => null);
}



/** Finished head-to-head weeks for the league's current season, for History / Record Book / GOAT Ladder. */
export async function hoopsLoreGames(leagueId: string) {
  const { b, poolMap, ros } = await sharedHoopsContext(leagueId);
  const info = await getHoopsWeekInfo(leagueId);
  if (!b.state.season_start) return { season: info.season, regularWeeks: Number(b.state.weeks) || 0, games: [] as { week: number; home: string; away: string; homePts: number; awayPts: number; playoff: boolean }[] };
  // Finished weeks through the playoffs: getHoopsWeekInfo stops at the last regular
  // week, which left the final regular week and every playoff round out of History.
  const field = Math.min(Number(b.state.playoff_teams) || 0, b.teams.length);
  const rounds = field >= 2 ? Math.ceil(Math.log2(field)) : 0;
  const realWeek = Math.min(info.weeks + rounds + 1, weekOf(b.state.season_start, easternDayKey()));
  const { data } = await b.conn.from("hoops_matchups").select("week,team_a,team_b").eq("league_id", leagueId).lt("week", realWeek);
  const games = [];
  const rows = ((data ?? []) as { week: number; team_a: string; team_b: string | null }[]).filter((g) => g.team_b);
  const scored = await finishedWeeks(b, poolMap, ros, rows.map((g) => ({ week: g.week, teams: [g.team_a, g.team_b!] })));
  for (const g of rows) {
    const x = scored.get(`${g.team_a}:${g.week}`)!, y = scored.get(`${g.team_b}:${g.week}`)!;
    games.push({ week: g.week, home: g.team_a, away: g.team_b!, homePts: Math.round(x.points * 10) / 10, awayPts: Math.round(y.points * 10) / 10, playoff: g.week > (b.state.weeks as number) });
  }
  return { season: info.season, regularWeeks: Number(b.state.weeks) || 0, games };
}

/** Trade-history facts for daily sports: weekly fantasy points per player in this league's scoring. */
export async function hoopsTradeFacts(leagueId: string, ids: string[]) {
  const b = await leagueBundle(leagueId);
  const start = b.state.season_start as string | null;
  const today = easternDayKey();
  const week = Math.min((b.state.weeks as number) + 3, weekOf(start, today));
  const facts = new Map<string, import("./trade-retro").RetroPlayerFacts>();
  const uniq = [...new Set(ids)];
  if (!start || !uniq.length) return { facts, week, finalWeek: (b.state.weeks as number) + 3, season: b.state.season as number, weekAt: (d: string) => weekOf(start, d) };
  const { fantasyPoints } = await import("./fantasy-sports");
  for (let i = 0; i < uniq.length; i += 150) {
    const part = uniq.slice(i, i + 150);
    const [{ data: players }, games] = await Promise.all([
      b.conn.from("fantasy_players").select("id,full_name,positions,team_code,headshot_url,injury_status").eq("sport", b.sport).in("id", part),
      paged<any>((f, t) => b.conn.from("fantasy_player_games").select("player_id,game_date,stats").eq("sport", b.sport).gte("game_date", start).in("player_id", part).range(f, t)),
    ]);
    for (const p of players ?? []) facts.set(p.id, { id: p.id, name: p.full_name, position: (p.positions ?? [])[0] ?? "", nflTeam: p.team_code, headshot: p.headshot_url, injury: p.injury_status || null, bye: null, proj: {}, pts: {} });
    for (const g of games) {
      const f = facts.get(g.player_id);
      if (!f) continue;
      const w = weekOf(start, g.game_date);
      f.pts[w] = Math.round(((f.pts[w] ?? 0) + fantasyPoints(g.stats ?? {}, b.weights)) * 10) / 10;
    }
  }
  // No stored weekly projections in daily sports: expect each week at his season weekly average so far.
  for (const f of facts.values()) {
    const vals = Object.values(f.pts);
    const avg = vals.length ? vals.reduce((a, v) => a + v, 0) / vals.length : 0;
    for (let w = 1; w <= (b.state.weeks as number) + 3; w++) f.proj[w] = Math.round(avg * 10) / 10;
  }
  return { facts, week, finalWeek: b.state.weeks as number, season: b.state.season as number, weekAt: (d: string) => weekOf(start, d) };
}

/* ------------------------------ Planner (basketball) ------------------------------ */

export interface WeekGridCell {
  opp: string;
  home: boolean;
  starts: string;
  state: string;
  /** Lineup slot that day (null = not on the roster's lineup that day). */
  slot: string | null;
  proj: number | null;
  pts: number | null;
  locked: boolean;
}

/** Roster × days of a week: each player's game, lineup spot, projection and points; plus missed starts. */
export async function getHoopsWeekGrid(leagueId: string, userId: string, teamId: string, weekArg?: number) {
  await assertMember(leagueId, userId);
  const b = await leagueBundle(leagueId);
  if (!b.state.season_start) throw new Error("The season hasn't started.");
  const today = easternDayKey();
  const week = weekArg ?? Math.min(b.state.weeks as number, weekOf(b.state.season_start, today));
  const days = weekDays(b.state.season_start, week);
  const pool = await loadPool(b.conn, b.weights, b.sport);
  const poolMap = new Map(pool.map((p) => [p.id, p]));
  const ids = (await activeRosters(b.conn, leagueId)).get(teamId) ?? [];
  const roster = ids.map((id) => poolMap.get(id)).filter((p): p is HoopsPlayer => Boolean(p)).sort((a, x) => x.proj - a.proj);
  const sched = await gamesOn(b.conn, days, b.sport);
  const dproj = await dayProjections(b.sport, b.conn, days.filter((d) => d >= today), roster.map((p) => p.id));
  const { data: lines } = roster.length ? await b.conn.from("fantasy_player_games").select("player_id,game_date,stats").eq("sport", b.sport).in("player_id", roster.map((p) => p.id)).gte("game_date", days[0]).lte("game_date", days[6]) : { data: [] };
  const now = Date.now();
  const players = roster.map((p) => ({ id: p.id, name: p.name, team: p.team, positions: p.positions, headshot: p.headshot, injury: p.injury, proj: p.proj, cells: {} as Record<string, WeekGridCell | null> }));
  const summary: { day: string; starts: number; missed: number; empty: number }[] = [];
  for (const d of days) {
    const playing = new Set([...(sched.get(d)?.keys() ?? [])]);
    const { lineup } = await lineupFor(b.conn, leagueId, teamId, d, b.slots, roster, playing, b.sport);
    const slotOf = new Map(lineup.filter((l) => l.playerId).map((l) => [l.playerId!, l.slot]));
    let starts = 0, missed = 0;
    for (const row of players) {
      const p = poolMap.get(row.id)!;
      const g = p.team ? sched.get(d)?.get(p.team) : undefined;
      if (!g) { row.cells[d] = null; continue; }
      const line = (lines ?? []).find((x: any) => x.player_id === p.id && x.game_date === d);
      const dp = dproj.get(`${d}|${p.id}`);
      const slot = slotOf.get(p.id) ?? null;
      const starting = slot != null && slot !== "BN" && slot !== "IR";
      if (starting) starts += 1;
      // A benched game only counts as missed when he'd actually play (not a non-probable pitcher or backup goalie).
      else if (availabilityOf(p.injury) !== "out" && d >= today && dayValue(b, p, g, dp) > 0) missed += 1;
      row.cells[d] = {
        opp: g.opp, home: g.home, starts: g.starts, state: g.state, slot,
        proj: d >= today && g.state !== "post" ? Math.round(dayValue(b, p, g, dp) * 10) / 10 : null,
        pts: line ? Math.round(fantasyPoints(line.stats, b.weights) * 10) / 10 : null,
        locked: Date.parse(g.starts) <= now || d < today,
      };
    }
    const empty = lineup.filter((l) => l.slot !== "BN" && l.slot !== "IR" && (!l.playerId || !playing.has(poolMap.get(l.playerId)?.team ?? ""))).length;
    summary.push({ day: d, starts, missed, empty });
  }
  const used = b.state.max_adds_week != null ? await addsThisWeek(b.conn, leagueId, teamId, b.state.season_start) : null;
  return { week, days, today, sport: b.sport, players, summary, limits: { maxAdds: (b.state.max_adds_week as number | null) ?? null, addsUsed: used, maxGames: (b.state.max_games_week as number | null) ?? null, maxStarts: b.sport === "mlb" || b.sport === "nhl" ? ((b.state.max_starts_week as number | null) ?? null) : null } };
}

/**
 * Start or bench one player for one day from the week grid. Starting puts him
 * in the most restrictive open slot he fits, else replaces the lowest-projected
 * unlocked starter he can replace; benching moves him to BN and fills the spot
 * with the best eligible bench player who has a game.
 */
export async function setHoopsDayStart(leagueId: string, userId: string, teamId: string, day: string, playerId: string, start: boolean) {
  const conn = await assertOwnsTeam(leagueId, userId, teamId);
  const b = await leagueBundle(leagueId);
  const pool = new Map((await loadPool(conn, b.weights, b.sport)).map((p) => [p.id, p]));
  const roster = ((await activeRosters(conn, leagueId)).get(teamId) ?? []).map((id) => pool.get(id)).filter(Boolean) as HoopsPlayer[];
  if (!roster.some((p) => p.id === playerId)) throw new Error("He isn't on your roster.");
  const sched = (await gamesOn(conn, [day], b.sport)).get(day) ?? new Map();
  const dproj = await dayProjections(b.sport, conn, [day], roster.map((p) => p.id));
  const projOf = (p: HoopsPlayer) => dayValue(b, p, p.team ? sched.get(p.team) : undefined, dproj.get(`${day}|${p.id}`));
  const lockAt = await lockClock(b, day);
  const locked = (id: string | null) => { const at = lockAt(id ? pool.get(id)?.team : null); return at != null && at <= Date.now(); };
  if (locked(playerId)) throw new Error(b.lockMode === "player" ? "His game already started." : "Lineups are locked.");
  const ELIG = FANTASY_SPORTS[b.sport].slotEligibility;
  const lineup = (await lineupFor(conn, leagueId, teamId, day, b.slots, roster, new Set(sched.keys()), b.sport)).lineup.map((l) => ({ ...l }));
  const p = pool.get(playerId)!;
  const cur = lineup.find((l) => l.playerId === playerId);
  const isStarter = (l: { slot: string }) => l.slot !== "BN" && l.slot !== "IR";
  if (start) {
    if (cur && isStarter(cur)) return { ok: true };
    const open = lineup.filter((l) => isStarter(l) && !l.playerId && canFill(b.sport, l.slot, p.positions)).sort((a, x) => (ELIG[a.slot]?.length ?? 9) - (ELIG[x.slot]?.length ?? 9))[0];
    let target = open;
    if (!target) {
      // Replace the weakest unlocked starter he can replace (no game today counts as weakest).
      target = lineup.filter((l) => isStarter(l) && l.playerId && !locked(l.playerId) && canFill(b.sport, l.slot, p.positions))
        .map((l) => ({ l, v: sched.has(pool.get(l.playerId!)?.team ?? "") ? projOf(pool.get(l.playerId!)!) : -1 }))
        .sort((a, x) => a.v - x.v)[0]?.l;
    }
    if (!target) throw new Error(`No ${p.positions.join("/")} spot he can take today.`);
    const bumped = target.playerId;
    if (cur) cur.playerId = bumped; else if (bumped) lineup.push({ slot: "BN", index: 100 + lineup.length, playerId: bumped });
    target.playerId = playerId;
  } else {
    if (!cur || !isStarter(cur)) return { ok: true };
    const bench = lineup.filter((l) => l.slot === "BN" && l.playerId && !locked(l.playerId))
      .map((l) => ({ l, q: pool.get(l.playerId!)! }))
      .filter(({ q }) => q.team && sched.has(q.team) && availabilityOf(q.injury) !== "out" && canFill(b.sport, cur.slot, q.positions))
      .sort((a, x) => projOf(x.q) - projOf(a.q))[0];
    if (bench) { bench.l.playerId = playerId; cur.playerId = bench.q.id; }
    else { cur.playerId = null; lineup.push({ slot: "BN", index: 100 + lineup.length, playerId }); }
  }
  return saveHoopsLineup(leagueId, userId, teamId, day, lineup);
}

/**
 * Streaming planner: free agents ranked by the lineup points they'd add over
 * the rest of this week if they replaced your weakest healthy player (games
 * on days you have an open spot or a weaker starter at their position).
 */
export async function getHoopsStreams(leagueId: string, userId: string, teamId: string) {
  await assertMember(leagueId, userId);
  const b = await leagueBundle(leagueId);
  if (!b.state.season_start) return { streams: [], drop: null, days: [], limits: null };
  const { streamGain } = await import("./hoops-model");
  const today = easternDayKey();
  const week = Math.min(b.state.weeks as number, weekOf(b.state.season_start, today));
  // Today's games count only while they haven't tipped.
  const days = weekDays(b.state.season_start, week).filter((d) => d >= today);
  const pool = await loadPool(b.conn, b.weights, b.sport);
  const ros = await rosters(b.conn, leagueId);
  const taken = new Set([...ros.values()].flat());
  const mine = (ros.get(teamId) ?? []).map((id) => pool.find((p) => p.id === id)).filter((p): p is HoopsPlayer => Boolean(p));
  const sched = await gamesOn(b.conn, days, b.sport);
  const now = Date.now();
  const free = pool.filter((p) => !taken.has(p.id) && p.team && availabilityOf(p.injury) !== "out" && p.proj > 0).slice(0, 150);
  const dproj = await dayProjections(b.sport, b.conn, days, [...mine, ...free].map((p) => p.id));
  const val = (p: HoopsPlayer, d: string) => {
    const g = p.team ? sched.get(d)?.get(p.team) : undefined;
    if (!g || Date.parse(g.starts) <= now) return null;
    return dayValue(b, p, g, dproj.get(`${d}|${p.id}`));
  };
  const streamDays = days.map((d) => ({ day: d, playing: mine.map((p) => ({ p, v: val(p, d) })).filter((x) => x.v != null).map((x) => ({ id: x.p.id, positions: x.p.positions, value: x.v! })) }));
  // Drop candidate: lowest season value among healthy players not stashed on IR.
  const drop = [...mine].filter((p) => availabilityOf(p.injury) !== "out").sort((a, x) => a.value - x.value)[0] ?? null;
  const streams = free.map((p) => {
    const byDay: Record<string, number> = {};
    for (const d of days) { const v = val(p, d); if (v != null) byDay[d] = v; }
    const r = streamGain(streamDays, { id: p.id, positions: p.positions, byDay }, drop?.id ?? null, b.slots, FANTASY_SPORTS[b.sport].slotEligibility);
    return { id: p.id, name: p.name, team: p.team, positions: p.positions, headshot: p.headshot, injury: p.injury, proj: p.proj, owned: p.market?.owned ?? null, games: Object.keys(byDay).length, gain: r.gain, days: r.days };
  }).filter((x) => x.gain > 0).sort((a, x) => x.gain - a.gain).slice(0, 15);
  const used = b.state.max_adds_week != null ? await addsThisWeek(b.conn, leagueId, teamId, b.state.season_start) : null;
  return { streams, drop: drop ? { id: drop.id, name: drop.name, proj: drop.proj } : null, days, limits: { maxAdds: (b.state.max_adds_week as number | null) ?? null, addsUsed: used } };
}

/** Tonight: my starters' games today — live line, points, minutes, game score and blowout risk. */
export async function getHoopsTonight(leagueId: string, userId: string) {
  await assertMember(leagueId, userId);
  const b = await leagueBundle(leagueId);
  const mineIds = await (await import("./team-access.server")).managedTeamIds(userId, leagueId);
  const teamId = b.teams.find((t) => mineIds.includes(t.id))?.id;
  // Before opening week the card becomes a countdown (season_start is the first fantasy Monday).
  const seasonStart = (b.state.season_start as string | null) ?? null;
  if (!teamId) return { day: easternDayKey(), sport: b.sport, seasonStart, players: [], bench: [] };
  const { blowoutRisk } = await import("./hoops-model");
  const day = easternDayKey();
  const pool = await loadPool(b.conn, b.weights, b.sport);
  const poolMap = new Map(pool.map((p) => [p.id, p]));
  const roster = ((await activeRosters(b.conn, leagueId)).get(teamId) ?? []).map((id) => poolMap.get(id)).filter(Boolean) as HoopsPlayer[];
  const sched = (await gamesOn(b.conn, [day], b.sport)).get(day) ?? new Map();
  const { lineup } = await lineupFor(b.conn, leagueId, teamId, day, b.slots, roster, new Set(sched.keys()), b.sport);
  const dproj = await dayProjections(b.sport, b.conn, [day], roster.map((p) => p.id));
  const { data: lines } = roster.length ? await b.conn.from("fantasy_player_games").select("player_id,stats,final").eq("sport", b.sport).eq("game_date", day).in("player_id", roster.map((p) => p.id)) : { data: [] };
  const { data: times } = await b.conn.from("hoops_game_times").select("game_id, home_code, away_code").eq("sport", b.sport).eq("game_date", day);
  const idByTeam = new Map<string, string>();
  for (const t of (times ?? []) as any[]) { idByTeam.set(t.home_code, t.game_id); idByTeam.set(t.away_code, t.game_id); }
  const { data: scores } = await b.conn.from("sport_games").select("external_id, home_code, away_code, home_score, away_score, period, clock, status").eq("sport", b.sport).in("external_id", [...new Set(idByTeam.values())].length ? [...new Set(idByTeam.values())] : ["-"]);
  const scoreBy = new Map(((scores ?? []) as any[]).map((r) => [String(r.external_id), r]));
  const row = (l: { slot: string; playerId: string | null }) => {
    const p = l.playerId ? poolMap.get(l.playerId) : undefined;
    if (!p) return null;
    const g = p.team ? sched.get(p.team) : undefined;
    const line = (lines ?? []).find((x: any) => x.player_id === p.id);
    const dp = dproj.get(`${day}|${p.id}`);
    const sc = p.team ? scoreBy.get(idByTeam.get(p.team) ?? "") : undefined;
    const margin = sc ? (sc.home_code === p.team ? sc.home_score - sc.away_score : sc.away_score - sc.home_score) : 0;
    return {
      slot: l.slot,
      id: p.id, name: p.name, team: p.team, positions: p.positions, headshot: p.headshot, injury: p.injury,
      game: g ? { opp: g.opp, home: g.home, starts: g.starts, state: g.state } : null,
      score: sc ? { mine: p.team === sc.home_code ? sc.home_score : sc.away_score, theirs: p.team === sc.home_code ? sc.away_score : sc.home_score, period: Number(sc.period ?? 0), clock: String(sc.clock ?? "") } : null,
      // Blowout benching is a basketball habit; other sports play their regulars to the end.
      blowout: sc && g?.state === "in" && b.sport === "nba" ? blowoutRisk(Number(sc.period ?? 0), margin) : null,
      line: line?.stats ?? null,
      pts: line ? Math.round(fantasyPoints(line.stats, b.weights) * 10) / 10 : null,
      proj: g ? Math.round(dayValue(b, p, g, dp) * 10) / 10 : null,
    };
  };
  if (b.bestBall) {
    // Best ball: everyone with a game today can score; the best of them start automatically.
    const all = lineup.filter((l) => l.slot !== "IR" && l.playerId).map((l) => row({ slot: poolMap.get(l.playerId!)?.positions[0] ?? "", playerId: l.playerId })).filter(Boolean);
    return { day, sport: b.sport, seasonStart, teamId, players: all, bench: [] as typeof all };
  }
  const starters = lineup.filter((l) => l.slot !== "BN" && l.slot !== "IR").map(row).filter(Boolean);
  const bench = lineup.filter((l) => l.slot === "BN").map(row).filter((r) => r && r.game);
  return { day, sport: b.sport, seasonStart, teamId, players: starters, bench };
}

/**
 * Commissioner: weekly adds and games-played caps, plus baseball pitcher starts /
 * hockey goalie starts (null = no limit; undefined = leave as is).
 */
export async function saveHoopsLimits(leagueId: string, userId: string, maxAdds: number | null, maxGames: number | null, maxStarts?: number | null) {
  const role = await assertMember(leagueId, userId);
  if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
  const conn = await db();
  const { error } = await conn.from("hoops_leagues").update({ max_adds_week: maxAdds, max_games_week: maxGames }).eq("league_id", leagueId);
  if (error) throw new Error(error.message);
  if (maxStarts !== undefined) {
    const { error: e2 } = await conn.from("hoops_leagues").update({ max_starts_week: maxStarts }).eq("league_id", leagueId);
    if (e2) throw new Error(/max_starts_week/.test(e2.message) ? "Adds and games saved. The starts limit needs the latest database update — publish the app, then try again." : e2.message);
  }
  return { ok: true };
}


/* ------------------------------ Projection accuracy log ------------------------------ */

const accuracyRan: Partial<Record<DailySport, number>> = {};

/**
 * Every 20 minutes per sport: save default-scoring projections for players
 * whose game today hasn't started (first save wins, so a projection is never
 * rewritten after the fact), and grade logged days against final box scores.
 * The baseline is the plain season average — what the app used before models.
 * Table daily_projection_log (migration 0198); a missing table just skips.
 */
export async function logDailyProjections(sport: DailySport) {
  if (Date.now() - (accuracyRan[sport] ?? 0) < 20 * 60_000) return { skipped: "recent" };
  accuracyRan[sport] = Date.now();
  const conn = await db();
  const def = FANTASY_SPORTS[sport];
  const weights = def.defaultPoints as Record<string, number>;
  const today = easternDayKey();
  const now = Date.now();
  const [pool, sched, rawAvg] = await Promise.all([
    loadPool(conn, weights, sport),
    gamesOn(conn, [today], sport),
    paged<any>((f, t) => conn.from("fantasy_players").select("id,season_avg").eq("sport", sport).eq("active", true).range(f, t)),
  ]);
  const day = sched.get(today) ?? new Map<string, DayGame>();
  const opp = sport === "nhl" || sport === "mlb" ? await opponentMap(conn, sport) : null;
  const upcoming = pool.filter((p) => { const g = p.team ? day.get(p.team) : undefined; return g && Date.parse(g.starts) > now; });
  const dproj = await dayProjections(sport, conn, [today], upcoming.map((p) => p.id));
  const seasonAvg = new Map(rawAvg.map((r: any) => [String(r.id), (r.season_avg ?? {}) as StatLine]));
  const rows = upcoming.flatMap((p) => {
    const proj = dayValue({ sport, weights, opp }, p, day.get(p.team!), dproj.get(`${today}|${p.id}`));
    // Players we'd never start (non-probable pitchers, backup goalies) aren't graded.
    if (!(proj > 0.05)) return [];
    const avg = seasonAvg.get(p.id);
    const base = avg && Object.keys(avg).length ? Math.round(fantasyPoints(avg, weights) * 100) / 100 : null;
    return [{ sport, game_date: today, player_id: p.id, pos_group: dvpGroup(p.positions, sport), proj: Math.round(proj * 100) / 100, base }];
  });
  let saved = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await conn.from("daily_projection_log").upsert(rows.slice(i, i + 500), { onConflict: "sport,game_date,player_id", ignoreDuplicates: true });
    if (error) return { error: error.message };
    saved += Math.min(500, rows.length - i);
  }
  // Grade: logged days before today (and today's finished games) against final box scores.
  const { data: open } = await pagedQuery(conn.from("daily_projection_log").select("game_date,player_id,pos_group,proj,base").eq("sport", sport).is("played", null).lte("game_date", today), 5000);
  const pending = (open ?? []) as { game_date: string; player_id: string; pos_group: string; proj: number; base: number | null }[];
  const byDay = new Map<string, typeof pending>();
  for (const r of pending) (byDay.get(r.game_date) ?? byDay.set(r.game_date, []).get(r.game_date)!).push(r);
  const updates: Record<string, unknown>[] = [];
  for (const [d, list] of byDay) {
    const ids = list.map((r) => r.player_id);
    const lines = new Map<string, { stats: StatLine; final: boolean }>();
    for (let i = 0; i < ids.length; i += 300) {
      const { data } = await conn.from("fantasy_player_games").select("player_id,stats,final").eq("sport", sport).eq("game_date", d).in("player_id", ids.slice(i, i + 300));
      for (const g of (data ?? []) as { player_id: string; stats: StatLine; final: boolean }[]) lines.set(g.player_id, { stats: g.stats ?? {}, final: g.final });
    }
    // A day is settled two days later: anyone still without a line didn't play.
    const settled = shiftDate(d, 2) <= today;
    for (const r of list) {
      const l = lines.get(r.player_id);
      const graded_at = new Date().toISOString();
      if (l && l.final) updates.push({ ...r, sport, actual: Math.round(fantasyPoints(l.stats, weights) * 100) / 100, played: true, graded_at });
      else if (!l && settled) updates.push({ ...r, sport, actual: 0, played: false, graded_at });
    }
  }
  for (let i = 0; i < updates.length; i += 500) await conn.from("daily_projection_log").upsert(updates.slice(i, i + 500), { onConflict: "sport,game_date,player_id" });
  const graded = updates.filter((u) => u["played"] === true).length;
  return { saved, graded };
}

/** Accuracy over the last `days` days for one sport (daily-accuracy.summarizeAccuracy). */
export async function readDailyAccuracy(sport: DailySport, days = 30) {
  const conn = await db();
  const since = shiftDate(easternDayKey(), -days);
  const rows = await paged<any>((f, t) => conn.from("daily_projection_log").select("game_date,pos_group,proj,base,actual,played").eq("sport", sport).gte("game_date", since).not("played", "is", null).range(f, t)).catch(() => []);
  const { summarizeAccuracy } = await import("./daily-accuracy");
  return summarizeAccuracy(sport, rows.map((r: any) => ({ game_date: r.game_date, pos_group: r.pos_group ?? "", proj: Number(r.proj), base: r.base == null ? null : Number(r.base), actual: r.actual == null ? null : Number(r.actual), played: r.played })));
}
