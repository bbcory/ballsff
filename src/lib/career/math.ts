/**
 * Career mode — the shared math: spending builder points, growing, badges and loadouts, legacy and the Hall of Fame.
 * Works for both sports from what each engine side supplies (EngineKit). Pure.
 */
import type { AnimSet, BadgeDef, Body, Build, BuilderTable, CareerPlayer, EngineKit, FiledFact, GameResult, Level, Pie, Ratings, SeasonLine, Stage, Tier } from "./contract";
import { evenPie, openOf, sliceOf, sliceOk } from "./pie";

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- the builder

export const attrsOf = (t: BuilderTable) => t.groups.flatMap((g) => g.attrs);

const soft = new Map<string, number>();
/** How soft this cut's weaknesses are (contract.ts `pies.soft`). Worked out once per cut and body. */
function softOf(t: BuilderTable, body: Body, pie: Pie): number {
  const s = t.pies.soft;
  if (!s) return 0;
  const key = `${t.pos}|${body.ht}|${body.wt}|${body.arm}|${Object.values(pie.skill).join()}|${Object.values(pie.body).join()}`;
  const had = soft.get(key);
  if (had !== undefined) return had;
  const at = (v: number) => t.overall(Object.fromEntries(attrsOf(t).map((k) => [k, limit(t, body, k, pie, v)])));
  // Only for a build that commits to something: an even cut has no weaknesses to soften.
  const top = (Math.max(...Object.values(pie.skill)) * t.pies.skill.length) / 100;
  const most = s.least + (s.most - s.least) * clamp((top - 1.1) / 0.5, 0, 1);
  let v = s.least;
  while (v < most && at(v) < s.aim) v = Math.min(most, v + 0.03);
  if (soft.size > 4000) soft.clear();
  soft.set(key, v);
  return v;
}
function limit(t: BuilderTable, body: Body, k: string, pie: Pie, base: number): number {
  const top = Math.round(t.max(k, body));
  const at = sliceOf(t, k);
  if (!at) return top;
  const lo = Math.round(t.floor(k, body));
  return Math.min(top, Math.round(lo + Math.max(0, top - lo) * openOf(at.kind, pie[at.kind][at.slice.k] ?? 0, at.n, base)));
}
/** What his slice alone opens. The points he gets are counted from this, so a build's strength is the same as it always was. */
const sliceMax = (t: BuilderTable, body: Body, k: string, pie: Pie): number => limit(t, body, k, pie, softOf(t, body, pie));
/** How far past his slice a rating can be pushed when he takes the points from somewhere else: a share of the room his body leaves, a few points at most. */
export const ROOM = { share: 0.3, most: 6 };
/**
 * The highest this build can set an attribute: his body's limit, how big a slice of the pie it sits in, and a little
 * room past that. The room is where a build becomes his own: there are never enough points to use it everywhere.
 */
export function maxOf(t: BuilderTable, body: Body, k: string, pie?: Pie): number {
  const top = Math.round(t.max(k, body));
  if (!pie) return top;
  const cap = sliceMax(t, body, k, pie);
  return Math.min(top, cap + Math.min(ROOM.most, Math.round((top - cap) * ROOM.share)));
}
/** The lowest each ceiling can be right now: the table's floor, lifted by anything linked to it. */
export function floorOf(t: BuilderTable, body: Body, ceil: Ratings, k: string, pie?: Pie): number {
  let lo = t.floor(k, body);
  for (const l of t.links) if (l.b === k) lo = Math.max(lo, Math.round(t.floor(k, body) + Math.max(0, (ceil[l.a] ?? t.floor(l.a, body)) - t.floor(l.a, body)) * l.ratio));
  return Math.min(Math.round(lo), maxOf(t, body, k, pie));
}
/** Points a build has used. What a link raised is free: that's what the link is. */
export function spent(t: BuilderTable, b: Build): number {
  return attrsOf(t).reduce((n, k) => n + Math.max(0, t.cost(k, floorOf(t, b.body, b.ceil, k, b.pie), b.ceil[k] ?? 0, b.body)), 0);
}
/** Share of a full pie's cost a build may spend: he can't fill every slice to its limit, so where it goes still matters. */
export const POOL_SHARE = 0.76;
/** Points this build has to spend. With a pie it follows how the pie is cut, so no cut is short of points and none has them to burn. */
export function poolOf(t: BuilderTable, b: Pick<Build, "body" | "pie">): number {
  if (!b.pie) return t.pool;
  const pie = b.pie;
  return Math.round(attrsOf(t).reduce((n, k) => n + t.cost(k, Math.round(t.floor(k, b.body)), sliceMax(t, b.body, k, pie), b.body), 0) * (t.pies.share ?? POOL_SHARE));
}
export const left = (t: BuilderTable, b: Build) => poolOf(t, b) - spent(t, b);

