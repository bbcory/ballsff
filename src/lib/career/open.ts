/**
 * Career mode — the open builder (Dec 25, 2026). Both sports. Pure.
 *
 * Every rating is its own slider, from the bottom up to what his body allows, all paid from one pool. A point costs more the higher it is, and
 * steeply so at the top. He cuts two pies first, one for his skills and one for his body: a big slice makes its ratings cheaper, a small one
 * dearer. That is all a pie does to a rating. Only his body sets limits, so two people with the same pies can still build different players.
 *
 * His overall is what he is worth as the kind of player he is. The league's own formula is a plain average of everything a position does, so
 * under it only somebody good at all of it could be great, and every build that got there was the same one. Here each role (one or two kinds of
 * skill, and one side of his body) counts its own work most, and he is judged by the role he fits best. An even player is a role too.
 *
 * Only for a build with `open`. One made before keeps the rules it was made under (math.ts, pie.ts), and everything it has.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { ROCK } from "@/lib/rebuild/nba/play/takeovers/finishing";
import { SPEND } from "./fair";
import type { Body, Build, BuilderTable, Pie, Ratings, Slice, SliceAbility, Tier } from "./contract";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const everyOf = (t: BuilderTable) => t.groups.flatMap((g) => g.attrs);
/** The ratings he can put points in: the ones that do something where he plays. */
const attrsOf = (t: BuilderTable) => everyOf(t).filter((k) => !t.open.idle?.includes(k));
/** A badge or a move that is first of all about one of those. */
export const forIdle = (t: BuilderTable, need: Ratings): boolean => isIdle(t, Object.keys(need)[0] ?? "");
export const isIdle = (t: BuilderTable, k: string): boolean => !!t.open.idle?.includes(k);
/** The others follow the rest of their skill, so the league's own formula and his takeovers see a whole player. */
function whole(t: BuilderTable, ceil: Ratings, body?: Body): Ratings {
  for (const k of t.open.idle ?? []) {
    const mates = t.pies.skill.find((s) => s.attrs.includes(k))?.attrs.filter((x) => !isIdle(t, x)) ?? [];
    const v = mates.length ? Math.round(mates.reduce((n, x) => n + (ceil[x] ?? BOTTOM), 0) / mates.length) : BOTTOM;
    ceil[k] = body ? Math.min(v, openMax(t, body, k)) : v;
  }
  return ceil;
}

/** Where every rating starts, whoever he is. */
export const BOTTOM = 45;
/** The most the builder gives (math.ts BUILDER_TOP); the last four are earned. */
const TOP = 95;

// ---------------------------------------------------------------- what a role counts

export interface Role {
  /** The skills it is about (none = an even player) and the side of his body it leans on (none = all of it). */
  skill: string[];
  body: string | null;
  weight: Record<string, number>;
}
interface Known {
  attrs: string[];
  /** What a point of each rating costs next to the others. */
  dear: Record<string, number>;
  roles: Role[];
  /** The most one point of anything can add to his overall. */
  step: number;
}
const known = new WeakMap<BuilderTable, Known>();

/** The position's own weights, read off the league's formula, with a little for every rating it leaves out (stamina, say). */
function weights(t: BuilderTable, attrs: string[]): Record<string, number> {
  const at = (k: string, v: number) => t.overall(Object.fromEntries(everyOf(t).map((x) => [x, x === k ? v : 65])));
  const raw = Object.fromEntries(attrs.map((k) => [k, Math.max(0, at(k, 99) - at(k, 31))]));
  const sum = attrs.reduce((n, k) => n + raw[k]!, 0) || 1;
  // The league's formula hardly counts legs, but a slow point guard is felt on every trip: his body never counts for less than this.
  const legs = new Set(t.pies.body.flatMap((s) => s.attrs));
  const w = attrs.map((k) => Math.max(legs.has(k) ? t.open.body : 0, (raw[k]! / sum) * (1 - t.open.every) + t.open.every / attrs.length));
  const all = w.reduce((a, b) => a + b, 0);
  return Object.fromEntries(attrs.map((k, i) => [k, w[i]! / all]));
}

function know(t: BuilderTable): Known {
  const had = known.get(t);
  if (had) return had;
  const attrs = attrsOf(t);
  const w = weights(t, attrs);
  const bodies = new Set(t.pies.body.flatMap((s) => s.attrs));
  const o = t.open;
  const role = (skill: Slice[], body: Slice | null): Role => {
    const [mine, side] = [new Set(skill.flatMap((s) => s.attrs)), new Set(body?.attrs ?? [])];
    // One kind of skill alone has fewer ratings to live on, so each of them counts for more.
    const up = o.lead * (skill.length === 1 ? 1.6 : 1);
    const m = attrs.map((k) => w[k]! * (bodies.has(k) ? (!body ? 1 : side.has(k) ? o.side : o.offside) : !skill.length ? 1 : mine.has(k) ? up : o.rest));
    const sum = m.reduce((a, b) => a + b, 0);
    return { skill: skill.map((s) => s.k), body: body?.k ?? null, weight: Object.fromEntries(attrs.map((k, i) => [k, m[i]! / sum])) };
  };
  const cuts: Slice[][] = [[], ...t.pies.skill.map((s) => [s]), ...t.pies.skill.flatMap((s, i) => t.pies.skill.slice(i + 1).map((c) => [s, c]))];
  const roles = cuts.flatMap((c) => [null, ...t.pies.body].map((b) => role(c, b)));
  // A rating costs by how much it is worth: to the position, and so to most roles.
  const dear = Object.fromEntries(attrs.map((k) => [k, ((w[k]! * attrs.length) ** o.price[0] * (1 - o.price[1]) + o.price[1]) * (bodies.has(k) ? o.legs : 1)]));
  const step = Math.max(...roles.flatMap((r) => Object.values(r.weight))) * o.scale[0];
  const out = { attrs, dear, roles, step };
  known.set(t, out);
  return out;
}

