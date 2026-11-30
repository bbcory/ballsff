/**
 * Shadow model storage and grading (rules in projection-shadow.ts). One saved copy per week in
 * lab_cache (`proj-shadow:v1:<season>:<week>`), written by every projection rebuild; grades go in
 * projection_accuracy_runs under their own sources ("shadow:own" / "shadow:app" / "shadow:sleeper",
 * all three on the same players) so the members' accuracy page, which reads app / sleeper / espn,
 * never shows them. Site admin only.
 */
import { gradeSides, mergeShadow, shadowStreak, SHADOW_SIDES, type Grade, type ShadowSide, type ShadowWeek } from "./projection-shadow";
import { applyCeiling, dataGate, jumpCheck, marketGap, trimFlags, type GuardFlag } from "./projection-guards";

type Db = any;

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

const KEY = (season: number, week: number) => `proj-shadow:v1:${season}:${week}`;
const KEY2 = (season: number, week: number) => `proj-shadow2:v1:${season}:${week}`;
/** All four graded on the same players. (The first build wrote three-way "shadow:*" rows; those are no longer read.) */
const SOURCE: Record<ShadowSide, string> = { v2: "cmp:v2", shadow: "cmp:v1", app: "cmp:app", sleeper: "cmp:sleeper" };

/** Version 2's saved week: the numbers plus what each rests on and every safeguard that fired. */
export interface TopDownWeek extends ShadowWeek {
  sigs: Record<string, string>;
  flags: GuardFlag[];
  /** Why the last rebuild was refused, when it was. */
  gate: string | null;
}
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

export async function readTopDown(season: number, week: number): Promise<TopDownWeek | null> {
  const db = await admin();
  const { data } = await db.from("lab_cache").select("payload").eq("key", KEY2(season, week)).maybeSingle();
  const p = data?.payload as TopDownWeek | undefined;
  return p && p.rows && p.teams ? { ...p, sigs: p.sigs ?? {}, flags: p.flags ?? [], gate: p.gate ?? null } : null;
}

export interface TopDownSave {
  rows: Array<{ playerId: string; team: string; position: string; points: number; sig: string; shareScale: number }>;
  /** Each player's game-by-game points this season, for the ceiling. */
  gamePoints: Map<string, number[]>;
  /** The outside weekly number, for the tripwire only. */
  market: Map<string, number>;
  /** Teams with at least one player line from last week. */
  teamsWithStats: Set<string>;
  started: Set<string>;
}

/**
 * Save a version 2 run through its safeguards: refuse it on missing stats (the previous numbers
 * stand), cap anyone far above what he has shown, damp a big move with nothing behind it, and
 * flag large disagreements with the outside number. Every flag is kept for the admin watch list.
 */
