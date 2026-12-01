import { pagedQuery } from "@/lib/paged-read";
import { isHoops, isBaseball } from "@/lib/sports-config";
/**
 * BB Score harvesting.
 *
 * Pulls the public box score for a game, normalises every player's line into
 * our own stat keys, runs it through the private grading module and stores the
 * result. Screens only ever read the stored grades.
 */

import { BB_VERSION, computeBBScore, hasBBScore, setBBCurves, type BBCurves, type BBSport, type BBStats } from "./bb-score";
import { sportConfig, type SportKey } from "./sports-config";
import { getSportGameRow } from "./sports-scores.server";

const BASE = "https://site.api.espn.com/apis/site/v2/sports";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/* ------------------------------------------------------ v2 calibration data */

export const CURVES_KEY = "bb_curves_v2";
export const OPPONENT_KEY = "bb_opponent_v2";
/** Opponent defense factors: sport → team code → position group → factor (0.94–1.06). */
export type OpponentFactors = Record<string, Record<string, Record<string, number>>>;

let CAL: { curves: BBCurves; opponent: OpponentFactors; v2: boolean; at: number } | null = null;

/** Calibrated curves + opponent factors (site_settings), and whether 0189's columns exist. Cached 10 min. */
export async function loadCalibration(force = false) {
  if (!force && CAL && Date.now() - CAL.at < 600_000) return CAL;
  const db = await admin();
  const [{ data }, probe] = await Promise.all([
    db.from("site_settings").select("key, value").in("key", [CURVES_KEY, OPPONENT_KEY]),
    db.from("player_game_scores").select("bb_version").limit(1),
  ]);
  const rows = new Map(((data ?? []) as Array<{ key: string; value: unknown }>).map((r) => [r.key, r.value]));
  CAL = { curves: (rows.get(CURVES_KEY) ?? {}) as BBCurves, opponent: (rows.get(OPPONENT_KEY) ?? {}) as OpponentFactors, v2: !probe.error, at: Date.now() };
  setBBCurves(CAL.curves);
  return CAL;
}

/**
 * Clutch share per athlete from play-by-play: points scored while the game was
 * close and late (hoops: final period/OT, last 5:00, within 5; football: 4th/OT,
 * within 8). Missing or odd feeds simply give no clutch bonus.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function leverageFrom(sport: BBSport, summary: unknown): Map<string, number> {
  const out = new Map<string, number>();
  try {
    const s = summary as { plays?: unknown[]; drives?: { previous?: Array<{ plays?: unknown[] }> } };
    const plays: any[] = (s.plays ?? (s.drives?.previous ?? []).flatMap((d) => d.plays ?? [])) as any[];
    if (!plays.length) return out;
    const hoops = isHoops(sport);
    const football = sport === "nfl" || sport === "ncaaf";
    if (!hoops && !football) return out;
    const finalPeriod = sport === "ncaam" ? 2 : 4;
    const total = new Map<string, number>(), clutch = new Map<string, number>();
    let prevHome = 0, prevAway = 0;
    for (const p of plays) {
      const home = Number(p.homeScore ?? prevHome), away = Number(p.awayScore ?? prevAway);
      const pts = Math.max(0, home - prevHome) + Math.max(0, away - prevAway);
      const marginBefore = Math.abs(prevHome - prevAway);
      prevHome = home; prevAway = away;
      if (!p.scoringPlay || !pts) continue;
      const parts: any[] = Array.isArray(p.participants) ? p.participants : [];
      const typed = parts.filter((x) => /scorer|rusher|receiver|returner|kicker/i.test(String(x.type ?? "")));
      const who = (typed.length ? typed : parts.slice(0, 1)).map((x) => String(x.athlete?.id ?? "")).filter(Boolean);
      if (!who.length) continue;
      const period = Number(p.period?.number ?? 0);
      const clock = String(p.clock?.displayValue ?? "");
      const [mm, ss] = clock.split(":").map(Number);
      const secs = Number.isFinite(mm) ? (mm ?? 0) * 60 + (Number.isFinite(ss) ? ss ?? 0 : 0) : 9999;
      const late = hoops ? period > finalPeriod || (period === finalPeriod && secs <= 300) : period >= 4;
      const close = marginBefore <= (hoops ? 5 : 8);
      for (const id of who) {
        total.set(id, (total.get(id) ?? 0) + pts);
        if (late && close) clutch.set(id, (clutch.get(id) ?? 0) + pts);
      }
    }
    for (const [id, t] of total) if (t >= 6) out.set(id, Math.min(1, (clutch.get(id) ?? 0) / t));
  } catch {
    // no clutch data
  }
  return out;
}

interface SummaryAthlete {
  athlete?: { id?: string; displayName?: string; shortName?: string; position?: { abbreviation?: string } };
  starter?: boolean;
  stats?: string[];
}
interface SummaryBlock {
  name?: string;
  text?: string;
  keys?: string[];
  labels?: string[];
  athletes?: SummaryAthlete[];
}
interface SummaryTeam {
  team?: { abbreviation?: string };
  statistics?: SummaryBlock[];
}
interface SoccerRosterEntry {
  athlete?: { id?: string; displayName?: string; shortName?: string };
  position?: { abbreviation?: string };
  starter?: boolean;
  stats?: Array<{ name?: string; value?: number }>;
}
interface Summary {
  boxscore?: { players?: SummaryTeam[] };
  rosters?: Array<{ team?: { abbreviation?: string }; roster?: SoccerRosterEntry[] }>;
}

/** Soccer box scores list name/value stats per player instead of stat blocks. */
export function soccerStats(entry: SoccerRosterEntry): BBStats {
  const v = (name: string) => Number(entry.stats?.find((s) => s.name === name)?.value ?? 0) || 0;
  const played = v("appearances") > 0 || entry.starter ? 1 : 0;
  if (!played) return {};
  const keeper = (entry.position?.abbreviation ?? "").toUpperCase() === "G";
  const conceded = v("goalsConceded");
  return {
    played,
    goals: v("totalGoals"),
    assists: v("goalAssists"),
    shots_on_target: v("shotsOnTarget"),
    shots: v("totalShots"),
    fouls_won: v("foulsSuffered"),
    fouls: v("foulsCommitted"),
    yellow: v("yellowCards"),
    red: v("redCards"),
    own_goals: v("ownGoals"),
    ...(keeper ? { saves: v("saves"), goals_conceded: conceded, clean_sheet: conceded === 0 && entry.starter ? 1 : 0 } : {}),
  };
}