const worth = (t: BuilderTable, role: Role, r: Ratings) => {
  let n = 0;
  for (const k in role.weight) n += role.weight[k]! * (r[k] ?? BOTTOM);
  return n * t.open.scale[0] + t.open.scale[1];
};
/** The role he fits best, and what he is worth in it. */
export function roleOf(t: BuilderTable, r: Ratings): { role: Role; overall: number } {
  let best = { role: know(t).roles[0]!, overall: -1 };
  for (const role of know(t).roles) {
    const overall = worth(t, role, r);
    if (overall > best.overall + 1e-9) best = { role, overall };
  }
  return best;
}
export const openOverall = (t: BuilderTable, r: Ratings) => clamp(Math.round(roleOf(t, r).overall), 25, 99);

/**
 * A player's overall, the one number for him everywhere: the screen, the depth chart, the draft, contracts and awards. Somebody made in the open
 * builder is judged by his role; everybody else by the league's formula, as always.
 */
export function overallFor(t: BuilderTable, p: { open?: true | undefined; ceil?: Ratings; norm?: number | undefined; base?: number | undefined; marks?: string[] | undefined }, r: Ratings): number {
  if (!p.open) return t.overall(r);
  const marks = new Set(p.marks ?? []).size;
  const [worth, norm] = [roleOf(t, r).overall, p.norm ?? openNorm(t, p.ceil ?? r)];
  // Every build starts at 60 (Cory, Dec 28, 2026: "builds should start at 60 no matter what"): what he was worth on his first day is 60, his ceilings 95.
  const v = p.base === undefined ? scaled(t, worth, norm) : START + ((worth - p.base) * (TOP - START)) / Math.max(1, norm - p.base);
  return clamp(Math.round(v) + marks, 25, Math.min(99, TOP + marks));
}
/** What every build made here is on his first day. */
export const START = 60;

/*
 * Every finished build is a 95 (Dec 28, 2026, Cory: "exactly like 2K20: the build will always end up being a 95"). What his ceilings were
 * worth the day he was made is his own measure (`norm`, kept on him): at them he is 95, a blank player is what a blank player is, and
 * everything between is a straight line. So the number says how far along his own build he is. The four above 95 are his marks, one each.
 * (Players made from the evening of Dec 28 also keep `base`, their worth on day one, and that is 60 for everybody.)
 */
/** What his ceilings are worth to the role he fits best: his build's own measure. */
export const openNorm = (t: BuilderTable, ceil: Ratings): number => roleOf(t, ceil).overall;
const floors = new WeakMap<BuilderTable, number>();
const floorOf = (t: BuilderTable): number => floors.get(t) ?? (floors.set(t, roleOf(t, {}).overall), floors.get(t)!);
const scaled = (t: BuilderTable, worthNow: number, norm: number, top = TOP): number => {
  const lo = floorOf(t);
  return lo + ((worthNow - lo) * (top - lo)) / Math.max(1, norm - lo);
};
/** In the builder: 95 once every point is spent, and on the way there as far as his points have gone. */
export function openShown(t: BuilderTable, b: Build): number {
  if (!canSpend(t, b)) return TOP;
  return Math.min(TOP - 1, Math.round(START + (TOP - START) * clamp(openSpent(t, b.ceil, b.pie) / openPool(t), 0, 1)));
}
/** In the builder: what he is on his first day, on the same scale as `openShown`. */
export const openYoung = (_t: BuilderTable, _b: Build, _start: Ratings): number => START;

// ---------------------------------------------------------------- points

