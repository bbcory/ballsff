/**
 * Shadow model storage and grading (rules in projection-shadow.ts). One saved copy per week in
 * lab_cache (`proj-shadow:v1:<season>:<week>`), written by every projection rebuild; grades go in
 * projection_accuracy_runs under their own sources ("shadow:own" / "shadow:app" / "shadow:sleeper",
 * all three on the same players) so the members' accuracy page, which reads app / sleeper / espn,
 * never shows them. Site admin only.
 */
import { gradeThree, mergeShadow, shadowStreak, type Grade, type ShadowSide, type ShadowWeek } from "./projection-shadow";

type Db = any;

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

const KEY = (season: number, week: number) => `proj-shadow:v1:${season}:${week}`;
const SOURCE: Record<ShadowSide, string> = { shadow: "shadow:own", app: "shadow:app", sleeper: "shadow:sleeper" };
/** Finished weeks rebuilt per comparison run when no saved copy exists (each is a full read of the week). */
const REPLAYS_PER_RUN = 3;

export async function readShadow(season: number, week: number): Promise<ShadowWeek | null> {
  const db = await admin();
  const { data } = await db.from("lab_cache").select("payload").eq("key", KEY(season, week)).maybeSingle();
  const p = data?.payload as ShadowWeek | undefined;
  return p && p.rows && p.teams ? p : null;
}