/** A build with nothing spent. */
export function blankBuild(t: BuilderTable, body?: Body, pie?: Pie): Build {
  const ht = Math.round((t.height[0] + t.height[1]) / 2);
  const mid = ([a, b]: [number, number]) => Math.round((a + b) / 2);
  const bd = body ?? { ht, wt: mid(t.weight(ht)), arm: mid(t.arm(ht)), hand: "right" as const };
  return { pos: t.pos, body: bd, ceil: Object.fromEntries(attrsOf(t).map((k) => [k, Math.round(t.floor(k, bd))])), ...(pie ? { pie } : {}) };
}

/** Pulls a build back inside the rules after its body, its pie or a slider moved: body in range, ceilings between floor and maximum, never over the pool. */
export function settle(t: BuilderTable, b: Build, keep?: string): Build {
  const ht = clamp(b.body.ht, ...t.height);
  const body: Body = { ...b.body, ht, wt: clamp(b.body.wt, ...t.weight(ht)), arm: clamp(b.body.arm, ...t.arm(ht)) };
  const ceil: Ratings = {};
  for (const k of attrsOf(t)) ceil[k] = clamp(Math.round(b.ceil[k] ?? 0), Math.round(t.floor(k, body)), maxOf(t, body, k, b.pie));
  // Ties chain (handle lifts speed with ball, which lifts speed), so it takes a few passes.
  for (let i = 0; i < 5; i++) for (const k of attrsOf(t)) ceil[k] = Math.max(ceil[k]!, floorOf(t, body, ceil, k, b.pie));
  const out: Build = { pos: t.pos, body, ceil, ...(b.pie ? { pie: b.pie } : {}) };
  // A new body can cost more. Take points off the dearest ceilings first, and off the one he's holding last.
  let guard = 3000;
  while (left(t, out) < 0 && guard--) {
    const can = attrsOf(t).filter((k) => ceil[k]! > floorOf(t, body, ceil, k, b.pie));
    if (!can.length) break;
    const top = can.filter((k) => k !== keep).sort((x, y) => ceil[y]! - ceil[x]!)[0] ?? can[0]!;
    ceil[top]!--;
  }
  return out;
}

/**
 * Spends the points for him: every attribute goes the same share of the way to its limit, the ones in his bigger slices
 * and the ones his position lives on (`lean`) a little further, and what is left over tops those up.
 */
