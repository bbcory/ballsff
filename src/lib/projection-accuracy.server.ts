/**
 * How close our projections land compared with the big sites.
 *
 * For every completed week we score three sources against what actually
 * happened: our engine (`player_projections_app`), Sleeper
 * (`player_projections`) and ESPN (pulled live from their public player feed).
 * Only players every compared source projected AND who recorded a real stat
 * line count, so nobody gets credit for the players the others skipped.
 */

import { canonicalTeamCode } from "./nfl-team-codes";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type AccuracySource = "app" | "sleeper" | "espn";

export const SOURCE_LABEL: Record<AccuracySource, string> = {
  app: "BB Sports",
  sleeper: "Sleeper",
  espn: "ESPN",
};

/** Below this a projection is noise — everyone is right about a 1-point bench guy. */
const STARTABLE_FLOOR = 5;
const HIT_WINDOW = 3;
/** Regular season and playoffs. */
const MAX_WEEK = 22;

export interface AccuracyRow {
  season: number;
  week: number;
  source: AccuracySource;
  sampleSize: number;
  mae: number;
  rmse: number;
  hitRate3: number;
  avgBias: number;
  /** True while some games of that week still haven't been played. */
  partial: boolean;
}

function round(n: number, places = 2) {
  const f = Math.pow(10, places);
  return Math.round(n * f) / f;
}

/* ---------------------------------------------------------------- reading */

async function pagedRows<T>(
  run: (from: number, to: number) => PromiseLike<{ data: T[] | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < 20; page += 1) {
    const { data } = await run(page * 1000, page * 1000 + 999);
    const batch = data ?? [];
    out.push(...batch);
    if (batch.length < 1000) break;
  }
  return out;
}

async function weekInputs(season: number, week: number) {
  const db = await admin();
  const [ours, sleeper, actual] = await Promise.all([
    pagedRows<{ player_id: string; points_ppr: number }>((from, to) =>
      db.from("player_projections_app").select("player_id, points_ppr").eq("season", season).eq("week", week).range(from, to),
    ),
    pagedRows<{ player_id: string; proj_ppr: number }>((from, to) =>
      db.from("player_projections").select("player_id, proj_ppr").eq("season", season).eq("week", week).range(from, to),
    ),
    pagedRows<{ player_id: string; pts_ppr: number }>((from, to) =>
      db.from("player_stats").select("player_id, pts_ppr").eq("season", season).eq("week", week).range(from, to),
    ),
  ]);

  const map = (rows: Array<Record<string, unknown>>, key: string) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const n = Number(r[key] ?? 0);
      if (Number.isFinite(n)) m.set(String(r["player_id"]), n);
    }
    return m;
  };

  return {
    app: map(ours, "points_ppr"),
    sleeper: map(sleeper, "proj_ppr"),
    actual: map(actual, "pts_ppr"),
  };
}

/* ------------------------------------------------------------------- espn */

interface EspnStat {
  scoringPeriodId?: number;
  statSourceId?: number;
  statSplitTypeId?: number;
  appliedTotal?: number;
}
interface EspnPlayer {
  player?: { fullName?: string; proTeamId?: number; stats?: EspnStat[] };
}

const ESPN_TEAMS: Record<number, string> = {
  1: "ATL", 2: "BUF", 3: "CHI", 4: "CIN", 5: "CLE", 6: "DAL", 7: "DEN", 8: "DET",
  9: "GB", 10: "TEN", 11: "IND", 12: "KC", 13: "LV", 14: "LAR", 15: "MIA", 16: "MIN",
  17: "NE", 18: "NO", 19: "NYG", 20: "NYJ", 21: "PHI", 22: "ARI", 23: "PIT", 24: "LAC",
  25: "SF", 26: "SEA", 27: "TB", 28: "WAS", 29: "CAR", 30: "JAX", 33: "BAL", 34: "HOU",
};

function nameKey(name: string, team: string) {
  return `${name.toLowerCase().replace(/[^a-z]/g, "")}|${team}`;
}

/**
 * ESPN's public player feed keeps a projection for every week of the season.
 * One pull covers every week we need. Returns null when their feed doesn't
 * answer — the ESPN column then simply doesn't post.
 */
async function espnProjections(season: number): Promise<Map<number, Map<string, number>> | null> {
  const url =
    `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${season}` +
    `/segments/0/leaguedefaults/3?view=kona_player_info`;
  const filter = JSON.stringify({ players: { limit: 500, sortPercOwned: { sortAsc: false, sortPriority: 1 } } });

  let payload: { players?: EspnPlayer[] };
  try {
    const res = await fetch(url, {
      headers: {
        "x-fantasy-filter": filter,
        "user-agent": "Mozilla/5.0",
        accept: "application/json",
      },
    });
    if (!res.ok) return null;
    payload = (await res.json()) as { players?: EspnPlayer[] };
  } catch {
    return null;
  }

  const byWeek = new Map<number, Map<string, number>>();
  for (const entry of payload.players ?? []) {
    const p = entry.player;
    if (!p?.fullName) continue;
    const team = canonicalTeamCode(ESPN_TEAMS[p.proTeamId ?? 0] ?? "");
    if (!team) continue;
    for (const s of p.stats ?? []) {
      if (s.statSourceId !== 1 || s.statSplitTypeId !== 1) continue;
      const wk = Number(s.scoringPeriodId ?? 0);
      const pts = Number(s.appliedTotal ?? 0);
      if (!wk || !Number.isFinite(pts)) continue;
      let week = byWeek.get(wk);
      if (!week) byWeek.set(wk, (week = new Map()));
      week.set(nameKey(p.fullName, team), pts);
    }
  }
  return byWeek.size ? byWeek : null;
}