/** The most his body allows. The only wall there is. */
export const openMax = (t: BuilderTable, body: Body, k: string) => clamp(Math.round(t.max(k, body)), BOTTOM, 99);
/** What a slice does to a price, by its size next to an even cut: 1 = nothing, 0.7 at the biggest, 1.35 at the smallest. */
export function sliceFactor(pct: number, slices: number): number {
  const x = (pct * slices) / 100;
  return x >= 1 ? 1 - Math.min(0.3, (x - 1) * 0.22) : 1 + (1 - x) * 0.45;
}
const factors = new WeakMap<Pie, Record<string, number>>();
/** Every rating's factor from the pies he cut. No pies = the usual price everywhere. */
function factorsOf(t: BuilderTable, pie: Pie | undefined): Record<string, number> | null {
  if (!pie) return null;
  const had = factors.get(pie);
  if (had) return had;
  const out: Record<string, number> = {};
  for (const kind of ["skill", "body"] as const) {
    const list = t.pies[kind];
    for (const s of list) for (const k of s.attrs) out[k] = sliceFactor(pie[kind][s.k] ?? 100 / list.length, list.length);
  }
  factors.set(pie, out);
  return out;
}
/** What the point that takes a rating to `v` costs him. Never less than the one before it. */
export function priceOf(t: BuilderTable, k: string, v: number, pie?: Pie): number {
  const slow = 1 + 0.6 * Math.max(0, (v - 50) / 40);
  const top = v > 88 ? 4 * ((v - 88) / 11) ** 1.5 : 0;
  return Math.max(1, Math.round(know(t).dear[k]! * (slow + top) * 3 * (factorsOf(t, pie)?.[k] ?? 1)));
}
export function costOf(t: BuilderTable, k: string, v: number, pie?: Pie): number {
  let n = 0;
  for (let x = BOTTOM + 1; x <= v; x++) n += priceOf(t, k, x, pie);
  return n;
}
export const openPool = (t: BuilderTable) => t.open.pool;
export const openSpent = (t: BuilderTable, r: Ratings, pie?: Pie) => know(t).attrs.reduce((n, k) => n + costOf(t, k, r[k] ?? BOTTOM, pie), 0);
export const openLeft = (t: BuilderTable, b: Pick<Build, "ceil" | "pie">) => openPool(t) - openSpent(t, b.ceil, b.pie);
/** The screens count in points of which he has a hundred: one of them buys several of a cheap rating and one of a dear one. */
export const POINTS = 100;
const unit = (t: BuilderTable) => openPool(t) / POINTS;
export const pointsLeft = (t: BuilderTable, b: Pick<Build, "ceil" | "pie">) => Math.max(0, Math.round(openLeft(t, b) / unit(t)));
/** What one point buys him here right now: how many of this rating (at least one). */
export function onePoint(t: BuilderTable, b: Pick<Build, "ceil" | "pie" | "body">, k: string, pie: Pie | undefined = b.pie): number {
  const from = b.ceil[k] ?? BOTTOM;
  const max = openMax(t, b.body, k);
  let [n, paid] = [0, 0];
  while (from + n < max) {
    const next = priceOf(t, k, from + n + 1, pie);
    if (n && paid + next > unit(t)) break;
    paid += next;
    n++;
  }
  return n;
}
const with1 = (b: Build, k: string, v: number) => ({ ...b, ceil: { ...b.ceil, [k]: v } });
/** Is there any rating his points can still raise? At the builder's top there may be points over and nothing they can do. */
export const canSpend = (t: BuilderTable, b: Build): boolean => pointsLeft(t, b) > 0 && know(t).attrs.some((k) => openSet(t, b, k, (b.ceil[k] ?? BOTTOM) + 1).ceil[k]! > (b.ceil[k] ?? BOTTOM));
const exact = (t: BuilderTable, b: Build) => openLeft(t, b) / unit(t);
/** One tap of plus: as far as one point on the counter takes this rating. The counter always moves with it, so no tap looks free. */
export function tapUp(t: BuilderTable, b: Build, k: string): number {
  const [v, max, had] = [b.ceil[k] ?? BOTTOM, openMax(t, b.body, k), pointsLeft(t, b)];
  let to = v;
  // To the whole point below; past it only when a dear rating would leave the counter standing.
  while (to < max && (exact(t, with1(b, k, to + 1)) >= had - 1 || pointsLeft(t, with1(b, k, to)) >= had)) to++;
  return openSet(t, b, k, to).ceil[k]!;
}
/** One tap of minus: a point back. (Right after a plus the screen goes back to exactly where that one started.) */
export function tapDown(t: BuilderTable, b: Build, k: string): number {
  const [v, had] = [b.ceil[k] ?? BOTTOM, pointsLeft(t, b)];
  let to = v;
  while (to > BOTTOM && (exact(t, with1(b, k, to - 1)) <= had + 1 || pointsLeft(t, with1(b, k, to)) <= had)) to--;
  return to;
}
const topOf = (b: Pick<Build, "cap">) => b.cap ?? TOP;

/** Nothing spent yet, with the pies he cut (or none yet). */
export function scratch(t: BuilderTable, body: Body, pie?: Pie): Build {
  return { pos: t.pos, body, ceil: whole(t, Object.fromEntries(know(t).attrs.map((k) => [k, BOTTOM]))), open: true, ...(pie ? { pie: pie.open ? pie : { ...pie, open: true as const } } : {}) };
}
/** He cuts his pies again with points already spent. The ones that got dearer than he can pay for come down, from the dearest. */
export function openPie(t: BuilderTable, b: Build, pie: Pie): Build {
  const next: Build = { ...b, pie: pie.open ? pie : { ...pie, open: true }, ceil: { ...b.ceil } };
  while (openLeft(t, next) < 0) {
    const k = know(t).attrs.filter((x) => next.ceil[x]! > BOTTOM).sort((x, y) => priceOf(t, y, next.ceil[y]!, next.pie) - priceOf(t, x, next.ceil[x]!, next.pie))[0];
    if (!k) break;
    next.ceil[k]!--;
  }
  whole(t, next.ceil, next.body);
  return next;
}