export function fill(t: BuilderTable, b: Build, lean: Record<string, number> = {}, /** Keep what he has already raised and spend only what is left. */ keep = false): Build {
  const pie = b.pie ?? evenPie(t);
  const base = keep ? settle(t, b) : blankBuild(t, b.body, b.pie);
  const attrs = attrsOf(t);
  const push = (k: string) => {
    const at = sliceOf(t, k);
    return (at ? Math.min(1.15, 0.85 + ((pie[at.kind][at.slice.k] ?? 0) * at.n) / 100 * 0.15) : 1) * (lean[k] ?? 1);
  };
  const by = Object.fromEntries(attrs.map((k) => [k, push(k)]));
  // Spent for him, a rating stops at what its slice opens: the room past that is his to use, and the builds the game
  // makes for itself stay exactly as strong as they were.
  const aim = Object.fromEntries(attrs.map((k) => [k, b.pie ? sliceMax(t, b.body, k, b.pie) : maxOf(t, b.body, k)]));
  const at = (u: number): Build => {
    const ceil = Object.fromEntries(attrs.map((k) => [k, Math.round(base.ceil[k]! + Math.max(0, aim[k]! - base.ceil[k]!) * Math.min(1, u * by[k]!))]));
    for (let i = 0; i < 4; i++) for (const l of t.links) ceil[l.b] = Math.max(ceil[l.b]!, floorOf(t, b.body, ceil, l.b, b.pie));
    return { ...base, ceil };
  };
  let [lo, hi] = [0, 1.6];
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (left(t, at(mid)) < 0) hi = mid;
    else lo = mid;
  }
  let out = at(lo);
  for (const k of [...attrs].sort((x, y) => by[y]! - by[x]!)) if (left(t, out) >= 1 && out.ceil[k]! < aim[k]!) out = setCeil(t, out, k, Math.min(aim[k]!, out.ceil[k]! + 2));
  return out;
}

/** Spends what he has left for him and keeps everything he raised himself. */
export const fillRest = (t: BuilderTable, b: Build): Build => fill(t, b, {}, true);

/**
 * The best overall these points can buy: every point goes where it lifts the overall most. Nobody builds exactly this,
 * but it is the honest top of the scale for his pie and his body.
 */
const bests = new Map<string, number>();
export function bestOverall(t: BuilderTable, b: Pick<Build, "body" | "pie">): number {
  const key = `${t.pos}|${b.body.ht}|${b.body.wt}|${b.body.arm}|${b.pie ? `${Object.values(b.pie.skill).join()}|${Object.values(b.pie.body).join()}` : ""}`;
  const had = bests.get(key);
  if (had !== undefined) return had;
  const attrs = attrsOf(t);
  const blank = blankBuild(t, b.body, b.pie);
  // What a point of each rating is worth to the overall, measured: everything at 70, then this one alone ten higher and ten lower.
  const flat = (k?: string, by = 0) => t.overall(Object.fromEntries(attrs.map((x) => [x, 70 + (x === k ? by : 0)])));
  const worth = Object.fromEntries(attrs.map((k) => [k, Math.max(0, flat(k, 12) - flat(k, -12)) + 0.01]));
  const ceil = { ...blank.ceil };
  let pool = poolOf(t, blank);
  for (let guard = 0; guard < 4000; guard++) {
    let pick = "";
    let rate = 0;
    let price = 0;
    for (const k of attrs) {
      if (ceil[k]! >= maxOf(t, b.body, k, b.pie)) continue;
      const c = Math.max(0.01, t.cost(k, ceil[k]!, ceil[k]! + 1, b.body));
      if (c <= pool && worth[k]! / c > rate) [rate, pick, price] = [worth[k]! / c, k, c];
    }
    if (!pick) break;
    ceil[pick]!++;
    pool -= price;
  }
  // Ties lift some ratings for nothing, and the position's own way of spending may still beat this one.
  const out = Math.max(t.overall(settle(t, { ...blank, ceil }).ceil), t.overall(t.fill(blank).ceil));
  if (bests.size > 400) bests.clear();
  bests.set(key, out);
  return out;
}

/** Moves one slider as far toward `to` as the rules and the points allow. */
export function setCeil(t: BuilderTable, b: Build, k: string, to: number): Build {
  const goal = clamp(Math.round(to), floorOf(t, b.body, b.ceil, k, b.pie), maxOf(t, b.body, k, b.pie));
  const at = (v: number) => {
    const ceil = { ...b.ceil, [k]: v };
    // Whatever was only being held up by a tie moves with it, up or down, all the way along the chain.
    const held = new Set(t.links.map((l) => l.b).filter((x) => x !== k && (b.ceil[x] ?? 0) <= floorOf(t, b.body, b.ceil, x, b.pie)));
    for (const x of held) ceil[x] = Math.round(t.floor(x, b.body));
    for (let i = 0; i < 6; i++) for (const l of t.links) if (l.b !== k) ceil[l.b] = Math.max(ceil[l.b] ?? 0, floorOf(t, b.body, ceil, l.b, b.pie));
    return { ...b, ceil };
  };
  let v = goal;
  while (v > (b.ceil[k] ?? 0) && left(t, at(v)) < 0) v--;
  return at(v);
}

