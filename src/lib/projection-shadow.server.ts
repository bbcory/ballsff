/**
 * Shadow model storage and grading (rules in projection-shadow.ts). One saved copy per week in
 * lab_cache (`proj-shadow:v1:<season>:<week>`), written by every projection rebuild; grades go in
 * projection_accuracy_runs under their own sources ("shadow:own" / "shadow:app" / "shadow:sleeper",
 * all three on the same players) so the members' accuracy page, which reads app / sleeper / espn,
 * never shows them. Site admin only.
 */
import { biggestMisses, fitTdCalibration, gradeByPosition, gradeSides, mergeShadow, shadowStreak, SHADOW_SIDES, type Grade, type Miss, type ShadowSide, type ShadowWeek, type TdCalibration } from "./projection-shadow";
import { TOPDOWN_VERSION } from "./projection-topdown";
import { applyCeiling, dataGate, jumpCheck, marketGap, trimFlags, type GuardFlag } from "./projection-guards";

type Db = any;

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

const KEY = (season: number, week: number) => `proj-shadow:v1:${season}:${week}`;
const KEY2 = (season: number, week: number) => `proj-shadow2:v1:${season}:${week}`;
/** Per-week breakdown (by position, biggest misses) written when a week is graded. */
const DIAG = (season: number, week: number) => `proj-shadow-diag:v1:${season}:${week}`;
/** What happened to each week on the last comparison run (rebuilt, waiting, failed and why). */
const STATUS = (season: number) => `proj-shadow-status:v1:${season}`;
/** Weeks before this have too few games behind them to say anything about a model. */
export const SHADOW_FROM_WEEK = 4;
const SKILL_POS = ["QB", "RB", "WR", "TE"];
/** All four graded on the same players. (The first build wrote three-way "shadow:*" rows; those are no longer read.) */
const SOURCE: Record<ShadowSide, string> = { v2: "cmp:v2", shadow: "cmp:v1", app: "cmp:app", sleeper: "cmp:sleeper" };

/** Version 2's saved week: the numbers plus what each rests on and every safeguard that fired. */
export interface TopDownWeek extends ShadowWeek {
  sigs: Record<string, string>;
  flags: GuardFlag[];
  /** Why the last rebuild was refused, when it was. */
  gate: string | null;
  /** Model version that built it (TOPDOWN_VERSION); a replay from an older one is rebuilt before grading. */
  version: string | null;
  /** Each player's number before the learned correction, and his position (for the next fit and the breakdown). */
  raw: Record<string, number>;
  pos: Record<string, string>;
  /** The correction that was applied, by position. */
  cal: Record<string, TdCalibration>;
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
  return p && p.rows && p.teams ? { ...p, sigs: p.sigs ?? {}, flags: p.flags ?? [], gate: p.gate ?? null, version: p.version ?? null, raw: p.raw ?? {}, pos: p.pos ?? {}, cal: p.cal ?? {} } : null;
}