/** Moves one rating as far toward `to` as his body, the points and the builder's top allow. Nothing else moves. */
export function openSet(t: BuilderTable, b: Build, k: string, to: number): Build {
  const from = b.ceil[k] ?? BOTTOM;
  let v = clamp(Math.round(to), BOTTOM, openMax(t, b.body, k));
  // (Dec 28, 2026: his points are the only limit now. Every finished build is a 95, so there is no top to run into: `overallFor`.)
  const can = (x: number) => costOf(t, k, x, b.pie) - costOf(t, k, from, b.pie) <= openLeft(t, b);
  while (v > from && !can(v)) v--;
  return { ...b, ceil: whole(t, { ...b.ceil, [k]: v }, b.body) };
}

/** Every point has to be spent (Dec 28, 2026). Whatever "spend for me" left over goes on the cheapest rating that still takes one, until none does. */
export function openFinish(t: BuilderTable, b: Build): Build {
  let next = b;
  for (let i = 0; i < 2000 && canSpend(t, next); i++) {
    const k = know(t).attrs
      .filter((x) => openSet(t, next, x, (next.ceil[x] ?? BOTTOM) + 1).ceil[x]! > (next.ceil[x] ?? BOTTOM))
      .sort((x, y) => priceOf(t, x, (next.ceil[x] ?? BOTTOM) + 1, next.pie) - priceOf(t, y, (next.ceil[y] ?? BOTTOM) + 1, next.pie))[0];
    if (!k) break;
    next = openSet(t, next, k, (next.ceil[k] ?? BOTTOM) + 1);
  }
  return next;
}

/** A new body: anything it can't hold comes down to what it can, and those points are his again. */
export function openBody(t: BuilderTable, b: Build, body: Body): Build {
  const ht = clamp(body.ht, ...t.height);
  const next: Body = { ...body, ht, wt: clamp(body.wt, ...t.weight(ht)), arm: clamp(body.arm, ...t.arm(ht)) };
  return { ...b, body: next, ceil: whole(t, Object.fromEntries(know(t).attrs.map((k) => [k, clamp(b.ceil[k] ?? BOTTOM, BOTTOM, openMax(t, next, k))])), next) };
}
/** What a change of body does to the limits, the biggest first. */
export function limitsMoved(t: BuilderTable, from: Body, to: Body): { up: { k: string; from: number; to: number }[]; down: { k: string; from: number; to: number }[] } {
  const all = know(t).attrs.map((k) => ({ k, from: openMax(t, from, k), to: openMax(t, to, k) })).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
  return { up: all.filter((x) => x.to > x.from), down: all.filter((x) => x.to < x.from) };
}

/** Spends what is left for one role: always the point that gives it the most for its price. */
export function spendFor(t: BuilderTable, b: Build, role: Role, /** Not over these. */ most?: Ratings): Build {
  const { attrs } = know(t);
  const ceil: Ratings = Object.fromEntries(attrs.map((k) => [k, b.ceil[k] ?? BOTTOM]));
  const max = Object.fromEntries(attrs.map((k) => [k, Math.min(openMax(t, b.body, k), most?.[k] ?? 99)]));
  let have = openPool(t) - openSpent(t, ceil, b.pie);
  for (;;) {
    let [pick, rate, price] = ["", 0, 0];
    for (const k of attrs) {
      if (ceil[k]! >= max[k]!) continue;
      const c = priceOf(t, k, ceil[k]! + 1, b.pie);
      const r = role.weight[k]! / c;
      if (c <= have && r > rate) [pick, rate, price] = [k, r, c];
    }
    if (!pick) break;
    ceil[pick]!++;
    have -= price;
  }
  return { ...b, ceil: whole(t, ceil, b.body) };
}
/** The skill he picked the most of, or null when no one skill leads. */
export function chosen(t: BuilderTable, pie: Pie | undefined): Slice | null {
  const l = t.pies.skill.map((s) => ({ s, v: pie?.skill[s.k] ?? 0 })).sort((a, b) => b.v - a.v);
  return l[0] && l[0].v > (l[1]?.v ?? 0) ? l[0].s : null;
}
/** What he put into a side of his game himself, a rating on average. */
const put = (s: Slice, ceil: Ratings) => s.attrs.reduce((n, k) => n + (ceil[k] ?? BOTTOM) - BOTTOM, 0) / s.attrs.length;
/** What he is about so far: the skill he picked the most of, or the one he put clearly more into by hand. */
function aim(t: BuilderTable, b: Build): Slice | null {
  const want = chosen(t, b.pie);
  const [most, next] = [...t.pies.skill].sort((x, y) => put(y, b.ceil) - put(x, b.ceil)) as [Slice, Slice];
  // (No skill leads his pie: then his hands say it, if they do.)
  if (!want) return put(most, b.ceil) > put(next, b.ceil) + 4 ? most : null;
  return put(most, b.ceil) > put(want, b.ceil) + 4 ? most : want;
}
/**
 * Spends all he has left, following what he raised. The skill he picked the most of is still his main one at the end, unless he had already put
 * more into another one himself.
 */
