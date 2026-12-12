/**
 * The part of the engine that gets better as the season goes.
 *
 * After a week finishes we replay our own predictions against what actually
 * happened, try a spread of candidate settings per position, keep the ones that
 * would have been closest, and only accept them if they genuinely beat what we
 * were already using. Everything is stored with the week it was learned in, so
 * a bad step can be rolled straight back.
 */

import { DEFAULT_MODEL_PARAMS, calibratePoints, type ModelParams } from "./projection-model";
import { gatherWeekInputs, playedForReal, projectFromInputs, type WeekInputs } from "./projection.server";
import type { StatLine } from "./scoring";
import { loadParams, saveParams, type StoredParams } from "./projection-params.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** How many finished weeks the fit looks back over. */
const WINDOW = 4;
/** Below this everyone is right about a bench player; scoring them hides real error. */
const SCORED_FLOOR = 3;
const MIN_SAMPLE = 25;
const PIVOT = 8;

const PRIOR_GRID = [1.5, 3, 5];
const ANCHOR_GRID = [0.7, 0.85, 0.95];
// 0 is allowed: the market number already prices the matchup and the Vegas
// total, so the learner must be able to switch our extra lift off entirely
// when finished weeks say it's double counting.
const MATCHUP_GRID = [0, 0.2, 0.4, 0.6];
const TOTAL_GRID = [0, 0.6, 1, 1.4];
/** A new setting must beat the current one on the unseen week by at least this much (MAE, points). */
const ACCEPT_MARGIN = 0.05;

const POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"];

function round(n: number, places = 3) {
  const f = Math.pow(10, places);
  return Math.round(n * f) / f;
}

async function actualsFor(season: number, week: number) {
  const db = await admin();
  const out = new Map<string, number>();
  for (let page = 0; page < 20; page += 1) {
    const { data } = await db
      .from("player_stats")
      .select("player_id, pts_ppr, stats_json")
      .eq("season", season)
      .eq("week", week)
      .eq("season_type", "regular")
      .order("player_id")
      .range(page * 1000, page * 1000 + 999);
    const batch = data ?? [];
    // Only players who took the field. A zero for someone who sat out is an availability miss, and
    // no stretch or weight can learn it; counting those pushed every fit down.
    for (const row of batch) if (playedForReal((row.stats_json ?? {}) as StatLine)) out.set(row.player_id, Number(row.pts_ppr ?? 0));
    if (batch.length < 1000) break;
  }
  return out;
}

/** Weeks with both real results and enough of them to learn from. */
async function finishedWeeks(season: number, throughWeek: number): Promise<number[]> {
  const db = await admin();
  const { data } = await db.from("player_stats").select("week").eq("season", season).limit(30000);
  const counts = new Map<number, number>();
  for (const row of data ?? []) {
    const w = Number(row.week);
    if (w > throughWeek) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= 50)
    .map(([w]) => w)
    .sort((a, b) => a - b)
    .slice(-WINDOW);
}

interface Pair {
  projected: number;
  actual: number;
}

function mae(pairs: Pair[]) {
  if (!pairs.length) return null;
  let total = 0;
  for (const p of pairs) total += Math.abs(p.projected - p.actual);
  return total / pairs.length;
}

/**
 * Least-squares line through the points, expressed as the stretch and flat
 * correction the model applies around its pivot. Shrunk toward "leave it alone"
 * so a small or noisy sample can't yank the whole position around.
 */
function fitCalibration(pairs: Pair[]): { stretch: number; bias: number } {
  const n = pairs.length;
  if (n < MIN_SAMPLE) return { stretch: 1, bias: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of pairs) {
    sx += p.projected;
    sy += p.actual;
  }
  const mx = sx / n;
  const my = sy / n;
  let num = 0;
  let den = 0;
  for (const p of pairs) {
    const dx = p.projected - mx;
    num += dx * (p.actual - my);
    den += dx * dx;
  }
  if (den <= 0) return { stretch: 1, bias: 0 };
  const rawSlope = num / den;
  // Confidence grows with sample size; 200 pairs gets close to the raw fit.
  const trust = Math.min(1, n / 200);
  const slope = 1 + (rawSlope - 1) * trust;
  // Narrow band: wide stretches flattened big games and fed the low bias.
  const stretch = Math.min(1.15, Math.max(0.9, slope));
  const intercept = my - rawSlope * mx;
  // Re-express intercept around the model's own pivot.
  const rawBias = intercept + (rawSlope - stretch) * PIVOT;
  const bias = Math.min(1.5, Math.max(-1.5, rawBias * trust));
  return { stretch: round(stretch), bias: round(bias) };
}

