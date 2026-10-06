/**
 * The part of the engine that gets better as the season goes.
 *
 * After a week finishes we replay our own predictions against what actually
 * happened, try a spread of candidate settings per position, keep the ones that
 * would have been closest, and only accept them if they genuinely beat what we
 * were already using. Everything is stored with the week it was learned in, so
 * a bad step can be rolled straight back.
 */

import { DEFAULT_MODEL_PARAMS, type ModelParams } from "./projection-model";
import { gatherWeekInputs, projectFromInputs, type WeekInputs } from "./projection.server";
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
const ANCHOR_GRID = [0.5, 0.65, 0.8, 0.9];
const MATCHUP_GRID = [0.2, 0.4, 0.6];
const TOTAL_GRID = [0.6, 1, 1.4];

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
      .select("player_id, pts_ppr")
      .eq("season", season)
      .eq("week", week)
      .range(page * 1000, page * 1000 + 999);
    const batch = data ?? [];
    for (const row of batch) out.set(row.player_id, Number(row.pts_ppr ?? 0));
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
export async function learnFromWeeks(season: number, throughWeek: number): Promise<LearnResult> {
  const weeks = await finishedWeeks(season, throughWeek);
  // One week is too little to learn from without overfitting.
  if (weeks.length < 2) return { season, week: throughWeek + 1, weeksUsed: [], positions: [] };

  const current = await loadParams(season, throughWeek);

  // Gather each week's inputs once, then replay them for every candidate.
  const loaded: Array<{ inputs: WeekInputs; actual: Map<string, number> }> = [];
  for (const week of weeks) {
    const [inputs, actual] = await Promise.all([gatherWeekInputs(season, week), actualsFor(season, week)]);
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

  const relevant = (projected: number, actual: number) => projected >= SCORED_FLOOR || actual >= SCORED_FLOOR;

  // Baseline: what the settings we are already using would have scored.
  const baselinePairs = new Map<string, Pair[]>();
  for (const { inputs, actual } of loaded) {
    for (const row of projectFromInputs(inputs, current)) {
      const real = actual.get(row.playerId);
      if (real === undefined || !relevant(row.points, real)) continue;
      const list = baselinePairs.get(row.position) ?? [];
      list.push({ projected: row.points, actual: real });
      baselinePairs.set(row.position, list);
    }
  }

  // Every candidate, scored per position — each position picks its own winner.
  const byCandidate: Array<{ params: ModelParams; pairs: Map<string, Pair[]> }> = [];
  for (const candidate of candidates) {
    const uniform = new Map<string, ModelParams>(POSITIONS.map((p) => [p, candidate]));
    const pairs = new Map<string, Pair[]>();
    for (const { inputs, actual } of loaded) {
      for (const row of projectFromInputs(inputs, uniform)) {
        const real = actual.get(row.playerId);
        if (real === undefined || !relevant(row.points, real)) continue;
        const list = pairs.get(row.position) ?? [];
        list.push({ projected: row.points, actual: real });
        pairs.set(row.position, list);
      }
    }
    byCandidate.push({ params: candidate, pairs });
  }

  const nextWeek = throughWeek + 1;
  const results: LearnedPosition[] = [];
  const toSave: StoredParams[] = [];

  for (const position of POSITIONS) {
    const base = baselinePairs.get(position) ?? [];
    const baselineMae = mae(base);
    const existing = current.get(position) ?? DEFAULT_MODEL_PARAMS;

    let best: { params: ModelParams; score: number } | null = null;
    for (const candidate of byCandidate) {
      const pairs = candidate.pairs.get(position) ?? [];
      if (pairs.length < MIN_SAMPLE) continue;
      // Fit the correction on top of this candidate's structure, then score it.
      const cal = fitCalibration(pairs);
      const calibrated = pairs.map((p) => ({
        projected: Math.max(0, PIVOT + cal.stretch * (p.projected - PIVOT) + cal.bias),
        actual: p.actual,
      }));
      const score = mae(calibrated);
      if (score === null) continue;
      if (!best || score < best.score) {
        best = { params: { ...candidate.params, ...cal }, score };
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

    // Guard rail: a change only sticks if it would have actually helped.
    const accepted = best.score < baselineMae - 0.01;
    const params = accepted ? best.params : existing;

    results.push({
      position,
      sample: base.length,
      baselineMae: round(baselineMae, 2),
      fittedMae: round(best.score, 2),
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
        baselineMae: round(baselineMae, 2),
        fittedMae: round(best.score, 2),
        accepted: true,
        createdAt: new Date().toISOString(),
      });
    }
  }

  await saveParams(toSave);
  return { season, week: nextWeek, weeksUsed: weeks, positions: results };
}