export interface TopDownSave {
  rows: Array<{ playerId: string; team: string; position: string; points: number; raw: number; sig: string; shareScale: number }>;
  /** The learned correction applied to these rows. */
  cal: Record<string, TdCalibration>;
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
  const raw: Record<string, number> = {};
  const pos: Record<string, string> = {};
  for (const r of guarded) {
    if (merged.teams[r.playerId] !== r.team) continue;
    const frozen = input.started.has(r.team) && saved?.raw[r.playerId] !== undefined;
    raw[r.playerId] = frozen ? saved!.raw[r.playerId]! : Math.round(r.raw * 100) / 100;
    pos[r.playerId] = r.position;
  }
  const payload: TopDownWeek = { ...merged, sigs, flags: trimFlags([...flags, ...kept]), gate: gate.ok ? null : gate.reason, version: TOPDOWN_VERSION, raw, pos, cal: input.cal };
  const { error } = await db.from("lab_cache").upsert({ key: KEY2(season, week), payload, built_at: now }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

/** A finished week's version 2, rebuilt after the fact (no safeguards: there is nothing saved to compare with). */
async function saveTopDownReplay(season: number, week: number, rows: Array<{ playerId: string; team: string; position: string; points: number; raw: number }>, cal: Record<string, TdCalibration>): Promise<void> {
  const db = await admin();
  const saved = await readTopDown(season, week);
  if (saved && !saved.replay) return;
  const now = new Date().toISOString();
  const raw: Record<string, number> = {};
  const pos: Record<string, string> = {};
  for (const r of rows) { raw[r.playerId] = Math.round(r.raw * 100) / 100; pos[r.playerId] = r.position; }
  const payload: TopDownWeek = { ...mergeShadow(null, rows, new Set(), { season, week, builtAt: now, replay: true }), sigs: {}, flags: [], gate: null, version: TOPDOWN_VERSION, raw, pos, cal };
  const { error } = await db.from("lab_cache").upsert({ key: KEY2(season, week), payload, built_at: now }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

/** A saved week of version 2 that was built by an older version of the maths. Live-saved weeks are never rebuilt. */
const staleReplay = (w: TopDownWeek | null) => Boolean(w && w.replay && w.version !== TOPDOWN_VERSION);

/**
 * Version 2's learned correction for `week`, by position: fitted on up to the six finished weeks
 * before it that this version built, from its raw numbers to what players scored. Never looks at
 * `week` itself.
 */
export async function topDownCalibration(season: number, week: number): Promise<Record<string, TdCalibration>> {
  const db = await admin();
  const from = Math.max(SHADOW_FROM_WEEK, week - 6);
  if (from >= week) return {};
  const { data: games } = await db.from("nfl_games").select("week, status").eq("season", season).gte("week", from).lt("week", week);
  const open = new Set(((games ?? []) as Array<{ week: number; status: string }>).filter((g) => String(g.status) !== "post").map((g) => Number(g.week)));
  const pairs: Record<string, Array<{ projected: number; actual: number }>> = {};
  for (let w = from; w < week; w += 1) {
    if (open.has(w)) continue;
    const saved = await readTopDown(season, w);
    if (!saved || saved.version !== TOPDOWN_VERSION || !Object.keys(saved.raw).length) continue;
    const { actual } = await weekNumbers(db, season, w);
    for (const [id, raw] of Object.entries(saved.raw)) {
      const pos = saved.pos[id];
      const real = actual.get(id);
      if (!pos || !SKILL_POS.includes(pos) || real === undefined) continue;
      (pairs[pos] ??= []).push({ projected: raw, actual: real });
    }
  }
  const out: Record<string, TdCalibration> = {};
  for (const pos of SKILL_POS) out[pos] = fitTdCalibration(pairs[pos] ?? []);
  return out;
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
export interface WeekStatus { state: "graded" | "waiting" | "failed"; detail?: string; at: string }

export async function gradeShadow(season: number, weeks: number[], unfinished: Set<number>): Promise<{ graded: number[]; replayed: number[] }> {
  const db = await admin();
  const graded: number[] = [];
  const replayed: number[] = [];
  let replaysLeft = REPLAYS_PER_RUN;
  const out: Array<Record<string, unknown>> = [];
  const status: Record<string, WeekStatus> = {};
  const now = () => new Date().toISOString();
  // Oldest first: each rebuilt week's learned correction is fitted on the weeks before it.
  for (const week of [...weeks].filter((w) => w >= SHADOW_FROM_WEEK).sort((a, b) => a - b)) {
    let [shadow, v2] = await Promise.all([readShadow(season, week), readTopDown(season, week)]);
    const needs = !shadow || !v2 || staleReplay(v2);
    if (needs && !unfinished.has(week)) {
      if (replaysLeft <= 0) { status[week] = { state: "waiting", at: now() }; continue; }
      replaysLeft -= 1;
      try {
        const cal = await topDownCalibration(season, week);
        const rows = await (await import("./projection.server")).replayShadowRows(season, week, cal);
        await saveShadow(season, week, rows.v1, new Set(), true);
        await saveTopDownReplay(season, week, rows.v2, cal);
        [shadow, v2] = await Promise.all([readShadow(season, week), readTopDown(season, week)]);
        if (shadow && v2) replayed.push(week);
      } catch (err) {
        console.error("[shadow] replay failed", week, err);
        status[week] = { state: "failed", detail: err instanceof Error ? err.message.slice(0, 160) : "Rebuild failed", at: now() };
        continue;
      }
    }
    if (!shadow || !v2 || staleReplay(v2)) { status[week] ??= { state: "waiting", at: now() }; continue; }
    const { app, sleeper, actual } = await weekNumbers(db, season, week);
    const sides = { v2: new Map(Object.entries(v2.rows)), shadow: new Map(Object.entries(shadow.rows)), app, sleeper };
    const grades = gradeSides(sides, actual);
    if (!grades) {
      const missing = (Object.entries(sides) as Array<[string, Map<string, number>]>).filter(([, m]) => !m.size).map(([k]) => k);
      status[week] = { state: "failed", detail: missing.length ? `No numbers saved for: ${missing.join(", ")}` : "No players to grade", at: now() };
      continue;
    }
    graded.push(week);
    status[week] = { state: "graded", at: now() };
    for (const side of SHADOW_SIDES) {
      const g = grades[side];
      out.push({
        season, week, source: SOURCE[side], sample_size: g.sampleSize, mae: g.mae, rmse: g.rmse,
        hit_rate_3: g.hitRate3, avg_bias: g.avgBias, partial: unfinished.has(week), computed_at: new Date().toISOString(),
      });
    }
    // Where it misses: by position, and its biggest misses beside Sleeper's number.
    const positionOf = new Map(Object.entries(v2.pos));
    const diag = { week, partial: unfinished.has(week), byPosition: gradeByPosition(sides, actual, positionOf), misses: biggestMisses(sides.v2, actual, sleeper), cal: v2.cal };
    await db.from("lab_cache").upsert({ key: DIAG(season, week), payload: diag, built_at: now() }, { onConflict: "key" });
  }
  if (out.length) {
    const { error } = await db.from("projection_accuracy_runs").upsert(out, { onConflict: "season,week,source" });
    if (error) throw new Error(error.message);
  }
  await db.from("lab_cache").upsert({ key: STATUS(season), payload: status, built_at: now() }, { onConflict: "key" });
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
  /** Version 2 against the others by position, over the same weeks as the season line. */
  byPosition: Array<{ position: string; sampleSize: number } & Record<ShadowSide, { mae: number; avgBias: number }>>;
  /** Version 2's biggest misses in the newest graded week. */
  misses: { week: number; rows: Array<Miss & { name: string; position: string; team: string }> } | null;
  /** The learned correction on the newest saved week, by position. */
  cal: Record<string, TdCalibration>;
  /** Model version now running, and what the last run left undone. */
  version: string;
  waiting: number[];
  failed: Array<{ week: number; detail: string }>;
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
  const staleWeek = new Set<number>();
  let newestCal: Record<string, TdCalibration> = {};
  for (const week of [...byWeek.keys()].sort((a, b) => a - b)) {
    const saved = await readTopDown(season, week);
    replayOf.set(week, Boolean(saved?.replay));
    // Graded on older maths and not rebuilt yet: left out so the line is one version.
    if (staleReplay(saved)) staleWeek.add(week);
    else if (saved && Object.keys(saved.cal).length) newestCal = saved.cal;
  }
  const weeks: ShadowSummary["weeks"] = [];
  for (const [week, w] of [...byWeek.entries()].sort((a, b) => a[0] - b[0])) {
    if (!w.v2 || !w.shadow || !w.app || !w.sleeper || week < SHADOW_FROM_WEEK || staleWeek.has(week)) continue;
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
  // By position over the same weeks as the season line.
  const byPosition: ShadowSummary["byPosition"] = [];
  let misses: ShadowSummary["misses"] = null;
  {
    const acc = new Map<string, { n: number } & Record<ShadowSide, { mae: number; bias: number }>>();
    for (const w of pool) {
      const { data: d } = await db.from("lab_cache").select("payload").eq("key", DIAG(season, w.week)).maybeSingle();
      const diag = d?.payload as { byPosition?: Record<string, Record<ShadowSide, Grade>> } | undefined;
      for (const [pos, g] of Object.entries(diag?.byPosition ?? {})) {
        const n = g.v2?.sampleSize ?? 0;
        if (!n) continue;
        const a = acc.get(pos) ?? { n: 0, v2: { mae: 0, bias: 0 }, shadow: { mae: 0, bias: 0 }, app: { mae: 0, bias: 0 }, sleeper: { mae: 0, bias: 0 } };
        a.n += n;
        for (const side of SHADOW_SIDES) { a[side].mae += (g[side]?.mae ?? 0) * n; a[side].bias += (g[side]?.avgBias ?? 0) * n; }
        acc.set(pos, a);
      }
    }
    const order = ["QB", "RB", "WR", "TE", "K", "DEF"];
    for (const [pos, a] of [...acc.entries()].sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0]))) {
      const line = (side: ShadowSide) => ({ mae: Math.round((a[side].mae / a.n) * 100) / 100, avgBias: Math.round((a[side].bias / a.n) * 100) / 100 });
      byPosition.push({ position: pos, sampleSize: a.n, v2: line("v2"), shadow: line("shadow"), app: line("app"), sleeper: line("sleeper") });
    }
    const newest = [...weeks].reverse().find((w) => !w.partial) ?? weeks[weeks.length - 1];
    if (newest) {
      const { data: d } = await db.from("lab_cache").select("payload").eq("key", DIAG(season, newest.week)).maybeSingle();
      const list = ((d?.payload as { misses?: Miss[] } | undefined)?.misses ?? []);
      const who = new Map<string, { name: string; position: string; team: string }>();
      if (list.length) {
        const { data: ps } = await db.from("nfl_players").select("id, full_name, position, nfl_team").in("id", list.map((m) => m.id));
        for (const p of (ps ?? []) as Array<{ id: string; full_name: string | null; position: string | null; nfl_team: string | null }>) who.set(p.id, { name: p.full_name ?? "Player", position: p.position ?? "", team: p.nfl_team ?? "" });
      }
      misses = { week: newest.week, rows: list.map((m) => ({ ...m, ...(who.get(m.id) ?? { name: "Player", position: "", team: "" }) })) };
    }
  }
  const { data: st } = await db.from("lab_cache").select("payload").eq("key", STATUS(season)).maybeSingle();
  const status = (st?.payload ?? {}) as Record<string, WeekStatus>;
  const waiting = Object.entries(status).filter(([, v]) => v.state === "waiting").map(([w]) => Number(w)).sort((a, b) => a - b);
  const failed = Object.entries(status).filter(([, v]) => v.state === "failed").map(([w, v]) => ({ week: Number(w), detail: v.detail ?? "Failed" })).sort((a, b) => a.week - b.week);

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
  return { season, weeks, totals, streak, need: SHADOW_WEEKS_NEEDED, watch, byPosition, misses, cal: newestCal, version: TOPDOWN_VERSION, waiting, failed };
}
