/**
 * Rebuild NBA — who plays and when. Turns a roster into a rotation (starters, minutes for each
 * player, a 48-minute substitution grid of two-minute slots, a closing five) that the engine runs.
 * The same code sets up computer teams and fills in for the user when a plan is on "auto" or a
 * player in the plan can't go.
 */
import type { SideInput } from "./engine";
import type { NPlayer, NPos } from "./types";

export const SLOTS = 24;
export const SLOT_MIN = 2;

/** A team's plan: the order players come off the bench after the five starters, and minutes for each. */
export interface RotationPlan {
  /** Player ids, starters first (five), then the bench in order. */
  ids: string[];
  /** Target minutes by player id. Players not listed don't play unless someone is out. */
  min: Record<string, number>;
  /** Closing five (ids). Empty = the coach picks. */
  close?: string[];
}

const isBig = (p: NPlayer) => p.p === "C" || p.p === "PF";
const isGuard = (p: NPlayer) => p.p === "PG" || p.p === "SG";
const canHandle = (p: NPlayer) => p.p === "PG" || p.p2 === "PG" || (isGuard(p) && p.a.hnd >= 72) || (p.a.hnd >= 84 && p.a.pas >= 78);
const canCenter = (p: NPlayer) => p.p === "C" || p.p2 === "C" || (p.p === "PF" && p.ht >= 81);

/** How much a coach wants a player on the floor: his rating, nudged by the role he's been promised. */
export function playValue(p: NPlayer): number {
  return p.ovr + ((p.want ?? 18) - 20) * 0.22 - (p.fat ?? 0) * 0.03;
}

const POS_ORDER: NPos[] = ["PG", "SG", "SF", "PF", "C"];

/** Best five that can share a floor: a ball handler, a center, and no more than three guards or three bigs. */
export function bestFive(pool: NPlayer[], value: (p: NPlayer) => number = playValue): NPlayer[] {
  const sorted = [...pool].sort((a, b) => value(b) - value(a));
  const five: NPlayer[] = [];
  const handler = sorted.find(canHandle);
  const center = sorted.find((p) => canCenter(p) && p !== handler);
  if (handler) five.push(handler);
  if (center) five.push(center);
  for (const p of sorted) {
    if (five.length >= 5) break;
    if (five.includes(p)) continue;
    const guards = five.filter(isGuard).length + (isGuard(p) ? 1 : 0);
    const bigs = five.filter(isBig).length + (isBig(p) ? 1 : 0);
    if (guards > 3 || bigs > 3) continue;
    five.push(p);
  }
  for (const p of sorted) {
    if (five.length >= 5) break;
    if (!five.includes(p)) five.push(p);
  }
  return five.sort((a, b) => POS_ORDER.indexOf(a.p) - POS_ORDER.indexOf(b.p) || a.ht - b.ht);
}

/** Minutes template by rotation spot (starters 1–5, bench 6–11), shaped by how good each player is. */
const TEMPLATE = [35, 33.5, 32, 30, 27.5, 24.5, 20.5, 16.5, 12, 7.5];

/** A coach's own rotation for the players available tonight. */
export function autoPlan(avail: NPlayer[], depth = 10, value: (p: NPlayer) => number = playValue): RotationPlan {
  const starters = bestFive(avail, value);
  const startersByValue = [...starters].sort((a, b) => value(b) - value(a));
  const bench = avail.filter((p) => !starters.includes(p)).sort((a, b) => value(b) - value(a));
  const order = [...startersByValue, ...bench];
  const min: Record<string, number> = {};
  const n = Math.min(order.length, Math.max(8, depth));
  let total = 0;
  const raw: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = order[i]!;
    let m = TEMPLATE[i] ?? 0;
    // Stars carry more, old legs and tired legs a little less, and a big talent gap shortens the bench.
    m += Math.max(-3, Math.min(3.5, (p.ovr - (i < 5 ? 80 : 72)) * 0.22));
    if (p.age >= 35) m -= (p.age - 34) * 1.1;
    if ((p.fat ?? 0) > 60) m -= 2;
    m = Math.max(i < 8 ? 8 : 0, Math.min(38.5, m));
    raw.push(m);
    total += m;
  }
  // Scale to 240, holding everyone under a cap.
  let scale = 240 / total;
  for (let pass = 0; pass < 4; pass++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Math.min(38.5, raw[i]! * scale);
    if (Math.abs(sum - 240) < 0.5) break;
    scale *= 240 / sum;
  }
  for (let i = 0; i < n; i++) min[order[i]!.id] = Math.round(Math.min(38.5, raw[i]! * scale) * 2) / 2;
  return { ids: [...starters, ...bench].map((p) => p.id), min };
}

