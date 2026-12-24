/**
 * Career mode — the skill pie and the body pie. Both sports.
 *
 * Every build starts by cutting two pies: what kind of player he is, and what kind of body he has. A slice decides how
 * much of what his body allows he can ever reach in that part of the game, so a big slice somewhere is a small one
 * somewhere else and nobody is great at everything. Points (math.ts) are then spent inside those limits.
 *
 * The biggest skill slice gives his MAIN ability (it charges up and switches on), the next one his SECOND ability
 * (always on), and a body slice cut big enough gives a body edge. How big the slice is sets how strong each can get.
 * A build without a pie is one made before pies existed: it keeps the rules it was made under.
 * Pure.
 */
import type { BuilderTable, CareerPlayer, Pie, Ratings, Slice, Tier } from "./contract";

/** All these functions need from a table: its two pies. */
type Cut = Pick<BuilderTable, "pies">;

export type PieKind = "skill" | "body";
/** Slices move in steps of this many percent, and never get smaller than one step. */
export const STEP = 5;
/** The biggest a slice can be: half of five slices, three fifths of four. */
export const biggest = (n: number) => (n >= 5 ? 50 : 60);

/** A slice next to an even cut: 1 = exactly its even share. */
const rel = (pct: number, n: number) => (pct * n) / 100;

