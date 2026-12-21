/**
 * Position-specific matchup difficulty.
 *
 * 1 = easiest opponent (green); 10 = hardest opponent (red). Only completed
 * games before the week being graded are eligible. Results are adjusted for
 * the quality of the players each defense faced and shrunk toward league
 * average when the sample is thin.
 */
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { canonicalTeamCode, NFL_TEAM_CODES } from "./nfl-team-codes";
import { scoreStatLine, type StatLine } from "./scoring";
import { matchupAnalysis } from "./fantasy-narrative";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const GRADE_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;
export type GradePosition = (typeof GRADE_POSITIONS)[number];
export type GradeConfidence = "low" | "medium" | "high";

const DVP_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const MODEL_VERSION = "dvp-v2.2";
const PRIOR_HALF_LIFE = 7;
const CURRENT_HALF_LIFE = 4;
const LOW_SAMPLE_PRIOR = 4;

interface FeedRow {
  week?: number;
  team?: string | null;
  opponent?: string | null;
  player_id?: string;
  stats?: Record<string, number> | null;
  player?: { position?: string | null } | null;
}

interface WeekRow {
  season: number;
  week: number;
  external_id: string;
  position: string;
  team: string;
  opponent: string;
  points_ppr: number;
  stats_json: StatLine;
}

interface GameSample {
  season: number;
  week: number;
  contextTeam: string;
  position: GradePosition;
  actual: number;
  expected: number;
  weight: number;
  stats: StatLine;
}

interface Aggregate {
  team: string;
  position: GradePosition;
  currentGames: number;
  priorGames: number;
  score: number;
  seasonScore: number;
  priorScore: number;
  recentScore: number;
  vsAverage: number;
  completedThroughWeek: number;
  updatedAt: string;
}

export interface MatchupGradeDetail {
  grade: number;
  opponent: string;
  position: string;
  positionRank: number;
  confidence: GradeConfidence;
  seasonScore: number;
  priorScore: number;
  recentScore: number;
  vsAverage: number;
  currentGames: number;
  priorGames: number;
  completedThroughWeek: number;
  updatedAt: string;
  stale: boolean;
  modelVersion: string;
  explanation: string;
}

export interface GradeTable {
  /** 1 (easy/green) to 10 (hard/red). */
  grade: (contextTeam: string, position: string, isHome?: boolean) => number | null;
  detail: (contextTeam: string, position: string, isHome?: boolean) => MatchupGradeDetail | null;
  /** Opponent-adjusted fantasy points allowed per game. Higher means easier. */
  allowed: (contextTeam: string, position: string) => number | null;
}

const EMPTY_TABLE: GradeTable = { grade: () => null, detail: () => null, allowed: () => null };

function feedUrl(season: number, week: number, position: string) {
  return `https://api.sleeper.app/stats/nfl/${season}/${week}?season_type=regular&position[]=${position}&order_by=pts_ppr`;
}