async function getSummary(sport: SportKey, externalId: string): Promise<Summary | null> {
  const { espnJsonAny } = await import("./espn-http.server");
  const path = `${sport === "soccer" ? "soccer/all" : sportConfig(sport).path}/summary?event=${encodeURIComponent(externalId)}`;
  return espnJsonAny<Summary>([
    `https://site.web.api.espn.com/apis/site/v2/sports/${path}`,
    `${BASE}/${path}`,
  ]);
}

function toNumber(raw: string | undefined): number {
  const n = Number(String(raw ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** "12-20" or "12/20" → [12, 20]. Innings "6.2" → 6.667. */
function pair(raw: string | undefined): [number, number] {
  const parts = String(raw ?? "").split(/[-/]/);
  return [toNumber(parts[0]), toNumber(parts[1])];
}

function innings(raw: string | undefined): number {
  const [full, outs] = String(raw ?? "0").split(".");
  return toNumber(full) + toNumber(outs) / 3;
}

/* ------------------------------------------------------- per-sport mapping */

function footballStats(block: SummaryBlock, stats: string[]): BBStats {
  const out: BBStats = {};
  const keys = block.keys ?? [];
  const group = (block.name ?? block.text ?? "").toLowerCase();
  const at = (key: string) => stats[keys.indexOf(key)];
  const has = (key: string) => keys.includes(key);

  if (group.includes("passing") || has("passingYards")) {
    const [cmp, att] = pair(at("completions/passingAttempts"));
    out["pass_cmp"] = cmp;
    out["pass_att"] = att;
    out["pass_yd"] = toNumber(at("passingYards"));
    out["pass_td"] = toNumber(at("passingTouchdowns"));
    out["pass_int"] = toNumber(at("interceptions"));
    out["pass_sacked"] = pair(at("sacks-sackYardsLost"))[0];
  }
  if (group.includes("rushing") || has("rushingYards")) {
    out["rush_att"] = toNumber(at("rushingAttempts"));
    out["rush_yd"] = toNumber(at("rushingYards"));
    out["rush_td"] = toNumber(at("rushingTouchdowns"));
  }
  if (group.includes("receiving") || has("receivingYards")) {
    out["rec"] = toNumber(at("receptions"));
    out["rec_yd"] = toNumber(at("receivingYards"));
    out["rec_td"] = toNumber(at("receivingTouchdowns"));
    if (has("receivingTargets")) out["rec_tgt"] = toNumber(at("receivingTargets"));
  }
  if (group.includes("fumbles")) {
    out["fum_lost"] = toNumber(at("fumblesLost"));
    out["fum_rec"] = toNumber(at("fumblesRecovered"));
  }
  if (group.includes("defensive")) {
    out["tackles"] = toNumber(at("totalTackles"));
    out["sacks"] = toNumber(at("sacks"));
    out["tfl"] = toNumber(at("tacklesForLoss"));
    out["pass_def"] = toNumber(at("passesDefended"));
    out["def_td"] = toNumber(at("defensiveTouchdowns"));
    if (has("QBHits")) out["qb_hits"] = toNumber(at("QBHits"));
  }
  if (group.includes("interceptions")) {
    out["def_int"] = toNumber(at("interceptions"));
    out["def_td"] = (out["def_td"] ?? 0) + toNumber(at("interceptionTouchdowns"));
  }
  if (group.includes("kicking")) {
    const [fgm, fga] = pair(at("fieldGoalsMade/fieldGoalAttempts"));
    out["fgm"] = fgm;
    out["fg_miss"] = Math.max(0, fga - fgm);
    out["xpm"] = pair(at("extraPointsMade/extraPointAttempts"))[0];
  }
  if (group.includes("returns")) {
    out["kick_ret_td"] = toNumber(at("kickReturnTouchdowns")) + toNumber(at("puntReturnTouchdowns"));
  }
  return out;
}

function basketballStats(block: SummaryBlock, stats: string[]): BBStats {
  const keys = block.keys ?? [];
  const at = (key: string) => stats[keys.indexOf(key)];
  const [fgm, fga] = pair(at("fieldGoalsMade-fieldGoalsAttempted"));
  const [ftm, fta] = pair(at("freeThrowsMade-freeThrowsAttempted"));
  const [fg3m] = pair(at("threePointFieldGoalsMade-threePointFieldGoalsAttempted"));
  return {
    pts: toNumber(at("points")),
    reb: toNumber(at("rebounds")),
    ast: toNumber(at("assists")),
    stl: toNumber(at("steals")),
    blk: toNumber(at("blocks")),
    tov: toNumber(at("turnovers")),
    pf: toNumber(at("fouls")),
    plus_minus: toNumber(at("plusMinus")),
    fgm,
    fga,
    ftm,
    fta,
    fg3m,
    minutes: toNumber(at("minutes")),
  };
}

function baseballStats(block: SummaryBlock, stats: string[]): BBStats {
  const keys = block.keys ?? [];
  const at = (key: string) => stats[keys.indexOf(key)];
  if (keys.includes("earnedRuns")) {
    return {
      ip: innings(at("fullInnings.partInnings")),
      k: toNumber(at("strikeouts")),
      er: toNumber(at("earnedRuns")),
      bb_allowed: toNumber(at("walks")),
      h_allowed: toNumber(at("hits")),
    };
  }
  const hits = toNumber(at("hits"));
  const hr = toNumber(at("homeRuns"));
  return {
    ab: toNumber(at("atBats")),
    h: hits,
    hr,
    extra_bases: hr * 3,
    rbi: toNumber(at("RBIs")),
    r: toNumber(at("runs")),
    bb: toNumber(at("walks")),
    so: toNumber(at("strikeouts")),
  };
}

function hockeyStats(block: SummaryBlock, stats: string[]): BBStats {
  const keys = block.keys ?? [];
  const at = (key: string) => stats[keys.indexOf(key)];
  if (keys.includes("saves") || keys.includes("shotsAgainst")) {
    const saves = toNumber(at("saves"));
    const against = toNumber(at("goalsAgainst"));
    const shots = toNumber(at("shotsAgainst")) || saves + against;
    return {
      saves,
      goals_against: against,
      shots_against: shots,
      shutout: shots >= 15 && against === 0 ? 1 : 0,
    };
  }
  return {
    g: toNumber(at("goals")),
    a: toNumber(at("assists")),
    sog: toNumber(at("shotsTotal")),
    plus_minus: toNumber(at("plusMinus")),
    blk: toNumber(at("blockedShots")),
    hits: toNumber(at("hits")),
    pim: toNumber(at("penaltyMinutes")),
  };
}

/** Exported for verification/debug tooling. */
export function mapBlock(sport: BBSport, block: SummaryBlock, stats: string[]): BBStats {
  if (isHoops(sport)) return basketballStats(block, stats);
  if (isBaseball(sport)) return baseballStats(block, stats);
  if (sport === "nhl") return hockeyStats(block, stats);
  return footballStats(block, stats);
}

/**
 * Football box scores do not carry a position, so infer a position group from
 * what the player actually did. Keeps filters usable for NFL and college.
 */
export function footballPosition(stats: BBStats): string {
  const n = (key: string) => stats[key] ?? 0;
  if (n("pass_att") >= 4) return "QB";
  if (n("fgm") || n("xpm") || n("fg_miss")) return "K";
  if (n("tackles") || n("sacks") || n("def_int") || n("pass_def") || n("tfl")) return "DEF";
  if (n("rush_att") >= Math.max(1, n("rec"))) return "RB";
  if (n("rec") || n("rec_yd")) return "WR";
  if (n("kick_ret_td")) return "ST";
  return "";
}

function merge(into: BBStats, from: BBStats) {
  for (const [key, value] of Object.entries(from)) {
    if (!value) continue;
    into[key] = (into[key] ?? 0) + value;
  }
}

function headlineFor(sport: BBSport, stats: BBStats): string {
  const bits: string[] = [];
  const push = (n: number, label: string) => {
    if (n) bits.push(`${Math.round(n * 10) / 10} ${label}`);
  };
  if (isHoops(sport)) {
    push(stats["pts"] ?? 0, "pts");
    push(stats["reb"] ?? 0, "reb");
    push(stats["ast"] ?? 0, "ast");
  } else if (isBaseball(sport)) {
    if (stats["ip"]) {
      push(stats["ip"], "IP");
      push(stats["k"] ?? 0, "K");
      push(stats["er"] ?? 0, "ER");
    } else {
      bits.push(`${stats["h"] ?? 0}-${stats["ab"] ?? 0}`);
      push(stats["hr"] ?? 0, "HR");
      push(stats["rbi"] ?? 0, "RBI");
    }
  } else if (sport === "soccer") {
    if (stats["saves"] !== undefined) {
      push(stats["saves"] ?? 0, "saves");
      if (stats["clean_sheet"]) bits.push("clean sheet");
    }
    push(stats["goals"] ?? 0, "G");
    push(stats["assists"] ?? 0, "A");
    push(stats["shots_on_target"] ?? 0, "SOT");
  } else if (sport === "nhl") {
    if (stats["saves"]) {
      push(stats["saves"], "saves");
      push(stats["goals_against"] ?? 0, "GA");
    } else {
      push(stats["g"] ?? 0, "G");
      push(stats["a"] ?? 0, "A");
      push(stats["sog"] ?? 0, "SOG");
    }
  } else {
    if (stats["pass_yd"]) bits.push(`${stats["pass_yd"]} pass yd`);
    if (stats["pass_td"]) bits.push(`${stats["pass_td"]} pass TD`);
    if (stats["rush_yd"]) bits.push(`${stats["rush_yd"]} rush yd`);
    if (stats["rec"]) bits.push(`${stats["rec"]} rec, ${stats["rec_yd"] ?? 0} yd`);
    const tds = (stats["rush_td"] ?? 0) + (stats["rec_td"] ?? 0);
    if (tds) bits.push(`${tds} TD`);
    if (stats["tackles"]) bits.push(`${stats["tackles"]} tkl`);
    if (stats["sacks"]) bits.push(`${stats["sacks"]} sack`);
  }
  return bits.slice(0, 3).join(" · ");
}

/* --------------------------------------------------------------- harvesting */

export interface GradeRow {
  athleteId: string;
  name: string;
  team: string;
  position: string;
  score: number;
  headline: string;
  isFinal: boolean;
}

/** Read one game's box score, grade every player and store the results. */
export async function harvestGame(sport: SportKey, externalId: string, competition = ""): Promise<{ graded: number }> {
  if (!hasBBScore(sport)) return { graded: 0 };
  const game = await getSportGameRow(sport, externalId, competition);
  if (!game || game.status === "pre") return { graded: 0 };

  const summary = await getSummary(sport, externalId);
  const teams: SummaryTeam[] =
    sport === "soccer"
      ? (summary?.rosters ?? []).map((r) => ({ team: r.team ?? {}, statistics: [{ name: "soccer", athletes: (r.roster ?? []) as SummaryAthlete[] }] }))
      : (summary?.boxscore?.players ?? []);
  if (!teams.length) return { graded: 0 };
  const cal = await loadCalibration().catch(() => null);
  const leverage = game.status === "post" ? leverageFrom(sport as BBSport, summary) : new Map<string, number>();

  const rows: Array<{
    sport: string;
    external_game_id: string;
    game_date: string;
    athlete_id: string;
    athlete_name: string;
    team_code: string;
    position: string;
    role: string;
    impact: number;
    bb_score: number;
    stat_line: BBStats;
    components: Record<string, number>;
    headline: string;
    is_final: boolean;
    updated_at: string;
    bb_version?: number;
    pos_group?: string;
  }> = [];
  for (const team of teams) {
    const code = team.team?.abbreviation ?? "";
    const isHome: boolean = code === game.home.code;
    const teamScore = isHome ? game.home.score : game.away.score;
    const oppScore = isHome ? game.away.score : game.home.score;
    const final = game.status === "post";
    const oppCode = isHome ? game.away.code : game.home.code;
    const ctx = {
      won: final ? teamScore > oppScore : null,
      margin: teamScore - oppScore,
      periods: final ? Number(game.period ?? 0) || undefined : undefined,
    };

    const byAthlete = new Map<string, { athlete: SummaryAthlete; stats: BBStats }>();
    for (const block of team.statistics ?? []) {
      for (const a of block.athletes ?? []) {
        const id = a.athlete?.id;
        if (!id) continue;
        const mapped = sport === "soccer" ? soccerStats(a as SoccerRosterEntry) : mapBlock(sport, block, a.stats ?? []);
        let entry = byAthlete.get(id);
        if (!entry) {
          entry = { athlete: a, stats: {} };
          byAthlete.set(id, entry);
        }
        merge(entry.stats, mapped);
      }
    }

    for (const [id, entry] of byAthlete) {
      const position = entry.athlete.athlete?.position?.abbreviation || (entry.athlete as SoccerRosterEntry).position?.abbreviation || "";
      const pre = computeBBScore(sport as BBSport, entry.stats, { ...ctx, position });
      const opponent = cal?.opponent?.[sport]?.[oppCode]?.[pre.group];
      const result = computeBBScore(sport as BBSport, entry.stats, { ...ctx, position, leverage: leverage.get(id), opponent });
      if (result.impact <= 0 && result.score <= 0) continue;
      rows.push({
        sport,
        external_game_id: externalId,
        game_date: game.gameDate,
        athlete_id: id,
        athlete_name: entry.athlete.athlete?.shortName ?? entry.athlete.athlete?.displayName ?? "",
        team_code: code,
        position:
          entry.athlete.athlete?.position?.abbreviation ||
          (entry.athlete as SoccerRosterEntry).position?.abbreviation ||
          (sport === "nfl" || sport === "ncaaf" ? footballPosition(entry.stats) : ""),
        role: entry.athlete.starter ? "starter" : "",
        impact: result.impact,
        bb_score: result.score,
        stat_line: entry.stats,
        components: result.components,
        headline: headlineFor(sport as BBSport, entry.stats),
        is_final: final,
        updated_at: new Date().toISOString(),
        // v2 only once this sport is calibrated; earlier rows stay below v2 so the re-grade picks them up.
        ...(cal?.v2 ? { bb_version: Object.keys(cal.curves).some((k) => k.startsWith(`${sport}:`)) ? BB_VERSION : 1, pos_group: result.group } : {}),
      });
    }
  }

  if (!rows.length) return { graded: 0 };
  const db = await admin();
  // Live games re-grade every few seconds; most players' lines haven't moved.
  const { onlyChanged, rememberWritten } = await import("./write-diff.server");
  const keys = ["sport", "external_game_id", "athlete_id"] as const;
  const r0 = rows[0]! as Record<string, unknown>;
  const changed = await onlyChanged(db, "player_game_scores", rows as Array<Record<string, unknown>>, {
    keys,
    scope: { sport: r0["sport"], external_game_id: r0["external_game_id"] },
    ignore: ["updated_at"],
  });
  if (!changed.length) return { graded: rows.length };
  const { error } = await db
    .from("player_game_scores")
    .upsert(changed as never, { onConflict: "sport,external_game_id,athlete_id" });
  if (error) throw error;
  rememberWritten("player_game_scores", changed, { keys, ignore: ["updated_at"] });
  return { graded: rows.length };
}

/** Grade every live/finished game on a slate. Used by the refresh hook. */
export async function harvestSlate(sport: SportKey, date: string, limit = 12) {
  if (!hasBBScore(sport)) return { games: 0, graded: 0 };
  const db = await admin();
  const { data } = await db
    .from("sport_games")
    .select("external_id, status, competition")
    .eq("sport", sport)
    .eq("game_date", date)
    .in("status", ["in", "post"])
    .limit(200);

  // Live games and finals without final grades go first, so a 15-game night never leaves
  // the same few games ungraded; already-final games refresh with whatever room is left.
  const { data: done } = await pagedQuery(db
    .from("player_game_scores")
    .select("external_game_id")
    .eq("sport", sport)
    .eq("game_date", date)
    .eq("is_final", true), 5000);
  const finalGraded = new Set((done ?? []).map((r) => String(r.external_game_id)));
  // Finals that already have final grades are done — re-grading them every run
  // rewrote the same rows all night. (BB Score upgrades re-grade history separately.)
  const ordered = [...(data ?? [])]
    .filter((r) => r.status === "in" || !finalGraded.has(String(r.external_id)))
    .sort((a, b) => (a.status === "in" ? 0 : 1) - (b.status === "in" ? 0 : 1))
    .slice(0, limit);

  let graded = 0;
  for (const row of ordered) {
    try {
      const res = await harvestGame(sport, row.external_id as string, String((row as { competition?: string }).competition ?? ""));
      graded += res.graded;
    } catch {
      // A single bad feed should never stop the slate.
    }
  }
  return { games: data?.length ?? 0, graded };
}

/* ------------------------------------------------------------------- reads */

export async function listGameGrades(sport: SportKey, externalId: string): Promise<GradeRow[]> {
  if (!hasBBScore(sport)) return [];
  const db = await admin();
  const { data } = await db
    .from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, position, bb_score, headline, is_final")
    .eq("sport", sport)
    .eq("external_game_id", externalId)
    .order("bb_score", { ascending: false })
    .limit(60);
  return (data ?? []).map(toGradeRow);
}

export async function listTopGrades(sport: SportKey, date: string, limit = 10): Promise<GradeRow[]> {
  if (!hasBBScore(sport)) return [];
  const db = await admin();
  const { data } = await db
    .from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, position, bb_score, headline, is_final")
    .eq("sport", sport)
    .eq("game_date", date)
    .order("bb_score", { ascending: false })
    .limit(limit);
  return (data ?? []).map(toGradeRow);
}

export interface DailyGradeRow extends GradeRow {
  gameId: string;
  role: string;
}

/** Every graded performance on a slate, for the full daily board. */
export async function listDailyGrades(sport: SportKey, date: string) {
  if (!hasBBScore(sport)) return { rows: [] as DailyGradeRow[], positions: [] as string[] };
  const db = await admin();
  const { data } = await db
    .from("player_game_scores")
    .select(
      "athlete_id, athlete_name, team_code, position, role, bb_score, headline, is_final, external_game_id",
    )
    .eq("sport", sport)
    .eq("game_date", date)
    .order("bb_score", { ascending: false })
    .limit(1000);
  const rows: DailyGradeRow[] = (data ?? []).map((r) => ({
    ...toGradeRow(r as Record<string, unknown>),
    gameId: String((r as Record<string, unknown>)["external_game_id"] ?? ""),
    role: String((r as Record<string, unknown>)["role"] ?? ""),
  }));
  const positions = [...new Set(rows.map((r) => r.position).filter(Boolean))].sort();
  return { rows, positions };
}

function toGradeRow(r: Record<string, unknown>): GradeRow {
  return {
    athleteId: String(r["athlete_id"] ?? ""),
    name: String(r["athlete_name"] ?? ""),
    team: String(r["team_code"] ?? ""),
    position: String(r["position"] ?? ""),
    score: Number(r["bb_score"] ?? 0),
    headline: String(r["headline"] ?? ""),
    isFinal: Boolean(r["is_final"]),
  };
}

/** Recent grades for one athlete, newest first. */
export async function listAthleteGrades(athleteId: string, limit = 10) {
  const db = await admin();
  const { data } = await db
    .from("player_game_scores")
    .select("sport, game_date, bb_score, headline, is_final")
    .eq("athlete_id", athleteId)
    .order("game_date", { ascending: false })
    .limit(limit);
  const rows = (data ?? []).map((r) => ({
    sport: String(r["sport"]),
    date: String(r["game_date"]),
    score: Number(r["bb_score"] ?? 0),
    headline: String(r["headline"] ?? ""),
    isFinal: Boolean(r["is_final"]),
  }));
  const avg = rows.length ? Math.round((rows.reduce((a, r) => a + r.score, 0) / rows.length) * 10) / 10 : 0;
  return { rows, average: avg };
}