export function openRest(t: BuilderTable, b: Build): Build {
  if (SPEND.honest) {
    const most = held(t, b);
    if (most) {
      // (What is left after that goes where it always went: every point is spent.)
      const x = follow(t, b, undefined, most);
      return follow(t, x);
    }
  }
  const x = follow(t, b);
  // Nothing is bought for him that wouldn't count: no jumping for a point guard who can't dunk. (What he raised himself stays.)
  const idle = Object.entries(t.open.only ?? {}).filter(([k, o]) => x.ceil[k]! > (b.ceil[k] ?? BOTTOM) && x.ceil[o.k]! < o.at).map(([k]) => k);
  return idle.length ? follow(t, b, new Set(idle)) : x;
}
/** Does this rating count for him as he is now? */
export const counts = (t: BuilderTable, ceil: Ratings, k: string): boolean => {
  const o = t.open.only?.[k];
  return !o || (ceil[o.k] ?? BOTTOM) >= o.at;
};
/** His legs and his strength, no further than usual for his position where that is little, unless a skill he put 30% or more into lives on them (fair.ts SPEND). */
function held(t: BuilderTable, b: Build): Ratings | null {
  if (!t.attrName["thp"] || !b.pie) return null;
  const norm = usual(t), lives = new Set(t.pies.skill.filter((s) => (b.pie!.skill[s.k] ?? 0) >= 30).flatMap((s) => s.attrs).flatMap((k) => GOES_WITH[k] ?? []));
  const over = t.pies.body.flatMap((s) => s.attrs).filter((k) => norm[k]! < 80 && !lives.has(k));
  return over.length ? Object.fromEntries(over.map((k) => [k, Math.max(b.ceil[k] ?? BOTTOM, Math.round(norm[k]!))])) : null;
}
function follow(t: BuilderTable, b: Build, never?: Set<string>, most?: Ratings): Build {
  const not = (k: string) => (never?.has(k) ? 0 : 1);
  const plain = restOf(t, b, not, most);
  // What he raised says what kind of man he is: a dunker and a post scorer share their pies, and shouldn't come out the same. So what goes with it
  // is wanted more and the rest less, as far as that costs him two points of overall at the most.
  const mine = new Set(know(t).attrs.filter((k) => (b.ceil[k] ?? BOTTOM) >= RAISED));
  if (!mine.size) {
    // Nothing raised yet: his kind says it. A slasher lives on his first step, a rebounder on his strength.
    const want = aim(t, b);
    if (!want) return plain;
    const body = new Set(t.pies.body.flatMap((s) => s.attrs));
    const lives = new Set(want.attrs.flatMap((k) => GOES_WITH[k] ?? []).filter((k) => body.has(k)));
    for (const by of [3, 1.9, 1.4]) {
      const x = restOf(t, b, (k) => not(k) * (lives.has(k) ? by : 1), most);
      if (openOverall(t, x.ceil) >= openOverall(t, plain.ceil) - 1 && skillsOf(t, x.ceil, x.pie)[0]!.slice === skillsOf(t, plain.ceil, plain.pie)[0]!.slice) return x;
    }
    return plain;
  }
  // By how far he took it: threes at 93 say more about him than defense at 74.
  const near = new Map<string, number>();
  for (const k of mine) for (const n of GOES_WITH[k] ?? []) near.set(n, Math.max(near.get(n) ?? 0, (b.ceil[k]! - 62) / 34));
  const least = Math.min(openOverall(t, plain.ceil), topOf(b)) - 2;
  // (Never at the cost of the skill he picked: that one is not wanted less, and it stays his main one.)
  const want = aim(t, b);
  const main = (x: Build) => skillsOf(t, x.ceil, x.pie)[0]!.slice;
  // (Nothing of it raised yet: then none of it is left behind either.)
  const ours = !!want && !want.attrs.some((k) => mine.has(k));
  for (const by of [12, 5, 2.4, 1.6]) {
    const x = restOf(t, b, (k) => not(k) * (mine.has(k) ? 1 : near.has(k) ? by ** (2 * near.get(k)! - 1) : ours && want!.attrs.includes(k) ? 1 : 1 / by), most);
    if (openOverall(t, x.ceil) >= least && (main(plain) !== want || main(x) === want)) return x;
  }
  return plain;
}
/** Raised by himself: from here on a rating says who he is. */
const RAISED = 70;
/** What comes with what, in both sports. */
const GOES_WITH: Record<string, string[]> = {
  dnk: ["vrt", "lay", "acc", "spd"], lay: ["hnd", "acc", "cls", "swb"], cls: ["pst", "str", "lay"], pst: ["cls", "str", "mid"], mid: ["ft", "hnd", "tp"], tp: ["ft", "mid", "sta"], ft: ["mid", "tp"],
  hnd: ["swb", "acc", "mid"], swb: ["hnd", "spd", "acc"], pac: ["vsn", "hnd"], vsn: ["pac", "hnd"], idf: ["blk", "str", "drb"], pdf: ["stl", "acc", "spd"], stl: ["pdf", "acc", "vsn"], blk: ["idf", "vrt", "drb"], orb: ["drb", "str", "vrt", "cls"], drb: ["orb", "str", "idf"],
  spd: ["acc"], acc: ["spd", "agi"], agi: ["acc"], vrt: ["dnk"], str: ["pst", "idf", "pow", "prp", "rsh", "prs", "tup"], sta: ["pdf", "tp", "spd"],
  ths: ["thm", "awr"], thm: ["ths", "awr", "tup"], thd: ["thp", "tor"], thp: ["thd", "thm"], tup: ["awr", "thm", "str"], tor: ["elu", "spd", "acc"], vis: ["awr", "agi"], elu: ["agi", "acc"], pow: ["str", "bsc"], bsc: ["pow", "str"],
  cth: ["awr", "bsc", "rte"], rte: ["agi", "rel", "cth"], rel: ["rte", "acc"], cit: ["str", "cth", "vrt"], yac: ["elu", "spd", "acc"], pbk: ["rbk", "str"], rbk: ["pbk", "str"],
  prf: ["acc", "agi", "spd"], prp: ["str", "rsh"], rsh: ["str", "tak"], tak: ["pur", "str"], pur: ["tak", "spd"], zon: ["awr", "bsk"], man: ["agi", "spd", "prs"], prs: ["str", "man"], bsk: ["zon", "awr"], bli: ["acc", "prf", "tak"], awr: ["pur", "zon", "vis", "tup"],
};
function restOf(t: BuilderTable, b: Build, lean: (k: string) => number = () => 1, most?: Ratings): Build {
  const all = rolesOf(t).map((r) => ({ ...r, weight: Object.fromEntries(Object.entries(r.weight).map(([k, w]) => [k, w * lean(k)])) }));
  const want = aim(t, b);
  const best = (l: Build[]) => l.reduce((x, y) => (openOverall(t, y.ceil) > openOverall(t, x.ceil) ? y : x));
  if (!want) return best(all.map((r) => spendFor(t, b, r as Role, most)));
  const roles = all.filter((r) => r.skill.includes(want.k));
  // Each time another skill stands out more than the one he picked, that one is wanted less: size stops a small forward's rebounding, and what is
  // left then goes round to his passing and his defense, not into making him a better finisher than rebounder.
  let tries = roles.map((r) => ({ weight: { ...r.weight }, x: spendFor(t, b, r as Role, most) }));
  for (let round = 0; ; round++) {
    const ok = tries.filter(({ x }) => skillsOf(t, x.ceil, x.pie)[0]!.slice === want);
    if (ok.length || round > 11) return best((ok.length ? ok : tries).map(({ x }) => x));
    // (The best few are enough to go on with.)
    if (!round) tries = tries.sort((a, c) => openOverall(t, c.x.ceil) - openOverall(t, a.x.ceil)).slice(0, 5);
    tries = tries.map(({ weight, x }) => {
      const over = skillsOf(t, x.ceil, x.pie)[0]!.slice;
      const w = Object.fromEntries(Object.entries(weight).map(([k, v]) => [k, over.attrs.includes(k) ? v / 2 : Math.max(v, 0.004) * (want.attrs.includes(k) ? 1.5 : 1)]));
      return { weight: w, x: spendFor(t, b, { skill: [], body: null, weight: w }, most) };
    });
  }
}
const bests = new WeakMap<BuilderTable, Map<string, number>>();
/** The best overall this body and these pies can be built to, with every point spent as well as it can be. */
export function openBest(t: BuilderTable, body: Body, cap?: number, pie?: Pie): number {
  const mine = bests.get(t) ?? new Map<string, number>();
  bests.set(t, mine);
  const key = `${body.ht}|${body.wt}|${body.arm}|${cap ?? ""}|${pie ? [...Object.values(pie.skill), ...Object.values(pie.body)].join() : ""}`;
  const had = mine.get(key);
  if (had !== undefined) return had;
  let best = 0;
  for (const role of know(t).roles) {
    best = Math.max(best, openOverall(t, spendFor(t, { ...scratch(t, body, pie), ...(cap === undefined ? {} : { cap }) }, role).ceil));
    if (best >= (cap ?? TOP)) break;
  }
  if (mine.size > 300) mine.clear();
  mine.set(key, best);
  return best;
}
const norms = new WeakMap<BuilderTable, Ratings>();
/** What each rating usually is at his position: the average of the best build of every role, for an ordinary body. */
export function usual(t: BuilderTable): Ratings {
  const had = norms.get(t);
  if (had) return had;
  const ht = Math.round((t.height[0] + t.height[1]) / 2);
  const mid = ([a, b]: [number, number]) => Math.round((a + b) / 2);
  const from = scratch(t, { ht, wt: mid(t.weight(ht)), arm: mid(t.arm(ht)), hand: "right" });
  const { roles } = know(t);
  const all = roles.map((r) => spendFor(t, from, r).ceil);
  const out = Object.fromEntries(everyOf(t).map((k) => [k, all.reduce((n, c) => n + c[k]!, 0) / all.length]));
  norms.set(t, out);
  return out;
}
export const rolesOf = (t: BuilderTable): readonly Role[] => know(t).roles;

