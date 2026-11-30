/**
 * The shadow model: our projection with Sleeper's weekly number switched off (pure, tested).
 *
 * Why (Nov 30, 2026, Cory: "get off using Sleeper as a crutch"): the live projection is 70–95%
 * Sleeper's weekly number when it has one. Before turning that down we need to know how good the
 * model is on its own, so every rebuild also runs this version, saves it beside the real one and
 * the accuracy check grades both on the same players. It never reaches a screen a member sees.
 *
 * What changes against the live model:
 *  - no weekly anchor (anchorPoints = null), so matchup, script, weather and usage carry the number;
 *  - the starting point is the player's own season average once he has four games (before that the
 *    preseason season-long number, the one outside input left);
 *  - the role comes from who has actually been getting the work, not from "Sleeper projected him".
 */

/** Games a player needs before his own average replaces the preseason number as the starting point. */
export const OWN_PRIOR_GAMES = 4;

export function ownPrior(preseasonPerGame: number, gamePoints: number[]): number {
  const games = gamePoints.filter((n) => Number.isFinite(n));
  if (games.length < OWN_PRIOR_GAMES) return Math.max(0, preseasonPerGame);
  return Math.max(0, games.reduce((a, b) => a + b, 0) / games.length);
}

/** Share of a position's work by rank on the team, for players who haven't been on the field lately. */
const LADDER: Record<string, number[]> = {
  QB: [1, 0.06, 0.02],
  RB: [1, 0.85, 0.5, 0.25, 0.12],
  WR: [1, 0.95, 0.85, 0.55, 0.3, 0.15],
  TE: [1, 0.55, 0.25, 0.12],
  K: [1, 0.05],
  DEF: [1, 0.05],
};

/**
 * How much of his usual game to expect, 0–1. A player who has been playing keeps his own recent
 * stat line (it already is his role); one who hasn't is placed by where he ranks in his team's
 * recent work. Quarterbacks: the starter plays, everyone else barely does.
 */
export function ownRole(input: {
  position: string;
  /** 1 = most recent work at his position on his team. */
  usageRank: number;
  /** Games he played in the recent window. */
  playedRecent: number;
  /** Weeks in the recent window (0 early in the season). */
  recentWeeks: number;
  qbStarter?: boolean;
}): number {
  if (input.qbStarter) return 1;
  const ladder = LADDER[input.position] ?? [1, 0.6, 0.3, 0.15];
  const depth = ladder[Math.min(Math.max(1, input.usageRank), ladder.length) - 1] ?? 0.08;
  if (input.recentWeeks <= 0) return depth;
  const rate = Math.min(1, Math.max(0, input.playedRecent / input.recentWeeks));
  const seen = 0.35 + 0.65 * rate;
  if (input.position === "QB") return depth * seen;
  return rate >= 0.66 ? seen : depth * seen;
}

/** Rank players inside each team + position by recent work (ties: the larger tiebreak first). */
export function usageRanks(players: Array<{ id: string; unit: string; usage: number; tiebreak: number }>): Map<string, number> {
  const byUnit = new Map<string, typeof players>();
  for (const p of players) (byUnit.get(p.unit) ?? byUnit.set(p.unit, []).get(p.unit)!).push(p);
  const out = new Map<string, number>();
  for (const list of byUnit.values()) {
    [...list].sort((a, b) => b.usage - a.usage || b.tiebreak - a.tiebreak).forEach((p, i) => out.set(p.id, i + 1));
  }
  return out;
}

export interface OwnInputs { prior: number; role: number; /** The shadow's starting quarterback for his team. */ starter?: boolean }

/** The same week's inputs with the outside weekly number taken out. Players without `own` are left as they are. */
export function shadowPlayers<T extends { priorPoints: number; anchorPoints: number | null; role: number; own?: OwnInputs | undefined }>(players: T[]): T[] {
  return players.map((p) => (p.own ? { ...p, priorPoints: p.own.prior, anchorPoints: null, role: p.own.role } : { ...p, anchorPoints: null }));
}

/* ------------------------------------------------------------------ saving */