export async function saveTopDown(season: number, week: number, input: TopDownSave): Promise<void> {
  if (!input.rows.length) return;
  const db = await admin();
  const saved = await readTopDown(season, week);
  const now = new Date().toISOString();

  let finalTeams: string[] = [];
  if (week > 1) {
    const { data } = await db.from("nfl_games").select("home_team, away_team, status").eq("season", season).eq("week", week - 1);
    finalTeams = ((data ?? []) as Array<{ home_team: string; away_team: string; status: string }>).filter((g) => String(g.status) === "post").flatMap((g) => [g.home_team, g.away_team]);
  }
  const live = input.rows.filter((r) => r.points > 0).length;
  const gate = dataGate({ finalTeams, teamsWithStats: input.teamsWithStats, players: finalTeams.length >= 8 ? live : Math.max(live, 50), previousPlayers: saved && !saved.replay ? Object.values(saved.rows).filter((v) => v > 0).length : null });
  if (!gate.ok && saved) {
    // Keep what we had; just record that a rebuild was refused and why.
    const flags = trimFlags([{ id: "", kind: "gate", detail: gate.reason ?? "Rebuild refused" }, ...saved.flags.filter((f) => f.kind !== "gate")]);
    await db.from("lab_cache").upsert({ key: KEY2(season, week), payload: { ...saved, flags, gate: gate.reason }, built_at: now }, { onConflict: "key" });
    return;
  }

  const flags: GuardFlag[] = gate.ok ? [] : [{ id: "", kind: "gate", detail: `${gate.reason ?? "Data looked incomplete"} (no earlier numbers to keep, so these were saved)` }];
  const guarded = input.rows.map((r) => {
    if (input.started.has(r.team)) return r; // frozen below; nothing to check
    const games = input.gamePoints.get(r.playerId) ?? [];
    const cap = applyCeiling({ id: r.playerId, position: r.position, points: r.points }, games, r.shareScale >= 1.2);
    if (cap.flag) flags.push(cap.flag);
    const prev = saved && !saved.replay && saved.rows[r.playerId] !== undefined ? { points: saved.rows[r.playerId]!, sig: saved.sigs[r.playerId] ?? "" } : undefined;
    const jump = r.sig ? jumpCheck(r.playerId, prev, { points: cap.points, sig: r.sig }) : { points: cap.points, flag: null };
    if (jump.flag) flags.push(jump.flag);
    const market = input.market.get(r.playerId);
    if (marketGap(jump.points, market)) {
      flags.push({ id: r.playerId, kind: "market", detail: `Ours ${Math.round(jump.points * 10) / 10}, Sleeper ${Math.round((market ?? 0) * 10) / 10}`, ours: Math.round(jump.points * 10) / 10, other: Math.round((market ?? 0) * 10) / 10 });
    }
    return { ...r, points: jump.points };
  });

  const merged = mergeShadow(saved && !saved.replay ? saved : null, guarded, input.started, { season, week, builtAt: now });
  const sigs: Record<string, string> = {};
  for (const r of guarded) if (merged.teams[r.playerId] === r.team) sigs[r.playerId] = input.started.has(r.team) && saved?.sigs[r.playerId] !== undefined ? saved.sigs[r.playerId]! : r.sig;
  // A started team's flags are part of its frozen numbers.
  const kept = (saved?.flags ?? []).filter((f) => f.id && input.started.has(saved!.teams[f.id] ?? ""));
  const payload: TopDownWeek = { ...merged, sigs, flags: trimFlags([...flags, ...kept]), gate: gate.ok ? null : gate.reason };
  const { error } = await db.from("lab_cache").upsert({ key: KEY2(season, week), payload, built_at: now }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

/** A finished week's version 2, rebuilt after the fact (no safeguards: there is nothing saved to compare with). */
async function saveTopDownReplay(season: number, week: number, rows: Array<{ playerId: string; team: string; points: number }>): Promise<void> {
  const db = await admin();
  const saved = await readTopDown(season, week);
  if (saved && !saved.replay) return;
  const now = new Date().toISOString();
  const payload: TopDownWeek = { ...mergeShadow(null, rows, new Set(), { season, week, builtAt: now, replay: true }), sigs: {}, flags: [], gate: null };
  await db.from("lab_cache").upsert({ key: KEY2(season, week), payload, built_at: now }, { onConflict: "key" });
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
    let [shadow, v2] = await Promise.all([readShadow(season, week), readTopDown(season, week)]);
    if ((!shadow || !v2) && replaysLeft > 0 && !unfinished.has(week)) {
      replaysLeft -= 1;
      try {
        const rows = await (await import("./projection.server")).replayShadowRows(season, week);
        await saveShadow(season, week, rows.v1, new Set(), true);
        await saveTopDownReplay(season, week, rows.v2);
        [shadow, v2] = await Promise.all([readShadow(season, week), readTopDown(season, week)]);
        if (shadow && v2) replayed.push(week);
      } catch (err) {
        console.error("[shadow] replay failed", week, err);
      }
    }
    if (!shadow || !v2) continue;
    const { app, sleeper, actual } = await weekNumbers(db, season, week);
    const grades = gradeSides({ v2: new Map(Object.entries(v2.rows)), shadow: new Map(Object.entries(shadow.rows)), app, sleeper }, actual);
    if (!grades) continue;
    graded.push(week);
    for (const side of SHADOW_SIDES) {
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
  /** Finished live-saved weeks in a row (newest first) where version 2 missed by no more than the live model. */
  streak: number;
  /** Weeks in a row needed before turning the outside number down. */
  need: number;
  /** Safeguards that fired on the newest saved week of version 2. */
  watch: { week: number; builtAt: string; gate: string | null; flags: Array<GuardFlag & { name: string; position: string; team: string }> } | null;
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
  const replayOf = new Map<number, boolean>();
  for (const week of byWeek.keys()) replayOf.set(week, Boolean((await readTopDown(season, week))?.replay));
  const weeks: ShadowSummary["weeks"] = [];
  for (const [week, w] of [...byWeek.entries()].sort((a, b) => a[0] - b[0])) {
    if (!w.v2 || !w.shadow || !w.app || !w.sleeper) continue;
    weeks.push({ week, replay: replayOf.get(week) ?? false, partial: Boolean(w.partial), sampleSize: w.v2.sampleSize, v2: w.v2, shadow: w.shadow, app: w.app, sleeper: w.sleeper });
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
    totals = { v2: line("v2"), shadow: line("shadow"), app: line("app"), sleeper: line("sleeper"), weeks: pool.length, liveOnly: liveWeeks.length > 0 };
  }
  const streak = shadowStreak(weeks.map((w) => ({ week: w.week, replay: w.replay, partial: w.partial, shadow: w.v2.mae, app: w.app.mae })));

  // Watch list: the newest live-saved week of version 2 (this week or next).
  let watch: ShadowSummary["watch"] = null;
  const { currentWeek } = await import("./lineup.server");
  const now = await currentWeek().catch(() => null);
  if (now && now.season === season) {
    for (const week of [now.week + 1, now.week]) {
      const saved = await readTopDown(season, week);
      if (!saved || saved.replay) continue;
      const ids = [...new Set(saved.flags.map((f) => f.id).filter(Boolean))];
      const who = new Map<string, { name: string; position: string; team: string }>();
      for (let i = 0; i < ids.length; i += 300) {
        const { data: ps } = await db.from("nfl_players").select("id, full_name, position, nfl_team").in("id", ids.slice(i, i + 300));
        for (const p of (ps ?? []) as Array<{ id: string; full_name: string | null; position: string | null; nfl_team: string | null }>) who.set(p.id, { name: p.full_name ?? "Player", position: p.position ?? "", team: p.nfl_team ?? "" });
      }
      watch = { week, builtAt: saved.builtAt, gate: saved.gate, flags: saved.flags.map((f) => ({ ...f, ...(who.get(f.id) ?? { name: f.id ? "Player" : "", position: "", team: "" }) })) };
      break;
    }
  }
  return { season, weeks, totals, streak, need: SHADOW_WEEKS_NEEDED, watch };
}