// ---------------------------------------------------------------- growing

/** Growth worth this much raises an attribute by one point, when it's this close to its ceiling. The last few points come slowest. */
function need(now: number, ceil: number): number {
  const gap = ceil - now;
  return (3.2 + Math.max(0, now - 60) * 0.16) * (gap <= 4 ? 1.9 : gap <= 10 ? 1.3 : 1);
}
const wearDrag = (wear: number) => 1 - Math.max(0, wear - 40) / 150;

export interface Gain {
  k: string;
  from: number;
  to: number;
}
/** Adds growth to attributes. Anything past a ceiling is lost. */
export function feed(p: CareerPlayer, add: Record<string, number>): { player: CareerPlayer; gains: Gain[] } {
  const now = { ...p.now };
  const part = { ...p.part };
  const gains: Gain[] = [];
  for (const [k, v] of Object.entries(add)) {
    if (!(k in now) || v <= 0) continue;
    const from = now[k]!;
    const cap = p.ceil[k] ?? from;
    let f = (part[k] ?? 0) + v / need(from, cap);
    while (f >= 1 && now[k]! < cap) {
      f = (f - 1) * (need(now[k]!, cap) / need(now[k]! + 1, cap));
      now[k]!++;
    }
    part[k] = now[k]! >= cap ? 0 : f;
    if (now[k] !== from) gains.push({ k, from, to: now[k]! });
  }
  return { player: { ...p, now, part }, gains };
}

/**
 * What a game does to him. `coaching` is how good the staff is with each growth group (1 = ordinary, 1.3 = the best).
 * Sim gives about 70 percent: playing always pays best.
 */
export function growFrom(p: CareerPlayer, r: GameResult, kit: EngineKit, coaching: Record<string, number> = {}): { player: CareerPlayer; gains: Gain[] } {
  const { gain } = kit.growth.age(p.pos, p.age);
  const add: Record<string, number> = {};
  for (const e of r.growth) {
    const g = kit.growth.groups[e.group];
    if (!g) continue;
    const by = e.amount * gain * wearDrag(p.wear) * (coaching[e.group] ?? 1) * (r.mode === "sim" ? 0.7 : 1);
    for (const [k, share] of Object.entries(g)) add[k] = (add[k] ?? 0) + by * share;
  }
  const out = feed({ ...p, wear: clamp(p.wear + r.wear, 0, 100) }, add);
  return out;
}

/** A year older: the body fades by the table's rate, faster with heavy wear, and how far it can come back drops with it. Skill never fades. */
export function birthday(p: CareerPlayer, kit: EngineKit): CareerPlayer {
  const { fade } = kit.growth.age(p.pos, p.age + 1);
  const now = { ...p.now };
  const part = { ...p.part };
  const ceil = { ...p.ceil };
  if (fade > 0)
    for (const k of kit.growth.physical) {
      if (!(k in now)) continue;
      const f = (part[k] ?? 0) - fade * (1 + Math.max(0, p.wear - 50) / 100);
      const drop = Math.ceil(-Math.min(0, f));
      now[k] = Math.max(25, now[k]! - drop);
      part[k] = f + drop;
      // Training wins back about a third of what a year takes, never all of it.
      if (ceil[k] !== undefined) ceil[k] = Math.max(now[k]!, Math.min(ceil[k]!, now[k]! + Math.max(1, Math.round(drop / 3))));
    }
  return { ...p, age: p.age + 1, now, part, ceil };
}