/** Our player rows keyed the way the ESPN feed names them. */
async function espnKeyByPlayerId(): Promise<Map<string, string>> {
  const db = await admin();
  const rows = await pagedRows<{ id: string; full_name: string; nfl_team: string }>((from, to) =>
    db.from("nfl_players").select("id, full_name, nfl_team").eq("is_fantasy", true).range(from, to),
  );
  const out = new Map<string, string>();
  for (const r of rows) {
    const team = canonicalTeamCode(r.nfl_team ?? "");
    if (!team || !r.full_name) continue;
    out.set(r.id, nameKey(r.full_name, team));
  }
  return out;
}

/* ---------------------------------------------------------------- scoring */

function score(
  season: number,
  week: number,
  source: AccuracySource,
  pairs: Array<{ projected: number; actual: number }>,
  partial: boolean,
): AccuracyRow | null {
  if (pairs.length < 20) return null;
  let absolute = 0;
  let squared = 0;
  let bias = 0;
  let hits = 0;
  for (const p of pairs) {
    const diff = p.projected - p.actual;
    absolute += Math.abs(diff);
    squared += diff * diff;
    bias += diff;
    if (Math.abs(diff) <= HIT_WINDOW) hits += 1;
  }
  const n = pairs.length;
  return {
    season,
    week,
    source,
    sampleSize: n,
    mae: round(absolute / n),
    rmse: round(Math.sqrt(squared / n)),
    hitRate3: round((hits / n) * 100, 1),
    avgBias: round(bias / n),
    partial,
  };
}

/** Weeks that already have both our projections and real results. */
async function gradableWeeks(season: number): Promise<number[]> {
  const db = await admin();
  // Which weeks have both our projections and real stats. Asked week by week (one row each) rather than by
  // reading every row: a projection week is ~3,300 rows, and the 20-page reader stopped at 20,000, so from
  // Week 7 on no week was ever graded (found Dec 21, 2026: accuracy and the version-2 comparison had stood
  // still at Week 7 since October).
  const has = async (table: "player_projections_app" | "player_stats", week: number) => {
    const { data } = await db.from(table).select("week").eq("season", season).eq("week", week).limit(1);
    return (data ?? []).length > 0;
  };
  const candidates = Array.from({ length: MAX_WEEK }, (_, i) => i + 1);
  const ok = await Promise.all(candidates.map(async (w) => (await has("player_projections_app", w)) && (await has("player_stats", w))));
  return candidates.filter((_, i) => ok[i]);
}

/**
 * Weeks where at least one game is still to be played. Those weeks can still
 * be scored — on Sunday night most games are done — they're just marked so the
 * numbers aren't mistaken for a finished week.
 */
async function partialWeeks(season: number): Promise<Set<number>> {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("week, status").eq("season", season).limit(1000);
  const open = new Set<number>();
  for (const row of data ?? []) {
    if (String(row.status ?? "") !== "post") open.add(Number(row.week));
  }
  return open;
}

/**
 * Score every completed week of a season and cache the result.
 */