/** Save a fresh shadow run. Teams whose game has kicked off keep what they had at kickoff. */
export async function saveShadow(
  season: number,
  week: number,
  rows: Array<{ playerId: string; team: string; points: number }>,
  started: Set<string>,
  replay = false,
): Promise<void> {
  if (!rows.length) return;
  const db = await admin();
  const saved = await readShadow(season, week);
  // A week saved live is never replaced by an after-the-fact rebuild.
  if (replay && saved && !saved.replay) return;
  const now = new Date().toISOString();
  const payload = mergeShadow(replay ? null : saved, rows, started, { season, week, builtAt: now, replay });
  const { error } = await db.from("lab_cache").upsert({ key: KEY(season, week), payload, built_at: now }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

async function paged<T>(run: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < 20; page += 1) {
    const { data } = await run(page * 1000, page * 1000 + 999);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

async function weekNumbers(db: Db, season: number, week: number) {
  const [app, sleeper, actual] = await Promise.all([
    paged<{ player_id: string; points_ppr: number }>((f, t) => db.from("player_projections_app").select("player_id, points_ppr").eq("season", season).eq("week", week).range(f, t)),
    paged<{ player_id: string; proj_ppr: number }>((f, t) => db.from("player_projections").select("player_id, proj_ppr").eq("season", season).eq("week", week).range(f, t)),
    paged<{ player_id: string; pts_ppr: number }>((f, t) => db.from("player_stats").select("player_id, pts_ppr").eq("season", season).eq("week", week).range(f, t)),
  ]);
  const map = <T extends { player_id: string }>(rows: T[], key: keyof T) => new Map(rows.map((r) => [String(r.player_id), Number(r[key] ?? 0)] as [string, number]).filter(([, n]) => Number.isFinite(n)));
  return { app: map(app, "points_ppr"), sleeper: map(sleeper, "proj_ppr"), actual: map(actual, "pts_ppr") };
}

/**
 * Grade the shadow for every given week (finished or in progress). Weeks with no saved copy are
 * rebuilt after the fact, a few per run, newest first, and marked as replays.
 */
export async function gradeShadow(season: number, weeks: number[], unfinished: Set<number>): Promise<{ graded: number[]; replayed: number[] }> {
  const db = await admin();
  const graded: number[] = [];
  const replayed: number[] = [];
  let replaysLeft = REPLAYS_PER_RUN;
  const out: Array<Record<string, unknown>> = [];
  for (const week of [...weeks].sort((a, b) => b - a)) {
    let shadow = await readShadow(season, week);
    if (!shadow && replaysLeft > 0 && !unfinished.has(week)) {
      replaysLeft -= 1;
      try {
        const rows = await (await import("./projection.server")).replayShadowRows(season, week);
        await saveShadow(season, week, rows, new Set(), true);
        shadow = await readShadow(season, week);
        if (shadow) replayed.push(week);
      } catch (err) {
        console.error("[shadow] replay failed", week, err);
      }
    }
    if (!shadow) continue;
    const { app, sleeper, actual } = await weekNumbers(db, season, week);
    const grades = gradeThree(new Map(Object.entries(shadow.rows)), app, sleeper, actual);
    if (!grades) continue;
    graded.push(week);
    for (const side of ["shadow", "app", "sleeper"] as ShadowSide[]) {
      const g = grades[side];
      out.push({
        season, week, source: SOURCE[side], sample_size: g.sampleSize, mae: g.mae, rmse: g.rmse,
        hit_rate_3: g.hitRate3, avg_bias: g.avgBias, partial: unfinished.has(week), computed_at: new Date().toISOString(),
      });
    }
  }
  if (out.length) {
    const { error } = await db.from("projection_accuracy_runs").upsert(out, { onConflict: "season,week,source" });
    if (error) throw new Error(error.message);
  }
  return { graded, replayed };
}

export interface ShadowSummary {
  season: number;
  weeks: Array<{ week: number; replay: boolean; partial: boolean; sampleSize: number } & Record<ShadowSide, Grade>>;
  /** Sample-weighted season line over finished weeks, live-saved weeks only when there are any. */
  totals: (Record<ShadowSide, { mae: number; hitRate3: number; avgBias: number }> & { weeks: number; liveOnly: boolean }) | null;
  /** Finished live-saved weeks in a row (newest first) where the shadow missed by no more than the live model. */
  streak: number;
  /** Weeks in a row needed before turning the outside number down. */
  need: number;
}

export const SHADOW_WEEKS_NEEDED = 4;

export async function readShadowSummary(season: number): Promise<ShadowSummary> {
  const db = await admin();
  const { data } = await db
    .from("projection_accuracy_runs")
    .select("week, source, sample_size, mae, rmse, hit_rate_3, avg_bias, partial")
    .eq("season", season)
    .in("source", Object.values(SOURCE))
    .order("week", { ascending: true });
  const byWeek = new Map<number, Partial<Record<ShadowSide, Grade>> & { partial?: boolean }>();
  const sideOf = new Map(Object.entries(SOURCE).map(([side, source]) => [source, side as ShadowSide]));
  for (const r of (data ?? []) as Array<Record<string, unknown>>) {
    const side = sideOf.get(String(r["source"]));
    if (!side) continue;
    const w = byWeek.get(Number(r["week"])) ?? {};
    w[side] = { sampleSize: Number(r["sample_size"]), mae: Number(r["mae"]), rmse: Number(r["rmse"]), hitRate3: Number(r["hit_rate_3"]), avgBias: Number(r["avg_bias"]) };
    w.partial = Boolean(r["partial"]);
    byWeek.set(Number(r["week"]), w);
  }
  const keys = [...byWeek.keys()].map((w) => KEY(season, w));
  const replayOf = new Map<number, boolean>();
  if (keys.length) {
    const { data: flags } = await db.from("lab_cache").select("key, replay:payload->replay").in("key", keys);
    for (const f of (flags ?? []) as Array<{ key: string; replay: unknown }>) replayOf.set(Number(f.key.split(":").pop()), f.replay === true || f.replay === "true");
  }
  const weeks: ShadowSummary["weeks"] = [];
  for (const [week, w] of [...byWeek.entries()].sort((a, b) => a[0] - b[0])) {
    if (!w.shadow || !w.app || !w.sleeper) continue;
    weeks.push({ week, replay: replayOf.get(week) ?? false, partial: Boolean(w.partial), sampleSize: w.shadow.sampleSize, shadow: w.shadow, app: w.app, sleeper: w.sleeper });
  }
  const done = weeks.filter((w) => !w.partial);
  const liveWeeks = done.filter((w) => !w.replay);
  const pool = liveWeeks.length ? liveWeeks : done;
  let totals: ShadowSummary["totals"] = null;
  if (pool.length) {
    const line = (side: ShadowSide) => {
      const n = pool.reduce((s, w) => s + w[side].sampleSize, 0) || 1;
      const avg = (k: "mae" | "hitRate3" | "avgBias", places: number) => Math.round((pool.reduce((s, w) => s + w[side][k] * w[side].sampleSize, 0) / n) * 10 ** places) / 10 ** places;
      return { mae: avg("mae", 2), hitRate3: avg("hitRate3", 1), avgBias: avg("avgBias", 2) };
    };
    totals = { shadow: line("shadow"), app: line("app"), sleeper: line("sleeper"), weeks: pool.length, liveOnly: liveWeeks.length > 0 };
  }
  const streak = shadowStreak(weeks.map((w) => ({ week: w.week, replay: w.replay, partial: w.partial, shadow: w.shadow.mae, app: w.app.mae })));
  return { season, weeks, totals, streak, need: SHADOW_WEEKS_NEEDED };
}