/** How much of the room between his floor and his body's limit a slice opens (0…1), by its size next to an even cut. */
const OPEN: Record<PieKind, [number, number][]> = {
  skill: [[0.2, 0.18], [0.5, 0.4], [0.75, 0.53], [1, 0.64], [1.25, 0.75], [1.5, 0.86], [1.75, 0.94], [2, 0.98], [2.25, 1]],
  body: [[0.2, 0.3], [0.5, 0.5], [0.75, 0.66], [1, 0.78], [1.25, 0.86], [1.5, 0.92], [1.75, 0.96], [2, 1]],
};
export function openOf(kind: PieKind, pct: number, n: number, base = 0): number {
  const x = rel(pct, n);
  const soft = (y: number) => base + (1 - base) * y;
  const pts = OPEN[kind];
  if (x <= pts[0]![0]) return soft(pts[0]![1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    if (x <= x1) return soft(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  return 1;
}

/** The slice an attribute belongs to. */
export function sliceOf(t: Cut, k: string): { kind: PieKind; slice: Slice; n: number } | undefined {
  for (const kind of ["skill", "body"] as const) {
    const slice = t.pies[kind].find((s) => s.attrs.includes(k));
    if (slice) return { kind, slice, n: t.pies[kind].length };
  }
  return undefined;
}

/** An even cut: whole steps, the spare ones to the first slices. */
export function evenPie(t: Cut): Pie {
  const cut = (list: Slice[]) => {
    const steps = 100 / STEP;
    const each = Math.floor(steps / list.length);
    return Object.fromEntries(list.map((s, i) => [s.k, (each + (i < steps - each * list.length ? 1 : 0)) * STEP]));
  };
  return { skill: cut(t.pies.skill), body: cut(t.pies.body) };
}

/** Is this a pie this position can have: every slice there, in whole steps, inside its limits, 100 in all? */
export function pieOk(t: Cut, pie: Pie): boolean {
  return (["skill", "body"] as const).every((kind) => {
    const list = t.pies[kind];
    const cut = pie[kind];
    return Object.keys(cut).length === list.length && list.every((s) => (cut[s.k] ?? 0) >= STEP && cut[s.k]! <= biggest(list.length) && cut[s.k]! % STEP === 0) && list.reduce((n, s) => n + cut[s.k]!, 0) === 100;
  });
}

/** Moves `by` percent (one step or more) between two slices, as far as both allow. */
export function shift(t: Cut, pie: Pie, kind: PieKind, from: string, to: string, by = STEP): Pie {
  const cut = pie[kind];
  const move = Math.min(by, cut[from]! - STEP, biggest(t.pies[kind].length) - cut[to]!);
  return move <= 0 || from === to ? pie : { ...pie, [kind]: { ...cut, [from]: cut[from]! - move, [to]: cut[to]! + move } };
}
/** One step more or less for a slice. The other side of it is the slice that can best spare it (or has the least). */
export function nudge(t: Cut, pie: Pie, kind: PieKind, k: string, dir: 1 | -1): Pie {
  const cut = pie[kind];
  const max = biggest(t.pies[kind].length);
  // Taking from the middle keeps the two slices he cares about most where he put them.
  const lead = kind === "skill" ? ranked(t, pie, "skill").slice(0, 2).map((x) => x.slice.k) : [];
  const others = t.pies[kind].map((s) => s.k).filter((x) => x !== k && (dir > 0 ? cut[x]! > STEP : cut[x]! < max));
  const pick = others.sort((a, b) => (dir > 0 ? Number(lead.includes(a)) - Number(lead.includes(b)) || cut[b]! - cut[a]! : cut[a]! - cut[b]!))[0];
  return !pick ? pie : dir > 0 ? shift(t, pie, kind, pick, k) : shift(t, pie, kind, k, pick);
}

/** The slices, biggest first. Even ones: the one he put first, then the table's order. */
export function ranked(t: Cut, pie: Pie, kind: PieKind): { slice: Slice; pct: number; x: number }[] {
  const list = t.pies[kind];
  return list
    .map((slice, i) => ({ slice, pct: pie[kind][slice.k] ?? 0, x: rel(pie[kind][slice.k] ?? 0, list.length), i }))
    .sort((a, b) => b.pct - a.pct || Number(b.slice.k === pie.lead) - Number(a.slice.k === pie.lead) || a.i - b.i);
}

// ---------------------------------------------------------------- abilities

export type AbilityLevel = 0 | 1 | 2 | 3;
/** Slice size next to an even cut → level. */
const MAIN_AT = [1.55, 2.15];
const SECOND_AT = [1.15, 1.45];
const EDGE_AT = [1.35, 1.75];
const level = (x: number, at: number[]): AbilityLevel => (x >= at[1]! ? 3 : x >= at[0]! ? 2 : 1);
/** The highest rarity each level can grow to. */
const TOP: Record<AbilityLevel, Tier> = { 0: 0, 1: 2, 2: 3, 3: 5 };

export interface Held {
  slice: Slice;
  pct: number;
  level: AbilityLevel;
}
export interface PieAbilities {
  main: Held;
  second: Held;
  /** Null when the body pie is close to even. */
  edge: Held | null;
}
export function abilitiesOf(t: Cut, pie: Pie): PieAbilities {
  const s = ranked(t, pie, "skill");
  const b = ranked(t, pie, "body")[0]!;
  return {
    main: { slice: s[0]!.slice, pct: s[0]!.pct, level: level(s[0]!.x, MAIN_AT) },
    second: { slice: s[1]!.slice, pct: s[1]!.pct, level: level(s[1]!.x, SECOND_AT) },
    edge: b.x >= EDGE_AT[0]! ? { slice: b.slice, pct: b.pct, level: level(b.x, EDGE_AT) } : null,
  };
}
/** The percent a slice needs for the next level of what it gives, or null at the top. */
export function nextAt(kind: "main" | "second", h: Held, n: number): number | null {
  const at = (kind === "main" ? MAIN_AT : SECOND_AT)[h.level - 1];
  return at === undefined ? null : Math.ceil((at * 100) / n / STEP - 1e-9) * STEP;
}

const GROWN = [64, 74, 82, 89];
/** How far an ability has grown (1 Bronze … 5 Legend): with the ratings in its slice, up to what the slice's size allows. */
export function tierNow(h: Held, now: Ratings): Tier {
  const avg = h.slice.attrs.reduce((n, k) => n + (now[k] ?? 40), 0) / h.slice.attrs.length;
  return Math.min(TOP[h.level], 1 + GROWN.filter((v) => avg >= v).length) as Tier;
}
export const topTier = (h: Held): Tier => TOP[h.level];

/** What he carries into a game, or null for a player made before pies. */
export function carried(t: Cut | undefined, p: Pick<CareerPlayer, "pie" | "now">): { main: { slice: Slice; tier: Tier }; second: { slice: Slice; tier: Tier }; edge: { slice: Slice; tier: Tier } | null } | null {
  if (!t || !p.pie) return null;
  const a = abilitiesOf(t, p.pie);
  const one = (h: Held) => ({ slice: h.slice, tier: tierNow(h, p.now) });
  return { main: one(a.main), second: one(a.second), edge: a.edge ? one(a.edge) : null };
}