/** One training point: a whole point where he's far from his ceiling, less where he's near. */
export function place(p: CareerPlayer, k: string): CareerPlayer {
  if (p.points < 1 || (p.now[k] ?? 0) >= (p.ceil[k] ?? 0)) return p;
  return { ...feed(p, { [k]: 5 }).player, points: p.points - 1 };
}
/** What a ceiling raise is worth here: less the higher it already is. */
export const breakWorth = (ceil: number) => (ceil >= 95 ? 1 : ceil >= 88 ? 2 : ceil >= 80 ? 3 : 4);
/** How far past what his pie allows a raise can take a skill: a weak slice gets a little better, it never becomes a strength. */
export const RAISE_PAST = 5;
export const buildOf = (p: Pick<CareerPlayer, "pos" | "body" | "ceil" | "pie">): Build => ({ pos: p.pos, body: p.body, ceil: p.ceil, ...(p.pie ? { pie: p.pie } : {}) });
/** The highest feats can ever take a ceiling. */
export const raiseMax = (t: BuilderTable | undefined, p: Pick<CareerPlayer, "body" | "pie">, k: string) => (t && p.pie && sliceOf(t, k) ? Math.min(99, maxOf(t, p.body, k, p.pie) + RAISE_PAST) : 99);
export function breakthrough(p: CareerPlayer, k: string, t?: BuilderTable): CareerPlayer {
  const c = p.ceil[k];
  const top = raiseMax(t, p, k);
  if (p.breaks < 1 || c === undefined || c >= top) return p;
  return { ...p, breaks: p.breaks - 1, ceil: { ...p.ceil, [k]: Math.min(top, c + breakWorth(c)) } };
}

/** The offseason re-tool: this many builder points may move between ceilings. */
export const retoolPoints = (t: BuilderTable, b?: Pick<Build, "body" | "pie">) => Math.round((b ? poolOf(t, b) : t.pool) * 0.1);
/** Is this new set of ceilings an allowed re-tool? Same body, same pie, no more points than before, and no more than a tenth of the pool moved. */
export function retoolOk(t: BuilderTable, was: Build, to: Build): boolean {
  const down = attrsOf(t).reduce((n, k) => n + Math.max(0, t.cost(k, to.ceil[k] ?? 0, was.ceil[k] ?? 0, was.body)), 0);
  return down <= retoolPoints(t, was) && spent(t, to) <= Math.max(poolOf(t, was), spent(t, was)) + 0.001 && attrsOf(t).every((k) => (to.ceil[k] ?? 0) <= Math.max(was.ceil[k] ?? 0, maxOf(t, was.body, k, was.pie)));
}

// ---------------------------------------------------------------- badges

type Need = { need: Ratings; body?: BadgeDef["tiers"][number]["body"] };
export function meets(p: Pick<CareerPlayer, "body">, r: Ratings, n: Need): boolean {
  const b = n.body ?? {};
  return (
    Object.entries(n.need).every(([k, v]) => (r[k] ?? 0) >= v) &&
    p.body.ht >= (b.minHt ?? 0) && p.body.ht <= (b.maxHt ?? 999) && p.body.wt >= (b.minWt ?? 0) && p.body.wt <= (b.maxWt ?? 999) && p.body.arm >= (b.minArm ?? 0)
  );
}
export const canHave = (d: BadgeDef, p: Pick<CareerPlayer, "pos">) => !d.positions || d.positions.includes(p.pos);