/**
 * His skills, the one he is most about first: where he is good, and better than his position usually is. Every point guard can pass, so passing
 * alone doesn't make him a passer. What he set out to be (his pie) counts too.
 */
export function skillsOf(t: BuilderTable, r: Ratings, pie?: Pie): { slice: Slice; score: number }[] {
  const norm = usual(t);
  const list = t.pies.skill
    .map((slice) => ({ slice, score: slice.attrs.reduce((n, k) => n + (r[k] ?? BOTTOM) - norm[k]! + ((r[k] ?? BOTTOM) - 70) * 0.35, 0) / slice.attrs.length + ((pie?.skill[slice.k] ?? 100 / t.pies.skill.length) - 100 / t.pies.skill.length) * 0.3 }))
    .sort((a, b) => b.score - a.score);
  // Two of them close together: the one he set out to be. Who builds a hammer that also sees the hole has built a hammer.
  const want = pie && chosen(t, pie);
  const i = want ? list.findIndex((x) => x.slice === want) : 0;
  if (i > 0 && list[0]!.score - list[i]!.score <= CLOSE) {
    const top = list[0]!.score;
    list.splice(i, 1);
    list.unshift({ slice: want!, score: top + 0.5 });
  }
  return list;
}
const CLOSE = 10;

/** A style: a player already filled in, with the pies, the size and the points of his kind. Everything in it can be changed. */
export interface OpenStyle {
  note: string;
  build: Build;
}
const styles = new WeakMap<BuilderTable, OpenStyle[]>();
export function openStyles(t: BuilderTable): OpenStyle[] {
  const had = styles.get(t);
  if (had) return had;
  const lead = (cut: Record<string, number>) => Object.entries(cut).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const out = t.starters.filter((s) => s.build.pie).map((s) => {
    const pie = { skill: s.build.pie!.skill, body: s.build.pie!.body, open: true as const };
    const [a, b] = lead(pie.skill);
    const even = Math.max(...Object.values(pie.skill)) - Math.min(...Object.values(pie.skill)) <= 10;
    const side = lead(pie.body);
    const legs = pie.body[side[0]!]! - pie.body[side.at(-1)!]! <= 10 ? null : side[0]!;
    const role = know(t).roles.find((r) => r.body === legs && (even ? !r.skill.length : r.skill.length === 2 && r.skill.includes(a!) && r.skill.includes(b!)))!;
    return { note: s.note, build: spendFor(t, scratch(t, s.build.body, pie), role) };
  });
  styles.set(t, out);
  return out;
}

