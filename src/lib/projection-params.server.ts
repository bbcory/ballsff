/**
 * The dials our projection engine has learned, per position.
 *
 * Every accepted fit is stored with the week it was learned in, so the engine
 * can always be replayed exactly as it was, and a bad step can be rolled back.
 */

import { pagedQuery } from "@/lib/paged-read";
import { DEFAULT_MODEL_PARAMS, type ModelParams } from "./projection-model";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface StoredParams extends ModelParams {
  season: number;
  week: number;
  position: string;
  windowWeeks: number;
  sampleSize: number;
  baselineMae: number | null;
  fittedMae: number | null;
  accepted: boolean;
  createdAt: string;
}

function toParams(row: Record<string, unknown>): StoredParams {
  return {
    season: Number(row["season"]),
    week: Number(row["week"]),
    position: String(row["position"]),
    priorStrength: Number(row["prior_strength"] ?? DEFAULT_MODEL_PARAMS.priorStrength),
    matchupWeight: Number(row["matchup_weight"] ?? DEFAULT_MODEL_PARAMS.matchupWeight),
    totalWeight: Number(row["total_weight"] ?? DEFAULT_MODEL_PARAMS.totalWeight),
    bias: Number(row["bias"] ?? 0),
    stretch: Number(row["stretch"] ?? 1),
    anchorWeight: Number(row["anchor_weight"] ?? DEFAULT_MODEL_PARAMS.anchorWeight),
    windowWeeks: Number(row["window_weeks"] ?? 0),
    sampleSize: Number(row["sample_size"] ?? 0),
    baselineMae: row["baseline_mae"] === null || row["baseline_mae"] === undefined ? null : Number(row["baseline_mae"]),
    fittedMae: row["fitted_mae"] === null || row["fitted_mae"] === undefined ? null : Number(row["fitted_mae"]),
    accepted: Boolean(row["accepted"]),
    createdAt: String(row["created_at"] ?? ""),
  };
}

/**
 * Best known dials for each position as of a week. Falls back to the newest
 * accepted fit from earlier in the season, then to last season, then to the
 * shipped defaults — so week 1 still projects sensibly.
 */
export async function loadParams(season: number, week: number): Promise<Map<string, ModelParams>> {
  const db = await admin();
  const { data } = await pagedQuery(db
    .from("projection_model_params")
    .select("*")
    .lte("season", season)
    .eq("accepted", true)
    .order("season", { ascending: true })
    .order("week", { ascending: true }), 2000);

  const out = new Map<string, ModelParams>();
  for (const raw of data ?? []) {
    const row = toParams(raw as Record<string, unknown>);
    // Rows are in chronological order; anything at or before this week wins.
    if (row.season === season && row.week > week) continue;
    out.set(row.position, {
      priorStrength: row.priorStrength,
      matchupWeight: row.matchupWeight,
      totalWeight: row.totalWeight,
      bias: row.bias,
      stretch: row.stretch,
      anchorWeight: row.anchorWeight,
    });
  }
  return out;
}

export async function paramsHistory(season: number): Promise<StoredParams[]> {
  const db = await admin();
  const { data } = await db
    .from("projection_model_params")
    .select("*")
    .eq("season", season)
    .order("week", { ascending: false })
    .limit(500);
  return (data ?? []).map((r) => toParams(r as Record<string, unknown>));
}

export async function saveParams(rows: StoredParams[]): Promise<void> {
  if (!rows.length) return;
  const db = await admin();
  const { error } = await db.from("projection_model_params").upsert(
    rows.map((r) => ({
      season: r.season,
      week: r.week,
      position: r.position,
      prior_strength: r.priorStrength,
      matchup_weight: r.matchupWeight,
      total_weight: r.totalWeight,
      bias: r.bias,
      stretch: r.stretch,
      anchor_weight: r.anchorWeight,
      window_weeks: r.windowWeeks,
      sample_size: r.sampleSize,
      baseline_mae: r.baselineMae,
      fitted_mae: r.fittedMae,
      accepted: r.accepted,
    })) as never,
    { onConflict: "season,week,position" },
  );
  if (error) throw new Error(error.message);
}

/** Roll one week's learning back out of the engine without deleting the record. */
export async function revertParams(season: number, week: number): Promise<void> {
  const db = await admin();
  const { error } = await db
    .from("projection_model_params")
    .update({ accepted: false } as never)
    .eq("season", season)
    .eq("week", week);
  if (error) throw new Error(error.message);
}
