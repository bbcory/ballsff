/**
 * Career mode — the skill pie and the body pie. Both sports.
 *
 * Every build picks two pies from its position's sets: what kind of player he is, and what kind of body he has. Together
 * with his position, height, weight and wingspan, a slice decides how high the attributes in it can ever go, so a big
 * slice somewhere is a small one somewhere else and nobody is great at everything. Points (math.ts) are then spent
 * inside those limits.
 *
 * The pies are also his archetype, and the archetype decides the rest: which abilities he can choose from (a MAIN one
 * that charges up and lights, a SECOND one that is always on), how many badge points he can earn in each category
 * (badge-points.ts), and which moves can ever open. A body slice cut big enough gives a body edge.
 * A build without a pie is one made before pies existed: it keeps the rules it was made under. A pie cut by hand (Dec
 * 23, 2026, for a day) works like any other.
 * Pure.
 */
import type { AnimSet, BuilderTable, CareerPlayer, Pie, Ratings, Slice, SliceAbility, Tier } from "./contract";
import { alwaysOn, takeovers, twoOf } from "./open";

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
  ability: SliceAbility;
  pct: number;
  level: AbilityLevel;
}
export type Shape = "pure" | "pair" | "even";
/** One slice far ahead (a specialist), two that lead, or close to an even cut. */
export function shapeOf(t: Cut, pie: Pie): Shape {
  const s = ranked(t, pie, "skill");
  const n = s.length;
  if (s[0]!.pct - s.at(-1)!.pct <= 10 && s[0]!.pct <= 125 / n) return "even";
  return s[1]!.pct <= 100 / n && s[0]!.pct - s[1]!.pct >= 20 ? "pure" : "pair";
}
/**
 * The abilities his archetype can choose from, the usual one first. Two slices: two from the one that counts and one
 * from the other. A specialist: everything his slice has, one of them his alone. An even build: one from every slice.
 */
export function choicesOf(t: Cut, pie: Pie): { main: Held[]; second: Held[] } {
  if (pie.open) {
    // Every one there is: his ratings say how far each has come, not his pie.
    const all = (of: (s: Slice) => (SliceAbility | undefined)[]) => ranked(t, pie, "skill").flatMap((x) => of(x.slice).filter((a): a is SliceAbility => !!a).map((ability): Held => ({ slice: x.slice, ability, pct: x.pct, level: 3 })));
    return { main: all((s) => [s.main, s.alt?.main, s.alt?.pure]), second: all((s) => [s.second, s.alt?.second]) };
  }
  const s = ranked(t, pie, "skill");
  const [a, c] = [s[0]!, s[1] ?? s[0]!];
  const main = (x: typeof a, ability: SliceAbility | undefined): Held[] => (ability ? [{ slice: x.slice, ability, pct: x.pct, level: level(x.x, MAIN_AT) }] : []);
  const second = (x: typeof a, ability: SliceAbility | undefined): Held[] => (ability ? [{ slice: x.slice, ability, pct: x.pct, level: level(x.x, SECOND_AT) }] : []);
  const shape = shapeOf(t, pie);
  if (shape === "even") return { main: s.flatMap((x) => main(x, x.slice.main)), second: [...s.slice(1), a].flatMap((x) => second(x, x.slice.second)) };
  if (shape === "pure") return { main: [...main(a, a.slice.main), ...main(a, a.slice.alt?.main), ...main(a, a.slice.alt?.pure)], second: [...second(c, c.slice.second), ...second(a, a.slice.second), ...second(a, a.slice.alt?.second)] };
  return { main: [...main(a, a.slice.main), ...main(a, a.slice.alt?.main), ...main(c, c.slice.main)], second: [...second(c, c.slice.second), ...second(c, c.slice.alt?.second), ...second(a, a.slice.second)] };
}
export interface PieAbilities {
  main: Held;
  second: Held;
  /** Null when the body pie is close to even. */
  edge: Held | null;
}
/** The ones he has: what he chose, or the usual one. */
export function abilitiesOf(t: Cut, pie: Pie): PieAbilities {
  const c = choicesOf(t, pie);
  const b = ranked(t, pie, "body")[0]!;
  return {
    main: c.main.find((h) => h.ability.id === pie.main) ?? c.main[0]!,
    second: c.second.find((h) => h.ability.id === pie.second) ?? c.second[0]!,
    edge: b.x >= EDGE_AT[0]! ? { slice: b.slice, ability: b.slice.main, pct: b.pct, level: level(b.x, EDGE_AT) } : null,
  };
}