export interface ShadowWeek {
  season: number;
  week: number;
  builtAt: string;
  /** True when the week was rebuilt after the fact (rougher: it knows who ended up playing). */
  replay: boolean;
  /** player id → PPR points. */
  rows: Record<string, number>;
  /** player id → team, so a started game's numbers can be kept as they were at kickoff. */
  teams: Record<string, string>;
}

/**
 * Fold a fresh run into the saved week. A team whose game has kicked off keeps the numbers it had
 * at kickoff: a projection changed after the game started isn't a projection any more.
 */
export function mergeShadow(
  saved: ShadowWeek | null,
  fresh: Array<{ playerId: string; team: string; points: number }>,
  started: Set<string>,
  meta: { season: number; week: number; builtAt: string; replay?: boolean },
): ShadowWeek {
  const rows: Record<string, number> = {};
  const teams: Record<string, string> = {};
  const savedTeams = new Set(saved ? Object.values(saved.teams) : []);
  if (saved) {
    for (const [id, team] of Object.entries(saved.teams)) {
      if (!started.has(team)) continue;
      rows[id] = saved.rows[id] ?? 0;
      teams[id] = team;
    }
  }
  for (const r of fresh) {
    if (started.has(r.team) && savedTeams.has(r.team)) continue;
    rows[r.playerId] = Math.round(r.points * 100) / 100;
    teams[r.playerId] = r.team;
  }
  return { season: meta.season, week: meta.week, builtAt: meta.builtAt, replay: Boolean(meta.replay), rows, teams };
}

/* ----------------------------------------------------------------- grading */

export interface Grade { sampleSize: number; mae: number; rmse: number; hitRate3: number; avgBias: number }
export type ShadowSide = "v2" | "shadow" | "app" | "sleeper";
export const SHADOW_SIDES: ShadowSide[] = ["v2", "shadow", "app", "sleeper"];

const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

function grade(pairs: Array<{ projected: number; actual: number }>): Grade | null {
  if (!pairs.length) return null;
  let abs = 0, sq = 0, hit = 0, bias = 0;
  for (const p of pairs) {
    const d = p.projected - p.actual;
    abs += Math.abs(d);
    sq += d * d;
    bias += d;
    if (Math.abs(d) <= 3) hit += 1;
  }
  const n = pairs.length;
  return { sampleSize: n, mae: round(abs / n), rmse: round(Math.sqrt(sq / n)), hitRate3: round((hit / n) * 100, 1), avgBias: round(bias / n) };
}

/**
 * Grade every source on exactly the same players: everyone all of them projected, who has a real
 * result, and whom at least one saw as startable (5+). Sources: version 2 (team-down), version 1
 * (the first shadow), the live model and Sleeper.
 */
export function gradeSides<K extends string>(sources: Record<K, Map<string, number>>, actual: Map<string, number>, floor = 5): Record<K, Grade> | null {
  const keys = Object.keys(sources) as K[];
  const pairs = Object.fromEntries(keys.map((k) => [k, [] as Array<{ projected: number; actual: number }>])) as Record<K, Array<{ projected: number; actual: number }>>;
  for (const [id, real] of actual) {
    const vals = keys.map((k) => sources[k].get(id));
    if (vals.some((v) => v === undefined)) continue;
    if (Math.max(...(vals as number[])) < floor) continue;
    keys.forEach((k, i) => pairs[k].push({ projected: vals[i] as number, actual: real }));
  }
  const out = {} as Record<K, Grade>;
  for (const k of keys) {
    const g = grade(pairs[k]);
    if (!g) return null;
    out[k] = g;
  }
  return out;
}

/** The first shadow, the live model and Sleeper on the same players (kept for the three-way view). */
export function gradeThree(shadow: Map<string, number>, app: Map<string, number>, sleeper: Map<string, number>, actual: Map<string, number>, floor = 5) {
  return gradeSides({ shadow, app, sleeper }, actual, floor);
}

/**
 * Is the shadow ready to take over from Sleeper at this position group? Ready = at least `need`
 * finished, live-saved weeks in a row (newest first) where its average miss was no worse than the
 * live model's plus `slack` points.
 */