/** Fix up a saved plan for tonight: drop players who can't go, fill their minutes from the next men up. */
export function planFor(avail: NPlayer[], plan: RotationPlan | null | undefined): RotationPlan {
  if (!plan || plan.ids.length < 5) return autoPlan(avail);
  const byId = new Map(avail.map((p) => [p.id, p]));
  const ids = plan.ids.filter((id) => byId.has(id));
  const missingStarters = plan.ids.slice(0, 5).filter((id) => !byId.has(id)).length;
  if (ids.length < 5) return autoPlan(avail);
  const min: Record<string, number> = {};
  let total = 0;
  for (const id of ids) {
    const m = plan.min[id] ?? 0;
    if (m > 0) {
      min[id] = m;
      total += m;
    }
  }
  // Players not in the plan come in after everyone who is.
  const rest = avail.filter((p) => !ids.includes(p.id)).sort((a, b) => playValue(b) - playValue(a));
  const order = [...ids, ...rest.map((p) => p.id)];
  // A missing starter: the best bench player who fits moves up.
  if (missingStarters) {
    const keep = order.slice(0, 5 - missingStarters).map((id) => byId.get(id)!);
    const others = order.slice(5 - missingStarters).map((id) => byId.get(id)!);
    const five = bestFive([...keep, ...others], (p) => (keep.includes(p) ? 200 : 0) + (min[p.id] ?? 0) * 2 + playValue(p));
    const fiveIds = five.map((p) => p.id);
    order.sort((a, b) => Number(fiveIds.includes(b)) - Number(fiveIds.includes(a)));
  }
  // Hand out the missing minutes, most to those already playing the most (up to 38), then down the bench.
  let short = 240 - total;
  if (short > 0.5) {
    for (const id of order) {
      if (short <= 0.5) break;
      const cur = min[id] ?? 0;
      const room = Math.min(38 - cur, cur > 0 ? Math.max(4, short * 0.4) : Math.min(short, 14));
      if (room <= 0) continue;
      const add = Math.min(short, room);
      min[id] = cur + add;
      short -= add;
    }
    for (const id of order) {
      if (short <= 0.5) break;
      const cur = min[id] ?? 0;
      const add = Math.min(short, 40 - cur);
      if (add > 0) {
        min[id] = cur + add;
        short -= add;
      }
    }
  } else if (short < -0.5) {
    const k = 240 / total;
    for (const id of Object.keys(min)) min[id] = min[id]! * k;
  }
  const out: RotationPlan = { ids: order, min };
  if (plan.close) out.close = plan.close.filter((id) => byId.has(id));
  return out;
}

/**
 * The substitution grid: for each two-minute slot, which five are on the floor. Starters open
 * both halves, the bench bridges the first and second quarters and the third and fourth, and
 * the best players close. Every slot keeps a ball handler and a big on the floor when the roster allows.
 */