// ---------------------------------------------------------------- who he is on day one

/** How far under its top his best rating is on day one, the lowest any rating starts, and the most his body and his skills are behind what they become. */
const YOUNG = { near: 13, low: 25, legs: 26, skill: 44 };
/**
 * A young player's ratings in the shape of his build: what he put the most into starts closest to its top, what he skipped starts far down. So the
 * shooter shoots and the dunker dunks in his first game. `flat` is where the position's own table would start him: his overall comes out the same,
 * only the shape is his.
 */
export function shapedStart(t: BuilderTable, b: Pick<Build, "ceil" | "pie">, flat: Ratings): Ratings {
  const { attrs } = know(t);
  // What he is about comes first, even where he bought something else just as high: a dunker's dunk before his passing.
  const [main, second] = skillsOf(t, b.ceil, b.pie);
  const about: Record<string, number> = {};
  for (const k of main!.slice.attrs) about[k] = 0.22;
  for (const k of second!.slice.attrs) about[k] = 0.1;
  // (At 17 the legs are well ahead of the skills.)
  // (Somebody built on his speed is fast in his first game, whatever his position makes of it.)
  for (const x of t.pies.body) for (const k of x.attrs) about[k] = (b.ceil[k] ?? 0) >= 88 ? 0.38 : 0.2;
  const [goal, top] = [roleOf(t, flat).overall, roleOf(t, b.ceil).overall];
  const high = Math.max(...attrs.map((k) => b.ceil[k] ?? BOTTOM));
  if (goal >= top - 0.5) return { ...flat };
  // Grown up he is his build: the older he starts, the less he is under it anywhere.
  const legs = new Set(t.pies.body.flatMap((x) => x.attrs));
  const near = Math.min(YOUNG.near, (top - goal) * 0.5);
  const at = (far: number, by = near): Ratings =>
    Object.fromEntries(attrs.map((k) => { const c = b.ceil[k] ?? BOTTOM; return [k, clamp(Math.round(c - by - far * Math.max(0, (high - c) / Math.max(1, high - BOTTOM) + 0.25 - (c >= 78 ? (about[k] ?? 0) : 0)) ** 0.8), Math.min(Math.max(YOUNG.low, c - (legs.has(k) ? YOUNG.legs : YOUNG.skill)), c), c)]; }));
  // How far down what he skipped starts: as far as it takes to land on the same overall. A build with few weak spots gives a little everywhere too.
  let [lo, hi] = [0, 90];
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (roleOf(t, at(m)).overall > goal) lo = m; else hi = m; }
  let more = near;
  while (roleOf(t, at(hi, more)).overall > goal + 0.5 && more < 45) more += 0.5;
  return whole(t, { ...flat, ...at(hi, more) });
}

// ---------------------------------------------------------------- what he really bought, as a pie (his finished picture and his name)

/** Whole percents that add up to 100. */
function percents(list: number[]): number[] {
  const sum = list.reduce((a, b) => a + b, 0);
  if (!sum) return list.map((_, i) => Math.floor(100 / list.length) + (i < 100 % list.length ? 1 : 0));
  const out = list.map((x) => Math.floor((100 * x) / sum));
  const order = list.map((x, i) => ({ i, r: (100 * x) / sum - out[i]! })).sort((a, b) => b.r - a.r);
  for (let n = 100 - out.reduce((a, b) => a + b, 0), i = 0; n > 0; n--, i++) out[order[i]!.i]!++;
  return out;
}
/**
 * His pies, as he turned out. The skill pie is cut by the same scores that name his main and second skill, so the biggest slice is always the main
 * one. The physical pie is how far up he took each side.
 */