export function shadowStreak(weeks: Array<{ week: number; replay: boolean; partial: boolean; shadow: number; app: number }>, slack = 0.1): number {
  let streak = 0;
  for (const w of [...weeks].sort((a, b) => b.week - a.week)) {
    if (w.partial) continue;
    if (w.replay) break;
    if (w.shadow <= w.app + slack) streak += 1;
    else break;
  }
  return streak;
}

/* ------------------------------------------------- version 2 diagnostics */

/** The same players gradeSides uses, graded per position, for finding where a model misses. */
export function gradeByPosition<K extends string>(
  sources: Record<K, Map<string, number>>,
  actual: Map<string, number>,
  positionOf: Map<string, string>,
  floor = 5,
): Record<string, Record<K, Grade>> {
  const keys = Object.keys(sources) as K[];
  const byPos = new Map<string, Record<K, Array<{ projected: number; actual: number }>>>();
  for (const [id, real] of actual) {
    const vals = keys.map((k) => sources[k].get(id));
    if (vals.some((v) => v === undefined)) continue;
    if (Math.max(...(vals as number[])) < floor) continue;
    const pos = positionOf.get(id);
    if (!pos) continue;
    const bucket = byPos.get(pos) ?? byPos.set(pos, Object.fromEntries(keys.map((k) => [k, []])) as unknown as Record<K, Array<{ projected: number; actual: number }>>).get(pos)!;
    keys.forEach((k, i) => bucket[k].push({ projected: vals[i] as number, actual: real }));
  }
  const out: Record<string, Record<K, Grade>> = {};
  for (const [pos, bucket] of byPos) {
    const g = Object.fromEntries(keys.map((k) => [k, grade(bucket[k])])) as Record<K, Grade | null>;
    if (keys.every((k) => g[k])) out[pos] = g as Record<K, Grade>;
  }
  return out;
}

export interface Miss { id: string; projected: number; actual: number; other: number | null }

/** One model's biggest misses on the graded players, with another source's number beside it. */
export function biggestMisses(proj: Map<string, number>, actual: Map<string, number>, other: Map<string, number>, count = 8, floor = 5): Miss[] {
  const out: Miss[] = [];
  for (const [id, real] of actual) {
    const p = proj.get(id);
    if (p === undefined) continue;
    const o = other.get(id) ?? null;
    if (Math.max(p, o ?? 0) < floor) continue;
    out.push({ id, projected: round(p), actual: round(real), other: o === null ? null : round(o) });
  }
  return out.sort((a, b) => Math.abs(b.projected - b.actual) - Math.abs(a.projected - a.actual)).slice(0, count);
}

export interface TdCalibration { stretch: number; bias: number; n: number }
/** Graded pairs a position needs before its correction counts in full (fewer: shrunk toward none). */
export const TD_CAL_FULL = 150;

/**
 * Version 2's learned correction for one position, fitted on EARLIER finished weeks only (never the
 * week it is applied to): the straight line from its raw number to what players actually scored,
 * the same stretch-and-shift the live model learns. Kept in a narrow band and shrunk toward no
 * correction on a small sample, so a few odd weeks can't swing it.
 */
export function fitTdCalibration(pairs: Array<{ projected: number; actual: number }>, pivot = 8): TdCalibration {
  const use = pairs.filter((p) => p.projected >= 3 && Number.isFinite(p.actual));
  const n = use.length;
  if (n < 30) return { stretch: 1, bias: 0, n };
  const mx = use.reduce((s, p) => s + p.projected, 0) / n;
  const my = use.reduce((s, p) => s + p.actual, 0) / n;
  let num = 0, den = 0;
  for (const p of use) { num += (p.projected - mx) * (p.actual - my); den += (p.projected - mx) ** 2; }
  const slope = den > 0 ? num / den : 1;
  const trust = n / (n + TD_CAL_FULL);
  const stretch = 1 + (Math.min(1.3, Math.max(0.85, slope)) - 1) * trust;
  // Shift at the pivot so that, with this stretch, the average comes out right.
  const shift = my - (pivot + stretch * (mx - pivot));
  const bias = Math.min(3, Math.max(-3, shift * trust));
  return { stretch: round(stretch), bias: round(bias), n };
}