export function buildGrid(players: NPlayer[], order: number[], mins: number[]): number[][] {
  const n = players.length;
  const need = mins.map((m) => m / SLOT_MIN);
  const stint = new Array<number>(n).fill(0);
  const sat = new Array<number>(n).fill(9);
  const starters = order.slice(0, 5);
  const closers = [...order].sort((a, b) => mins[b]! - mins[a]!).slice(0, 5);
  const grid: number[][] = [];
  let prev: number[] = [];
  for (let s = 0; s < SLOTS; s++) {
    const left = SLOTS - s;
    const qSlot = s % 6;
    const score = (i: number) => {
      const nd = need[i]!;
      if (nd <= 0.2) return -5 + nd;
      let v = nd / left;
      const on = prev.includes(i);
      const maxStint = mins[i]! >= 33 ? 6 : mins[i]! >= 26 ? 5 : mins[i]! >= 18 ? 4 : 3;
      if (on && stint[i]! < maxStint) v += 0.3;
      if (on && stint[i]! >= maxStint) v -= 0.55;
      if (!on && sat[i]! < 2 && s > 0) v -= 0.3;
      if ((s === 0 || s === 12) && starters.includes(i)) v += 5;
      if (s >= 21 && closers.includes(i)) v += 0.7;
      // Starters rest late in the first and third quarters, early in the second and fourth.
      if (starters.includes(i) && mins[i]! < 37 && ((s < 6 && qSlot >= 4) || (s >= 6 && s < 12 && qSlot <= 1) || (s >= 12 && s < 18 && qSlot >= 4) || (s >= 18 && qSlot === 0))) v -= 0.22;
      return v;
    };
    const ranked = Array.from({ length: n }, (_, i) => i)
      .filter((i) => need[i]! > 0 || mins[i]! > 0)
      .sort((a, b) => score(b) - score(a));
    let five = ranked.slice(0, 5);
    if (five.length < 5) for (const i of order) if (five.length < 5 && !five.includes(i)) five.push(i);
    const fix = (ok: (p: NPlayer) => boolean, keep: (p: NPlayer) => boolean) => {
      if (five.some((i) => ok(players[i]!))) return;
      const cand = ranked.find((i) => !five.includes(i) && ok(players[i]!) && need[i]! > 0);
      if (cand === undefined) return;
      for (let k = five.length - 1; k >= 0; k--) {
        if (!keep(players[five[k]!]!)) {
          five[k] = cand;
          return;
        }
      }
    };
    fix(canHandle, canCenter);
    fix(canCenter, canHandle);
    five = five.slice(0, 5);
    for (let i = 0; i < n; i++) {
      if (five.includes(i)) {
        need[i]! -= 1;
        stint[i] = prev.includes(i) ? stint[i]! + 1 : 1;
        sat[i] = 0;
      } else {
        stint[i] = 0;
        sat[i]!++;
      }
    }
    grid.push(five);
    prev = five;
  }
  return grid;
}

export interface SideOptions {
  pace?: number;
  three?: number;
  offB?: number;
  defB?: number;
  b2b?: boolean;
}

/** Everything the engine needs for one team tonight. `indexOf` gives a player's index in the league's list. */
export function buildSide(t: number, avail: NPlayer[], indexOf: (p: NPlayer) => number, plan: RotationPlan | null | undefined, opts: SideOptions = {}): SideInput {
  const fixed = planFor(avail, plan);
  const byId = new Map(avail.map((p, i) => [p.id, i]));
  const order = fixed.ids.map((id) => byId.get(id)!).filter((i) => i !== undefined);
  const mins = avail.map((p) => fixed.min[p.id] ?? 0);
  const grid = buildGrid(avail, order, mins);
  let close: number[] = [];
  if (fixed.close && fixed.close.length === 5) close = fixed.close.map((id) => byId.get(id)!).filter((i) => i !== undefined);
  if (close.length < 5) {
    const playing = order.filter((i) => mins[i]! >= 12).map((i) => avail[i]!);
    close = bestFive(playing.length >= 5 ? playing : avail, (p) => p.ovr + (fixed.min[p.id] ?? 0) * 0.15 + (p.a.ft - 70) * 0.04).map((p) => byId.get(p.id)!);
  }
  const byMin = [...order].sort((a, b) => mins[a]! - mins[b]!);
  const deep = byMin.slice(0, 5);
  const side: SideInput = { t, pl: avail, idx: avail.map(indexOf), grid, close, deep, order, pace: opts.pace ?? 0, three: opts.three ?? 0, offB: opts.offB ?? 0, defB: opts.defB ?? 0 };
  if (opts.b2b) side.b2b = true;
  return side;
}