/** The rarity his progress and ratings give him. Legend needs the pros and a feat; the core passes `feats` = badge ids with one. */
export function tierFor(d: BadgeDef, p: CareerPlayer, xp: number, stage: Stage, feats: ReadonlySet<string>): Tier {
  let t = 0;
  for (let i = 0; i < d.tiers.length; i++) {
    const x = d.tiers[i]!;
    if (xp < x.xp || !meets(p, p.now, x)) break;
    if (i === 4 && (stage !== "pro" || !feats.has(d.id))) break;
    t = i + 1;
  }
  return t as Tier;
}
/** What a rarity asks for at his level: Bronze is easier to reach in high school and college, where everyone's ratings are lower. */
export function needAt(d: BadgeDef, i: number, stage: Stage): Need {
  const x = d.tiers[i]!;
  const ease = i > 0 ? 0 : stage === "hs" ? 14 : stage === "college" || stage === "predraft" ? 7 : 0;
  return ease ? { ...x, need: Object.fromEntries(Object.entries(x.need).map(([k, v]) => [k, v - ease])) } : x;
}
/** With a pie: the rarity his ratings and body allow, whatever he has done. Legend still takes the pros and a feat. */
export function reach(d: BadgeDef, p: CareerPlayer, stage: Stage, feats: ReadonlySet<string>): Tier {
  let t = 0;
  while (t < 5 && meets(p, p.now, needAt(d, t, stage)) && (t < 4 || (stage === "pro" && feats.has(d.id)))) t++;
  return t as Tier;
}
export interface BadgeUp {
  id: string;
  from: Tier;
  to: Tier;
}
/** Adds a game's badge progress. A badge never drops here, except a body badge whose body is gone (one step at a time). */
export function badgesAfter(p: CareerPlayer, xp: Record<string, number>, kit: Pick<EngineKit, "badges">, stage: Stage, feats: ReadonlySet<string> = new Set()): { player: CareerPlayer; ups: BadgeUp[] } {
  const badges = { ...p.badges };
  const ups: BadgeUp[] = [];
  for (const d of kit.badges) {
    // With a pie, playing fills his badge points (badge-points.ts); how high a badge can go is his ratings' business.
    if (p.pie && d.kind === "skill") {
      if (!canHave(d, p)) continue;
      const was = badges[d.id];
      const tier = reach(d, p, stage, feats);
      const total = Math.min((was?.xp ?? 0) + (xp[d.id] ?? 0), d.tiers[4]!.xp);
      if (total || tier || was) badges[d.id] = { xp: total, tier };
      // One he's wearing can go higher now.
      if (was && tier > was.tier && p.loadouts.some((l) => l.includes(d.id))) ups.push({ id: d.id, from: was.tier, to: tier });
      continue;
    }
    if (p.pie && d.kind === "signature") continue;
    const had = badges[d.id] ?? { xp: 0, tier: 0 as Tier };
    const add = xp[d.id] ?? 0;
    if (!add && !had.xp) continue;
    if (!canHave(d, p)) continue;
    const total = Math.min(had.xp + add, d.tiers[4]!.xp);
    const can = tierFor(d, p, total, stage, feats);
    const body = Object.keys(d.tiers[Math.max(0, had.tier - 1)]!.need).some((k) => (p.now[k] ?? 0) < d.tiers[Math.max(0, had.tier - 1)]!.need[k]! - 3);
    const tier = (can > had.tier ? can : had.tier > 1 && body ? had.tier - 1 : had.tier) as Tier;
    badges[d.id] = { xp: total, tier };
    if (tier !== had.tier) ups.push({ id: d.id, from: had.tier, to: tier });
  }
  return { player: { ...p, badges }, ups };
}

/** Badge points he can wear: small in high school, large for a veteran. */
export function budget(stage: Stage, proYears: number, ovr: number): number {
  const base = stage === "hs" ? 6 : stage === "college" || stage === "predraft" ? 10 : 14 + Math.min(8, proYears);
  return base + Math.max(0, Math.floor((ovr - 78) / 4));
}
export function loadCost(ids: string[], p: CareerPlayer, defs: BadgeDef[]): number {
  return ids.reduce((n, id) => {
    const t = p.badges[id]?.tier ?? 0;
    const d = defs.find((x) => x.id === id);
    return n + (d && t ? d.cost[t - 1]! : 0);
  }, 0);
}
/** Puts a badge on or takes it off. Unchanged if it doesn't fit. */
export function toggleBadge(p: CareerPlayer, id: string, defs: BadgeDef[], max: number): CareerPlayer {
  const cur = p.loadouts[p.loadout] ?? [];
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  if (next.length > cur.length && (!p.badges[id]?.tier || loadCost(next, p, defs) > max)) return p;
  return { ...p, loadouts: p.loadouts.map((l, i) => (i === p.loadout ? next : l)) };
}