const GROWN = [64, 74, 82, 89];
/** How far an ability has grown (1 Bronze … 5 Legend): with the ratings in its slice, up to what the slice's size allows. */
export function tierNow(h: Pick<Held, "slice" | "level">, now: Ratings): Tier {
  const avg = h.slice.attrs.reduce((n, k) => n + (now[k] ?? 40), 0) / h.slice.attrs.length;
  return Math.min(TOP[h.level], 1 + GROWN.filter((v) => avg >= v).length) as Tier;
}
export const topTier = (h: Pick<Held, "level">): Tier => TOP[h.level];

export type Carried = { slice: Slice; ability: SliceAbility; tier: Tier };
/** What he carries into a game, or null for a player made before pies. */
export function carried(t: Cut | undefined, p: Pick<CareerPlayer, "pie" | "now">): { main: Carried; second: Carried; edge: Carried | null; /** Open builder: his second takeover. */ also?: Carried } | null {
  if (!t || !p.pie) return null;
  if (p.pie.open) {
    // By his ratings and what he picked, whatever the pie. Somebody young has grown into nothing yet: he starts at Bronze.
    const { pie } = p;
    const all = takeovers(t, p.now);
    const grown = (x: { slice: Slice; ability: SliceAbility; tier: Tier }): Carried => ({ slice: x.slice, ability: x.ability, tier: Math.max(1, x.tier) as Tier });
    const [main, also] = twoOf(all, [pie.main, pie.also].filter((x): x is string => !!x), true);
    const on = alwaysOn(t, p.now);
    const edge = abilitiesOf(t, pie).edge;
    return { main: grown(main!), ...(also ? { also: grown(also) } : {}), second: grown(on.find((x) => x.ability.id === pie.second) ?? on[0]!), edge: edge ? { slice: edge.slice, ability: edge.ability, tier: tierNow(edge, p.now) } : null };
  }
  const a = abilitiesOf(t, p.pie);
  const one = (h: Held): Carried => ({ slice: h.slice, ability: h.ability, tier: tierNow(h, p.now) });
  return { main: one(a.main), second: one(a.second), edge: a.edge ? one(a.edge) : null };
}

// ---------------------------------------------------------------- the pies to pick from

/** One of the set cuts as a pie. */
export const pieOf = (t: Cut, skill: number[], body: number[]): Pie => ({
  skill: Object.fromEntries(t.pies.skill.map((s, i) => [s.k, skill[i]!])),
  body: Object.fromEntries(t.pies.body.map((s, i) => [s.k, body[i]!])),
});
/**
 * Every skill pie for a position: for each slice, all about it, then with each other slice behind it; and one even cut.
 * `rest` is the order the leftovers go in (what the position does anyway comes first), `skip` the cuts that make no
 * sense there ("reb" alone, or "reb+ply" for a pair).
 */
export function skillSets(keys: string[], rest: string[], skip: string[] = []): number[][] {
  const five = keys.length >= 5;
  const cut = (lead: string[], sizes: number[]) => {
    const order = [...lead, ...rest.filter((k) => !lead.includes(k))];
    return keys.map((k) => sizes[order.indexOf(k)]!);
  };
  const out: number[][] = [];
  for (const a of keys) {
    if (!skip.includes(a)) out.push(cut([a], five ? [50, 15, 15, 10, 10] : [55, 15, 15, 15]));
    for (const c of keys) if (c !== a && !skip.includes(`${a}+${c}`)) out.push(cut([a, c], five ? [40, 30, 15, 10, 5] : [45, 30, 15, 10]));
  }
  return [...out, keys.map(() => 100 / keys.length)];
}
/** The body pies: one thing above all, two things, or all of it. The same eleven everywhere. */
export const BODY_SETS: number[][] = [
  ...[0, 1, 2, 3].map((a) => [0, 1, 2, 3].map((i) => (i === a ? 55 : 15))),
  ...[[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]].map(([a, c]) => [0, 1, 2, 3].map((i) => (i === a ? 40 : i === c ? 30 : 15))),
  [25, 25, 25, 25],
];
/** What a body cut is called. */
export function bodyName(t: Cut, pie: Pie): string {
  const s = ranked(t, pie, "body");
  if (s[0]!.pct - s.at(-1)!.pct <= 10) return "Balanced";
  return s[0]!.pct - s[1]!.pct >= 25 ? (s[0]!.slice.title ?? s[0]!.slice.name) : `${s[0]!.slice.name} and ${s[1]!.slice.name.toLowerCase()}`;
}

/** Can a player with this pie have this move, ratings aside? */
export const sliceOk = (a: Pick<AnimSet, "slice">, pie: Pie | undefined) => !pie || !!pie.open || !a.slice || a.slice.any.some((k) => (pie.skill[k] ?? pie.body[k] ?? 0) >= a.slice!.pct);