function num(stats: StatLine, key: string) {
  const value = stats[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** Excludes dressed backups who recorded no role at the position. */
function hasMeaningfulRole(position: string, stats: StatLine) {
  if (num(stats, "gp") <= 0 && num(stats, "gms_active") <= 0) return false;
  if (position === "QB") return num(stats, "pass_att") + num(stats, "rush_att") >= 3;
  if (position === "RB") return num(stats, "rush_att") + num(stats, "rec") + num(stats, "rec_tgt") > 0;
  if (position === "WR" || position === "TE") return num(stats, "rec") + num(stats, "rec_tgt") + num(stats, "rush_att") > 0;
  if (position === "K") return num(stats, "fga") + num(stats, "fgm") + num(stats, "xpa") + num(stats, "xpm") > 0;
  return position === "DEF";
}

async function syncPositionWeek(season: number, week: number, position: string) {
  let rows: FeedRow[];
  try {
    const response = await fetch(feedUrl(season, week, position), { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error(String(response.status));
    const body = (await response.json()) as FeedRow[] | null;
    rows = Array.isArray(body) ? body : [];
  } catch {
    return 0;
  }

  const now = new Date().toISOString();
  const seen = new Set<string>();
  const output = rows.flatMap((row) => {
    const id = row.player_id;
    const opponent = canonicalTeamCode(row.opponent);
    const team = canonicalTeamCode(row.team);
    const stats = (row.stats ?? {}) as StatLine;
    if (!id || !opponent || !team || seen.has(id) || !hasMeaningfulRole(position, stats)) return [];
    seen.add(id);
    return [{
      season,
      week,
      external_id: id,
      position,
      team,
      opponent,
      points_ppr: Number(stats["pts_ppr"] ?? 0) || 0,
      stats_json: stats as unknown as never,
      updated_at: now,
    }];
  });
  if (!output.length) return 0;

  const db = await admin();
  for (let index = 0; index < output.length; index += 400) {
    await db.from("nfl_player_weeks").upsert(output.slice(index, index + 400), { onConflict: "season,week,external_id" });
  }
  return output.length;
}

export async function syncDvpWeek(season: number, week: number) {
  let stored = 0;
  for (const position of GRADE_POSITIONS) stored += await syncPositionWeek(season, week, position);
  return stored;
}

export async function backfillDvpSeason(season: number, fromWeek = 1, toWeek = 18) {
  let stored = 0;
  for (let week = fromWeek; week <= toWeek; week += 1) stored += await syncDvpWeek(season, week);
  return { season, stored };
}

async function loadWeekRows(seasons: number[]): Promise<WeekRow[]> {
  const db = await admin();
  const output: WeekRow[] = [];
  for (const season of seasons) {
    let from = 0;
    for (;;) {
      const { data } = await db
        .from("nfl_player_weeks")
        .select("season, week, external_id, position, team, opponent, points_ppr, stats_json")
        .eq("season", season)
        .order("week")
        .range(from, from + 999);
      const batch = (data ?? []) as unknown as WeekRow[];
      output.push(...batch);
      if (batch.length < 1000) break;
      from += 1000;
    }
  }
  return output;
}

function gameKey(row: WeekRow) {
  return `${row.season}|${row.week}|${canonicalTeamCode(row.opponent)}|${row.position}`;
}

function playerHistoryKey(row: WeekRow) {
  return `${row.external_id}|${row.position}`;
}

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function addStats(target: StatLine, source: StatLine) {
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "number" && Number.isFinite(value)) target[key] = (target[key] ?? 0) + value;
  }
}

function eligibleRows(rows: WeekRow[], scoring: ScoringRules) {
  const active = rows.filter((row) => hasMeaningfulRole(row.position, row.stats_json ?? {}));
  if (rows[0]?.position !== "QB") return active;
  return active.sort((a, b) => num(b.stats_json, "pass_att") - num(a.stats_json, "pass_att") || scoreStatLine(b.stats_json, "QB", scoring) - scoreStatLine(a.stats_json, "QB", scoring)).slice(0, 1);
}

function buildSamples(rows: WeekRow[], scoring: ScoringRules, season: number, completedThroughWeek: number) {
  const eligible = rows
    .filter((row) => GRADE_POSITIONS.includes(row.position as GradePosition))
    .filter((row) => row.season < season || row.week <= completedThroughWeek)
    .filter((row) => canonicalTeamCode(row.opponent) && canonicalTeamCode(row.team))
    .sort((a, b) => a.season - b.season || a.week - b.week);

  const byGame = new Map<string, WeekRow[]>();
  for (const row of eligible) {
    const list = byGame.get(gameKey(row)) ?? [];
    list.push(row);
    byGame.set(gameKey(row), list);
  }

  const history = new Map<string, number[]>();
  const positionHistory = new Map<string, number[]>();
  const samples: GameSample[] = [];

  for (const list of byGame.values()) {
    const first = list[0];
    if (!first) continue;
    const position = first.position as GradePosition;
    const selected = eligibleRows(list, scoring);
    if (!selected.length) continue;

    let actual = 0;
    let expected = 0;
    const combinedStats: StatLine = {};
    for (const row of selected) {
      const points = scoreStatLine(row.stats_json, position, scoring);
      actual += points;
      const personal = history.get(playerHistoryKey(row)) ?? [];
      const positional = positionHistory.get(position) ?? [];
      expected += personal.length >= 2 ? average(personal.slice(-6)) : average(positional.slice(-32)) || points;
      personal.push(points);
      history.set(playerHistoryKey(row), personal);
      positional.push(points);
      positionHistory.set(position, positional);
      addStats(combinedStats, row.stats_json);
    }

    const age = first.season === season ? Math.max(0, completedThroughWeek - first.week) : Math.max(0, 18 - first.week);
    const halfLife = first.season === season ? CURRENT_HALF_LIFE : PRIOR_HALF_LIFE;
    const seasonWeight = first.season === season ? 1 : Math.max(0.08, 0.55 * (1 - completedThroughWeek / 12));
    samples.push({
      season: first.season,
      week: first.week,
      contextTeam: canonicalTeamCode(first.opponent),
      position,
      actual,
      expected,
      weight: seasonWeight * Math.pow(0.5, age / halfLife),
      stats: combinedStats,
    });
  }
  return samples;
}

function aggregateSamples(samples: GameSample[], season: number, completedThroughWeek: number): Aggregate[] {
  const positionMean = new Map<string, number>();
  for (const position of GRADE_POSITIONS) {
    const current = samples.filter((sample) => sample.position === position && sample.season === season);
    const fallback = samples.filter((sample) => sample.position === position);
    positionMean.set(position, average((current.length ? current : fallback).map((sample) => sample.actual)));
  }

  const output: Aggregate[] = [];
  const updatedAt = new Date().toISOString();
  for (const position of GRADE_POSITIONS) {
    const leagueMean = positionMean.get(position) ?? 0;
    for (const team of NFL_TEAM_CODES) {
      const teamSamples = samples.filter((sample) => sample.position === position && sample.contextTeam === team);
      if (!teamSamples.length) continue;
      const current = teamSamples.filter((sample) => sample.season === season);
      const prior = teamSamples.filter((sample) => sample.season === season - 1);
      const weighted = teamSamples.reduce((sum, sample) => sum + sample.weight, 0);
      const actual = teamSamples.reduce((sum, sample) => sum + sample.actual * sample.weight, 0) / Math.max(weighted, 0.001);
      const expected = teamSamples.reduce((sum, sample) => sum + sample.expected * sample.weight, 0) / Math.max(weighted, 0.001);
      const rawAdjusted = actual - expected + leagueMean;
      const shrink = weighted / (weighted + LOW_SAMPLE_PRIOR);
      const score = rawAdjusted * shrink + leagueMean * (1 - shrink);
      const recent = [...current].sort((a, b) => b.week - a.week).slice(0, 4);
      output.push({
        team,
        position,
        currentGames: current.length,
        priorGames: prior.length,
        score,
        seasonScore: current.length ? average(current.map((sample) => sample.actual)) : leagueMean,
        priorScore: prior.length ? average(prior.map((sample) => sample.actual)) : leagueMean,
        recentScore: recent.length ? average(recent.map((sample) => sample.actual)) : leagueMean,
        vsAverage: actual - expected,
        completedThroughWeek,
        updatedAt,
      });
    }
  }
  return output;
}

function confidence(currentGames: number, priorGames: number): GradeConfidence {
  if (currentGames >= 6) return "high";
  if (currentGames >= 3 || currentGames + priorGames >= 12) return "medium";
  return "low";
}

function gradeForRank(rank: number, count: number) {
  if (count <= 1) return 5;
  return Math.max(1, Math.min(10, Math.floor(((rank - 1) * 10) / count) + 1));
}

function explanationFor(row: Aggregate, rank: number) {
  return matchupAnalysis({
    team: row.team,
    position: row.position,
    rank,
    vsAverage: row.vsAverage,
    recentScore: row.recentScore,
    seasonScore: row.seasonScore,
    confidence: confidence(row.currentGames, row.priorGames),
    currentGames: row.currentGames,
  });
}

function scoringKey(scoring: ScoringRules) {
  const entries = Object.entries(scoring).sort(([left], [right]) => left.localeCompare(right));
  let hash = 2166136261;
  for (const char of JSON.stringify(entries)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16)}`;
}

async function completedWeek(season: number, requestedWeek: number) {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("week, status").eq("season", season).lt("week", requestedWeek);
  const grouped = new Map<number, string[]>();
  for (const game of data ?? []) grouped.set(game.week, [...(grouped.get(game.week) ?? []), game.status]);
  const finals = [...grouped.entries()].filter(([, statuses]) => statuses.length >= 13 && statuses.every((status) => status === "post")).map(([week]) => week);
  return Math.max(0, ...finals);
}

/** Rebuilds auditable neutral-scoring evidence. League-specific grades are built at read time. */
export async function rebuildDvp(season: number, requestedWeek = 1) {
  const through = await completedWeek(season, requestedWeek);
  const rows = await loadWeekRows([season - 1, season]);
  const aggregates = aggregateSamples(buildSamples(rows, DEFAULT_SCORING, season, through), season, through);
  if (!aggregates.length) return { rebuilt: 0 };
  const db = await admin();
  const payload = aggregates.map((row) => ({
    season,
    defense_team: row.team,
    position: row.position,
    games: row.currentGames + row.priorGames,
    sample_weight: row.currentGames + row.priorGames,
    mean_stats: {} as never,
    current_games: row.currentGames,
    prior_games: row.priorGames,
    current_score: row.seasonScore,
    prior_score: row.priorScore,
    recent_score: row.recentScore,
    adjusted_score: row.score,
    confidence: confidence(row.currentGames, row.priorGames),
    completed_through_week: row.completedThroughWeek,
    source: "sleeper-weekly-verified",
    model_version: MODEL_VERSION,
    evidence: { vsAverage: row.vsAverage } as never,
    updated_at: row.updatedAt,
  }));
  for (let index = 0; index < payload.length; index += 300) {
    await db.from("nfl_dvp").upsert(payload.slice(index, index + 300), { onConflict: "season,defense_team,position" });
  }
  return { rebuilt: payload.length };
}

/** Past every week number: "the latest finished week of the season". */
const LATEST_WEEK = 99;
/** One check per server per season every few minutes; one rebuild at a time. */
const DVP_CHECK_GAP_MS = 5 * 60_000;
const dvpChecked = new Map<number, number>();
const dvpRunning = new Map<number, Promise<boolean>>();

/**
 * Refresh only completed weeks; the week being played can never grade itself.
 *
 * `nfl_dvp` holds one row per defense and position for the season, so it is always built through the
 * season's latest finished week, whatever week the screen shows. Dec 21, 2026: it was built through the
 * week before the one on screen, so people looking at week 14 and week 15 flipped it back and forth, and
 * each flip re-fetched a week of stats and re-read two seasons of player weeks (about 1,150 times a day).
 * `week` is kept for the callers; it no longer changes what is built.
 */
export async function ensureDvp(season: number, _week?: number) {
  const last = dvpChecked.get(season) ?? 0;
  if (Date.now() - last < DVP_CHECK_GAP_MS) return false;
  const running = dvpRunning.get(season);
  if (running) return running;
  dvpChecked.set(season, Date.now());
  const run = (async () => {
    const db = await admin();
    const { data } = await db.from("nfl_dvp").select("updated_at, model_version, completed_through_week").eq("season", season).order("updated_at", { ascending: false }).limit(1).maybeSingle();
    const through = await completedWeek(season, LATEST_WEEK);
    const fresh = data?.model_version === MODEL_VERSION && data.completed_through_week === through && Date.now() - new Date(data.updated_at).getTime() < DVP_MAX_AGE_MS;
    if (fresh) return false;
    if (through > 0) await syncDvpWeek(season, through).catch(() => 0);
    await rebuildDvp(season, LATEST_WEEK);
    return true;
  })();
  dvpRunning.set(season, run);
  try {
    return await run;
  } finally {
    dvpRunning.delete(season);
  }
}

/**
 * Grades only change when a new game goes final, so we build them once and
 * reuse them. Rebuilding on every screen load cost ~6 seconds per request.
 */
const GRADE_CACHE = new Map<string, { at: number; table: GradeTable }>();
const GRADE_TTL_MS = 10 * 60_000;
/** Published grades stay usable for a week; anything over an hour old refreshes quietly behind the screen. */
const SNAPSHOT_TTL_MS = 7 * 24 * 60 * 60_000;
const SNAPSHOT_REFRESH_MS = 60 * 60_000;

const GRADE_INFLIGHT = new Map<string, Promise<GradeTable>>();

function tableFrom(details: Map<string, MatchupGradeDetail>, scores: Map<string, number>): GradeTable {
  return {
    allowed: (team, position) => scores.get(`${canonicalTeamCode(team)}|${position}`) ?? null,
    grade: (team, position) => details.get(`${canonicalTeamCode(team)}|${position}`)?.grade ?? null,
    detail: (team, position) => details.get(`${canonicalTeamCode(team)}|${position}`) ?? null,
  };
}

/** Rebuild the lookup from the rows we already published, skipping the heavy recompute. */
/** Newest change to this season's player weeks (5-minute memo per server): grades can't move without one. */
const statsChangedMemo = new Map<number, { at: number; changed: number }>();
async function statsChangedAt(season: number): Promise<number> {
  const memo = statsChangedMemo.get(season);
  if (memo && Date.now() - memo.at < 5 * 60_000) return memo.changed;
  const db = await admin();
  const { data, error } = await db.from("nfl_player_weeks").select("updated_at").eq("season", season).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  // Unknown = treat as just changed, so grades still refresh on the old hourly beat.
  const changed = error ? Date.now() : Date.parse(data?.updated_at ?? "") || 0;
  statsChangedMemo.set(season, { at: Date.now(), changed });
  return changed;
}

/**
 * `through` (the finished week the grades should run through) is passed by callers that know it. With it, grades over an
 * hour old are rebuilt only when they are behind: built through an earlier week, or older than the newest stat change.
 * Dec 21, 2026: every hour-old copy was rebuilt from two seasons of player weeks even when nothing had changed.
 */
async function storedTable(season: number, week: number, key: string, through?: number): Promise<{ table: GradeTable; agedOut: boolean } | null> {

  const db = await admin();
  const { data } = await db
    .from("matchup_grade_snapshots")
    .select("context_team, position, grade, position_rank, confidence, adjusted_score, evidence, published_at, source_updated_at, model_version")
    .eq("season", season)
    .eq("week", week)
    .eq("scoring_key", key);
  const rows = data ?? [];
  if (!rows.length) return null;
  const freshest = rows.reduce((max, r) => Math.max(max, Date.parse(r.published_at ?? "")), 0);
  const age = freshest ? Date.now() - freshest : Number.MAX_SAFE_INTEGER;
  if (age > SNAPSHOT_TTL_MS) return null;
  if (rows.some((r) => r.model_version !== MODEL_VERSION)) return null;


  const details = new Map<string, MatchupGradeDetail>();
  const scores = new Map<string, number>();
  for (const r of rows) {
    const ev = (r.evidence ?? {}) as Record<string, number | string>;
    details.set(`${r.context_team}|${r.position}`, {
      grade: r.grade,
      opponent: r.context_team,
      position: r.position,
      positionRank: r.position_rank,
      confidence: r.confidence as MatchupGradeDetail["confidence"],
      seasonScore: Number(ev['seasonScore'] ?? 0),
      priorScore: Number(ev['priorScore'] ?? 0),
      recentScore: Number(ev['recentScore'] ?? 0),
      vsAverage: Number(ev['vsAverage'] ?? 0),
      currentGames: Number(ev['currentGames'] ?? 0),
      priorGames: Number(ev['priorGames'] ?? 0),
      completedThroughWeek: Number(ev['completedThroughWeek'] ?? 0),
      updatedAt: r.source_updated_at,
      stale: false,
      modelVersion: r.model_version,
      explanation: String(ev['explanation'] ?? ""),
    } as MatchupGradeDetail);
    scores.set(`${r.context_team}|${r.position}`, r.adjusted_score);
  }
  let agedOut = age > SNAPSHOT_REFRESH_MS;
  if (agedOut && through !== undefined) {
    const builtThrough = Math.max(0, ...rows.map((r) => Number(((r.evidence ?? {}) as Record<string, unknown>)["completedThroughWeek"] ?? 0) || 0));
    agedOut = builtThrough !== through || (await statsChangedAt(season).catch(() => Date.now())) > freshest;
  }
  return { table: tableFrom(details, scores), agedOut };
}

export async function getGradeTable(season: number, scoring: ScoringRules = DEFAULT_SCORING, requestedWeek = 1): Promise<GradeTable> {
  const through = await completedWeek(season, requestedWeek);
  const cacheKey = `${season}|${requestedWeek}|${through}|${scoringKey(scoring)}`;
  const cached = GRADE_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < GRADE_TTL_MS) return cached.table;
  const inflight = GRADE_INFLIGHT.get(cacheKey);
  if (inflight) return inflight;
  const run = (async () => {
    const stored = await storedTable(season, requestedWeek, scoringKey(scoring), through).catch(() => null);
    if (stored) {
      GRADE_CACHE.set(cacheKey, { at: Date.now(), table: stored.table });
      // Stale but usable: rebuild behind the screen so the next visitor gets fresh grades.
      if (stored.agedOut) void buildGradeTable(season, scoring, requestedWeek, through, cacheKey).catch(() => null);
      return stored.table;
    }
    return buildGradeTable(season, scoring, requestedWeek, through, cacheKey);
  })();

  GRADE_INFLIGHT.set(cacheKey, run);
  try {
    return await run;
  } finally {
    GRADE_INFLIGHT.delete(cacheKey);
  }
}

/**
 * Grades for a screen that must not wait (My Team, matchups). Saved grades for the week are
 * used when they exist. When they don't (a week nobody has opened yet), the build runs after
 * the reply and this returns the newest saved earlier week instead: grades describe each
 * defense through the last finished week, so they are the same numbers. Switching to next
 * week on My Team used to wait for that whole build.
 */
export async function getGradeTableFast(season: number, scoring: ScoringRules = DEFAULT_SCORING, requestedWeek = 1): Promise<GradeTable> {
  const key = scoringKey(scoring);
  for (const [k, hit] of GRADE_CACHE) if (k.startsWith(`${season}|${requestedWeek}|`) && k.endsWith(`|${key}`) && Date.now() - hit.at < GRADE_TTL_MS) return hit.table;
  const stored = await storedTable(season, requestedWeek, key).catch(() => null);
  const { runInBackground } = await import("./background.server");
  const later = () => { if (!runInBackground(() => getGradeTable(season, scoring, requestedWeek))) void getGradeTable(season, scoring, requestedWeek).catch(() => null); };
  if (stored) {
    if (stored.agedOut) later();
    return stored.table;
  }
  later();
  const db = await admin();
  const { data } = await db.from("matchup_grade_snapshots").select("week").eq("season", season).eq("scoring_key", key).lt("week", requestedWeek).order("week", { ascending: false }).limit(1);
  const prev = data?.[0]?.week;
  const earlier = typeof prev === "number" ? await storedTable(season, prev, key).catch(() => null) : null;
  return earlier?.table ?? tableFrom(new Map(), new Map());
}

async function buildGradeTable(
  season: number,
  scoring: ScoringRules,
  requestedWeek: number,
  through: number,
  cacheKey: string,
): Promise<GradeTable> {
  const rows = await loadWeekRows([season - 1, season]);

  const aggregates = aggregateSamples(buildSamples(rows, scoring, season, through), season, through);
  if (!aggregates.length) return EMPTY_TABLE;

  const details = new Map<string, MatchupGradeDetail>();
  const scores = new Map<string, number>();
  const snapshots: Array<Record<string, unknown>> = [];
  for (const position of GRADE_POSITIONS) {
    const group = aggregates.filter((row) => row.position === position).sort((a, b) => a.score - b.score || a.team.localeCompare(b.team));
    group.forEach((row, index) => {
      // Lower allowed score is a harder defense, hence a higher difficulty rank/grade.
      const hardRank = index + 1;
      const difficultyOrder = group.length - index;
      const grade = gradeForRank(difficultyOrder, group.length);
      const detail: MatchupGradeDetail = {
        grade,
        opponent: row.team,
        position,
        positionRank: hardRank,
        confidence: confidence(row.currentGames, row.priorGames),
        seasonScore: row.seasonScore,
        priorScore: row.priorScore,
        recentScore: row.recentScore,
        vsAverage: row.vsAverage,
        currentGames: row.currentGames,
        priorGames: row.priorGames,
        completedThroughWeek: row.completedThroughWeek,
        updatedAt: row.updatedAt,
        stale: false,
        modelVersion: MODEL_VERSION,
        explanation: explanationFor(row, hardRank),
      };
      details.set(`${row.team}|${position}`, detail);
      scores.set(`${row.team}|${position}`, row.score);
      snapshots.push({
        season,
        week: requestedWeek,
        scoring_key: scoringKey(scoring),
        context_team: row.team,
        position,
        grade,
        position_rank: hardRank,
        confidence: detail.confidence,
        adjusted_score: row.score,
        evidence: {
          currentGames: row.currentGames,
          priorGames: row.priorGames,
          seasonScore: row.seasonScore,
          priorScore: row.priorScore,
          recentScore: row.recentScore,
          vsAverage: row.vsAverage,
          completedThroughWeek: row.completedThroughWeek,
          explanation: detail.explanation,
        },
        model_version: MODEL_VERSION,
        source_updated_at: row.updatedAt,
        // Refresh the stamp on every rebuild; otherwise upserts keep the first
        // insert time and the snapshot looks expired forever (forcing ~10s rebuilds).
        published_at: new Date().toISOString(),
      });
    });
  }

  // Publishing the snapshot is bookkeeping; nobody should wait on it.
  void (async () => {
    const db = await admin();
    await db.from("matchup_grade_snapshots").upsert(snapshots as never[], {
      onConflict: "season,week,scoring_key,context_team,position",
    });
  })().catch(() => null);

  const table: GradeTable = tableFrom(details, scores);
  GRADE_CACHE.set(cacheKey, { at: Date.now(), table });
  return table;
}


export async function scoringFor(leagueId: string | null): Promise<ScoringRules> {
  if (!leagueId) return DEFAULT_SCORING;
  const db = await admin();
  const { data } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  return { ...DEFAULT_SCORING, ...((data?.scoring_json ?? {}) as Partial<ScoringRules>) };
}

/** Admin "update values": rebuild this week's grades now instead of waiting for the hourly refresh. */
export async function forceGradeRebuild(season: number, scoring: ScoringRules = DEFAULT_SCORING, requestedWeek = 1) {
  GRADE_CACHE.clear();
  const through = await completedWeek(season, requestedWeek);
  const cacheKey = `${season}|${requestedWeek}|${through}|${scoringKey(scoring)}`;
  return buildGradeTable(season, scoring, requestedWeek, through, cacheKey);
}