export async function runAccuracyComparison(season: number): Promise<{
  season: number;
  weeks: number[];
  rows: AccuracyRow[];
  espnAvailable: boolean;
}> {
  const db = await admin();
  const weeks = await gradableWeeks(season);
  const [espn, espnKeys, unfinished] = await Promise.all([
    espnProjections(season),
    espnKeyByPlayerId(),
    partialWeeks(season),
  ]);
  const rows: AccuracyRow[] = [];

  // Weeks already graded as finished are only regraded while stat corrections can still land (the newest three).
  // Dec 21, 2026: with every week gradable again, regrading the whole season each Tuesday would read ~10,000 rows
  // per week in one request; this keeps the run to the new weeks plus the last few.
  const { data: graded } = await db.from("projection_accuracy_runs").select("week, partial").eq("season", season).eq("source", "app");
  const done = new Set((graded ?? []).filter((r) => r.partial === false).map((r) => Number(r.week)));
  const newest = weeks.length ? Math.max(...weeks) : 0;
  const toGrade = weeks.filter((w) => !done.has(w) || w > newest - 3);

  for (const week of toGrade) {
    const { app, sleeper, actual } = await weekInputs(season, week);
    const espnWeek = espn?.get(week) ?? null;

    const buckets: Record<AccuracySource, Array<{ projected: number; actual: number }>> = {
      app: [],
      sleeper: [],
      espn: [],
    };

    for (const [playerId, real] of actual) {
      const ours = app.get(playerId);
      const theirs = sleeper.get(playerId);
      if (ours === undefined || theirs === undefined) continue;
      const espnKey = espnKeys.get(playerId);
      const espnPts = espnWeek && espnKey ? espnWeek.get(espnKey) : undefined;

      // Same startable bar for everyone in the comparison.
      const bar = Math.max(ours, theirs, espnPts ?? 0);
      if (bar < STARTABLE_FLOOR) continue;

      buckets.app.push({ projected: ours, actual: real });
      buckets.sleeper.push({ projected: theirs, actual: real });
      if (espnPts !== undefined) buckets.espn.push({ projected: espnPts, actual: real });
    }

    for (const source of ["app", "sleeper", "espn"] as AccuracySource[]) {
      const row = score(season, week, source, buckets[source], unfinished.has(week));
      if (row) rows.push(row);
    }
  }

  if (rows.length) {
    const { error } = await db.from("projection_accuracy_runs").upsert(
      rows.map((r) => ({
        season: r.season,
        week: r.week,
        source: r.source,
        sample_size: r.sampleSize,
        mae: r.mae,
        rmse: r.rmse,
        hit_rate_3: r.hitRate3,
        avg_bias: r.avgBias,
        partial: r.partial,
        computed_at: new Date().toISOString(),
      })),
      { onConflict: "season,week,source" },
    );
    if (error) throw new Error(error.message);
  }

  // The no-Sleeper shadow model, graded on its own sample next to the live model and Sleeper.
  await import("./projection-shadow.server").then((m) => m.gradeShadow(season, weeks, unfinished)).catch((err) => console.error("[accuracy] shadow grade skipped", err));

  return { season, weeks, rows, espnAvailable: rows.some((r) => r.source === "espn") };
}

/* ---------------------------------------------------------------- reading */

export interface AccuracySummary {
  season: number;
  computedAt: string | null;
  weeks: Array<{ week: number; rows: AccuracyRow[]; partial: boolean }>;
  season_totals: Array<AccuracyRow & { weeksScored: number; weeksWon: number }>;
}

export async function readAccuracy(season: number): Promise<AccuracySummary> {
  const db = await admin();
  const { data } = await db
    .from("projection_accuracy_runs")
    .select("season, week, source, sample_size, mae, rmse, hit_rate_3, avg_bias, partial, computed_at")
    .eq("season", season)
    // The shadow model's grades share this table under their own sources; they are admin-only.
    .in("source", ["app", "sleeper", "espn"])
    .order("week", { ascending: true });

  const rows: AccuracyRow[] = (data ?? []).map((r) => ({
    season: Number(r.season),
    week: Number(r.week),
    source: r.source as AccuracySource,
    sampleSize: Number(r.sample_size),
    mae: Number(r.mae),
    rmse: Number(r.rmse),
    hitRate3: Number(r.hit_rate_3),
    avgBias: Number(r.avg_bias),
    partial: Boolean(r.partial),
  }));

  const byWeek = new Map<number, AccuracyRow[]>();
  for (const r of rows) {
    const list = byWeek.get(r.week) ?? [];
    list.push(r);
    byWeek.set(r.week, list);
  }

  // Season line per source: sample-weighted averages, plus how many weeks that
  // source had the smallest average miss.
  const totals = new Map<AccuracySource, { n: number; mae: number; rmse: number; hit: number; bias: number; weeks: number; won: number }>();
  for (const [, list] of byWeek) {
    // A week still in progress is shown on its own, but kept out of the
    // season averages so a half-finished Sunday can't skew them.
    if (list.some((r) => r.partial)) continue;
    const best = list.reduce<AccuracyRow | null>((a, b) => (!a || b.mae < a.mae ? b : a), null);
    for (const r of list) {
      const t = totals.get(r.source) ?? { n: 0, mae: 0, rmse: 0, hit: 0, bias: 0, weeks: 0, won: 0 };
      t.n += r.sampleSize;
      t.mae += r.mae * r.sampleSize;
      t.rmse += r.rmse * r.sampleSize;
      t.hit += r.hitRate3 * r.sampleSize;
      t.bias += r.avgBias * r.sampleSize;
      t.weeks += 1;
      if (best && best.source === r.source) t.won += 1;
      totals.set(r.source, t);
    }
  }

  const season_totals = [...totals.entries()]
    .map(([source, t]) => ({
      season,
      week: 0,
      source,
      sampleSize: t.n,
      mae: round(t.mae / (t.n || 1)),
      rmse: round(t.rmse / (t.n || 1)),
      hitRate3: round(t.hit / (t.n || 1), 1),
      avgBias: round(t.bias / (t.n || 1)),
      partial: false,
      weeksScored: t.weeks,
      weeksWon: t.won,
    }))
    .sort((a, b) => a.mae - b.mae);

  const computedAt = (data ?? []).reduce<string | null>((latest, r) => {
    const v = String(r.computed_at ?? "");
    return !latest || v > latest ? v : latest;
  }, null);

  return {
    season,
    computedAt,
    weeks: [...byWeek.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([week, list]) => ({ week, rows: list, partial: list.some((r) => r.partial) })),
    season_totals,
  };
}