export function pieFrom(t: BuilderTable, ceil: Ratings, pie?: Pie): Pie {
  const cut = (list: Slice[]) => {
    const p = percents(list.map((s) => s.attrs.reduce((n, k) => n + (Math.max(0, (ceil[k] ?? BOTTOM) - BOTTOM) / (99 - BOTTOM)) ** 2, 0) / s.attrs.length));
    return Object.fromEntries(list.map((s, i) => [s.k, p[i]!]));
  };
  const by = new Map(skillsOf(t, ceil, pie).map((x) => [x.slice.k, x.score]));
  const skill = percents(t.pies.skill.map((s) => Math.exp(by.get(s.k)! / 16)));
  return { skill: Object.fromEntries(t.pies.skill.map((s, i) => [s.k, skill[i]!])), body: cut(t.pies.body) };
}

/** The skill pie to show beside his name: the one he picked, as long as he turned out that way. By hand against it, the one he became. */
export function pieShown(t: BuilderTable, b: Build): Pie {
  const want = chosen(t, b.pie);
  return b.pie && (!want || skillsOf(t, b.ceil, b.pie)[0]!.slice === want) ? b.pie : pieFrom(t, b.ceil, b.pie);
}

// ---------------------------------------------------------------- takeovers and always-on abilities, by ratings alone

/** Average of a slice's ratings for each rarity, Bronze first. One that used to be for specialists asks for more to begin with. */
const GROWN = [60, 64, 74, 82, 89];
export interface Open {
  slice: Slice;
  ability: SliceAbility;
  /** 0 = not yet. */
  tier: Tier;
  /** How many more points across the slice before it opens (0 = it is). */
  short: number;
}
const avg = (s: Slice, r: Ratings) => s.attrs.reduce((n, k) => n + (r[k] ?? BOTTOM), 0) / s.attrs.length;
function open(s: Slice, ability: SliceAbility | undefined, r: Ratings, from = 0): Open[] {
  if (!ability) return [];
  const a = avg(s, r);
  const tier = a >= GROWN[from]! ? GROWN.filter((v) => a >= v).length : 0;
  return [{ slice: s, ability, tier: tier as Tier, short: tier ? 0 : Math.ceil((GROWN[from]! - a) * s.attrs.length - 1e-9) }];
}
/**
 * The two he has: what he picked, or the two he is best at, from two sides of his game when he can. `any`: also one his ratings of today don't
 * open yet (he picked it for what he grows into).
 */
export function twoOf(all: Open[], picked: string[], any = false): Open[] {
  const can = any ? all : all.filter((x) => x.tier);
  const mine = picked.map((id) => can.find((x) => x.ability.id === id)).filter((x): x is Open => !!x).slice(0, 2);
  for (const other of [true, false]) for (const x of can) if (mine.length < 2 && !mine.includes(x) && (!other || !mine.some((m) => m.slice === x.slice))) mine.push(x);
  return mine;
}
/** Why he could never use this takeover, whatever he does: said on its card. Null when he can. */
export const neverFor = (id: string, ceil: Ratings): string | null => (arcadeOn() && id === "hot.fin" && (ceil["dnk"] ?? 0) < ROCK.from ? `Needs dunking ${ROCK.from}. Yours tops out at ${Math.round(ceil["dnk"] ?? 0)}.` : null);
/** The same list for somebody being made: his main skill's best one leads, then his second skill's, so what he starts with fits who he is. */
export function takeoversFor(t: BuilderTable, b: Pick<Build, "ceil" | "pie">, fresh = true): Open[] {
  // New look, somebody being made: one he could never use (its own rule asks for more dunking than he will ever have) isn't on the list.
  const all = takeovers(t, b.ceil).filter((x) => !fresh || !neverFor(x.ability.id, b.ceil));
  const lead = skillsOf(t, b.ceil, b.pie).slice(0, 2).map((x) => all.find((o) => o.slice === x.slice && o.tier)).filter((x): x is Open => !!x);
  // (A second one far weaker than what he could have isn't the one to start with.)
  if (lead[1] && all.some((o) => o.slice !== lead[0]!.slice && o.tier > lead[1]!.tier + 1)) lead.pop();
  return [...lead, ...all.filter((x) => !lead.includes(x))];
}
/** Every takeover of the position, the ones he has first. He takes two of the open ones. */
export const takeovers = (t: Pick<BuilderTable, "pies">, r: Ratings): Open[] =>
  t.pies.skill.flatMap((s) => [...open(s, s.main, r), ...open(s, s.alt?.main, r), ...open(s, s.alt?.pure, r, 2)]).sort((a, b) => b.tier - a.tier || a.short - b.short);
export const alwaysOn = (t: Pick<BuilderTable, "pies">, r: Ratings): Open[] =>
  t.pies.skill.flatMap((s) => [...open(s, s.second, r), ...open(s, s.alt?.second, r)]).sort((a, b) => b.tier - a.tier || a.short - b.short);