export const animOpen = (a: AnimSet, p: CareerPlayer) => a.free || (sliceOk(a, p.pie) && meets(p, p.now, a));

// ---------------------------------------------------------------- what people call him, and what it all adds up to

const last = (f: FiledFact[], k: string) => f.filter((x) => x.k === k).at(-1);
const count = (f: FiledFact[], k: string, since = -Infinity) => f.filter((x) => x.k === k && x.s >= since).length;

/** Labels the media uses, worked out from what happened. Strongest first. */
export function labelsOf(f: FiledFact[], now: { stage: Stage; season: number; ovr: number }): string[] {
  const out: string[] = [];
  const pick = last(f, "draft.pick");
  const undrafted = last(f, "draft.undrafted");
  const years = pick || undrafted ? now.season - (pick ?? undrafted)!.s : 0;
  const honors = count(f, "allpro") * 2 + count(f, "allstar") + count(f, "mvp") * 3;
  if (now.stage === "pro") {
    if (typeof pick?.v === "number") {
      if (years >= 1 && ((pick.v > 60 && now.ovr >= 80) || (pick.v > 20 && honors >= 1))) out.push("steal");
      if (years >= 2 && pick.v <= 10 && now.ovr < 76 && !honors) out.push("bust");
    }
    if (undrafted && now.ovr >= 78) out.push("steal");
  }
  if (f.filter((x) => x.k === "game.big" && x.v === "clutch").length >= 3) out.push("clutch");
  if (f.filter((x) => x.k === "injury" && x.s >= now.season - 2).length >= 3) out.push("injury-prone");
  if (count(f, "transfer") >= 2 || count(f, "trade") >= 3) out.push("journeyman");
  if (count(f, "title") && honors === 0 && now.stage === "pro") out.push("winner");
  if (count(f, "captain")) out.push("captain");
  if (honors >= 4) out.push("star");
  return out;
}

export interface Legacy {
  score: number;
  /** Where the points came from, biggest first. */
  parts: { t: string; v: number }[];
}
/** College counts for a little; the pros are what a legacy is. A first-ballot career is about 100. */
export function legacyOf(f: FiledFact[], lines: SeasonLine[]): Legacy {
  const pro = lines.filter((l) => l.stage === "pro");
  const n = (k: string, v?: string) => f.filter((x) => x.k === k && (v === undefined || x.v === v)).length;
  const parts = [
    { t: "Most valuable player awards", v: n("mvp") * 18 },
    { t: "All-pro seasons", v: n("allpro") * 7 },
    { t: "All-star seasons", v: n("allstar") * 3 },
    { t: "Championships", v: Math.min(30, n("title", "pro") * 10) },
    { t: "Records", v: n("record") * 4 },
    { t: "Milestones", v: Math.min(14, n("milestone") * 0.7) },
    { t: "Seasons at a high level", v: pro.reduce((s, l) => s + Math.max(0, l.ovr - 82) * 0.3, 0) },
    { t: "Years in the league", v: Math.min(8, pro.length * 0.6) },
    { t: "College", v: Math.min(8, n("allamerican") * 2 + n("title", "national") * 3 + n("award") * 0.5) },
  ].filter((x) => x.v > 0);
  return { score: Math.round(parts.reduce((s, x) => s + x.v, 0)), parts: parts.sort((a, b) => b.v - a.v).map((x) => ({ ...x, v: Math.round(x.v) })) };
}
/** The vote: 80 percent gets in. A borderline career waits. `u` is a seeded 0…1 for the room's mood; `year` counts ballots from 1. */
export function hofVote(score: number, year: number, u: number): { pct: number; inn: boolean } {
  const x = (score - 62 + (year - 1) * 2.2) / 11 + (u - 0.5) * 0.5;
  const pct = Math.round(clamp(100 / (1 + Math.exp(-x - 0.9)), 1, score >= 105 ? 100 : 99));
  return { pct, inn: pct >= 80 };
}

export const levelOf = (stage: Stage): Level => (stage === "hs" ? "hs" : stage === "pro" || stage === "retired" ? "pro" : "college");