export interface LearnedPosition {
  position: string;
  sample: number;
  baselineMae: number | null;
  fittedMae: number | null;
  accepted: boolean;
  params: ModelParams;
}

export interface LearnResult {
  season: number;
  week: number;
  weeksUsed: number[];
  positions: LearnedPosition[];
}

/**
 * Learn from every finished week up to `throughWeek` and store the result
 * against the next week, so the coming rebuild picks it up.
 */
export async function learnFromWeeks(season: number, throughWeek: number, opts: { force?: boolean } = {}): Promise<LearnResult> {
  // Once per finished week (again after 20 hours, for stat corrections). It used to run in full on
  // every scheduled rebuild: four weeks of inputs and 144 replays each time, for the same answer.
  const db = await admin();
  const RUN_KEY = "projection_learning_run";
  if (!opts.force) {
    const { data } = await db.from("site_settings").select("value").eq("key", RUN_KEY).maybeSingle();
    const v = (data?.value ?? {}) as { season?: number; week?: number; at?: string };
    if (v.season === season && v.week === throughWeek && Date.now() - (Date.parse(v.at ?? "") || 0) < 20 * 3_600_000) {
      return { season, week: throughWeek + 1, weeksUsed: [], positions: [] };
    }
  }
  const weeks = await finishedWeeks(season, throughWeek);
  // Learn on the older weeks, then prove it on the newest one, which the fit
  // never sees. Needs two to learn from plus one to check.
  if (weeks.length < 3) return { season, week: throughWeek + 1, weeksUsed: [], positions: [] };
  const holdoutWeek = weeks[weeks.length - 1]!;

  const current = await loadParams(season, throughWeek);

  // Gather each week's inputs once, then replay them for every candidate.
  const loaded: Array<{ inputs: WeekInputs; actual: Map<string, number> }> = [];
  for (const week of weeks) {
    // replay: each past week as it was. Without it today's injury tags applied to past weeks, so a
    // player hurt since then was projected at zero for games he played and fell out of the sample.
    const [inputs, actual] = await Promise.all([gatherWeekInputs(season, week, undefined, undefined, 0, { replay: true }), actualsFor(season, week)]);
    loaded.push({ inputs, actual });
  }

  const candidates: ModelParams[] = [];
  for (const priorStrength of PRIOR_GRID) {
    for (const matchupWeight of MATCHUP_GRID) {
      for (const totalWeight of TOTAL_GRID) {
        for (const anchorWeight of ANCHOR_GRID) {
          candidates.push({ priorStrength, matchupWeight, totalWeight, anchorWeight, bias: 0, stretch: 1 });
        }
      }
    }
  }

  // Which players count is fixed up front from the settings already in use,
  // never from how they scored: picking players by their result (the old
  // "projected 3+ OR scored 3+") kept surprise booms but not surprise duds and
  // pushed every fit upward.
  const relevantIds = new Map<number, Set<string>>();
  const baselinePairs = new Map<string, Pair[]>();
  const baselineHoldout = new Map<string, Pair[]>();
  for (const { inputs, actual } of loaded) {
    const ids = new Set<string>();
    for (const row of projectFromInputs(inputs, current)) {
      const real = actual.get(row.playerId);
      if (real === undefined || row.points < SCORED_FLOOR) continue;
      ids.add(row.playerId);
      const target = inputs.week === holdoutWeek ? baselineHoldout : baselinePairs;
      const list = target.get(row.position) ?? [];
      list.push({ projected: row.points, actual: real });
      target.set(row.position, list);
    }
    relevantIds.set(inputs.week, ids);
  }

  // Every candidate, scored per position — each position picks its own winner.
  const byCandidate: Array<{ params: ModelParams; pairs: Map<string, Pair[]>; holdout: Map<string, Pair[]> }> = [];
  for (const candidate of candidates) {
    const uniform = new Map<string, ModelParams>(POSITIONS.map((p) => [p, candidate]));
    const pairs = new Map<string, Pair[]>();
    const holdout = new Map<string, Pair[]>();
    for (const { inputs, actual } of loaded) {
      const ids = relevantIds.get(inputs.week) ?? new Set<string>();
      for (const row of projectFromInputs(inputs, uniform)) {
        const real = actual.get(row.playerId);
        if (real === undefined || !ids.has(row.playerId)) continue;
        const target = inputs.week === holdoutWeek ? holdout : pairs;
        const list = target.get(row.position) ?? [];
        list.push({ projected: row.points, actual: real });
        target.set(row.position, list);
      }
    }
    byCandidate.push({ params: candidate, pairs, holdout });
  }

  const nextWeek = throughWeek + 1;
  const results: LearnedPosition[] = [];
  const toSave: StoredParams[] = [];

  for (const position of POSITIONS) {
    const base = baselinePairs.get(position) ?? [];
    const baselineMae = mae(base);
    const existing = current.get(position) ?? DEFAULT_MODEL_PARAMS;

    const apply = (pairs: Pair[], cal: { stretch: number; bias: number }) =>
      pairs.map((p) => ({ projected: calibratePoints(p.projected, cal.stretch, cal.bias), actual: p.actual }));
    let best: { params: ModelParams; score: number; holdout: Pair[] } | null = null;
    for (const candidate of byCandidate) {
      const pairs = candidate.pairs.get(position) ?? [];
      if (pairs.length < MIN_SAMPLE) continue;
      // Fit the correction on top of this candidate's structure (older weeks only), then score it there.
      const cal = fitCalibration(pairs);
      const score = mae(apply(pairs, cal));
      if (score === null) continue;
      if (!best || score < best.score) {
        best = { params: { ...candidate.params, ...cal }, score, holdout: apply(candidate.holdout.get(position) ?? [], cal) };
      }
    }

    if (!best || baselineMae === null) {
      results.push({
        position,
        sample: base.length,
        baselineMae: baselineMae === null ? null : round(baselineMae, 2),
        fittedMae: null,
        accepted: false,
        params: existing,
      });
      continue;
    }

    // Guard rail: the winner was chosen on the older weeks, so it is judged on
    // the newest week it never saw, against the settings already in use. The
    // best of many tries always looks a little better on the weeks it was
    // picked from; that alone is no reason to change anything.
    const holdBase = mae(baselineHoldout.get(position) ?? []);
    const holdBest = mae(best.holdout);
    const accepted =
      holdBase !== null && holdBest !== null && best.holdout.length >= Math.round(MIN_SAMPLE / 2) && holdBest < holdBase - ACCEPT_MARGIN;
    const params = accepted ? best.params : existing;

    results.push({
      position,
      sample: base.length,
      // Shown numbers are the unseen-week check, the one that decided it.
      baselineMae: round(holdBase ?? baselineMae, 2),
      fittedMae: round(holdBest ?? best.score, 2),
      accepted,
      params,
    });

    if (accepted) {
      toSave.push({
        ...params,
        season,
        week: nextWeek,
        position,
        windowWeeks: weeks.length,
        sampleSize: base.length,
        baselineMae: round(holdBase ?? baselineMae, 2),
        fittedMae: round(holdBest ?? best.score, 2),
        accepted: true,
        createdAt: new Date().toISOString(),
      });
    }
  }

  await saveParams(toSave);
  await db.from("site_settings").upsert({ key: RUN_KEY, value: { season, week: throughWeek, at: new Date().toISOString() } as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
  return { season, week: nextWeek, weeksUsed: weeks, positions: results };
}
