/**
 * Rebuild NBA — the user's hand on the rotation: starters, minutes, the order off the bench.
 * The coach's own plan (rotation.ts autoPlan) is the starting point; every change here is
 * saved on the team and used from the next game on.
 */
import { available } from "./league";
import { autoPlan, buildGrid, planFor, type RotationPlan } from "./rotation";
import type { NbaSave } from "./save";
import type { NPlayer } from "./types";

export interface RotationView {
  /** Players who can dress tonight, in plan order (starters first). */
  order: NPlayer[];
  min: Record<string, number>;
  total: number;
  /** On-floor slots by player id (24 two-minute slots). */
  on: Record<string, boolean[]>;
  auto: boolean;
  /** Players in the saved plan who can't go tonight. */
  missing: NPlayer[];
}

export function rotationView(save: NbaSave, t = save.team): RotationView {
  const avail = available(save, t);
  const fo = save.fo[t]!;
  const auto = t !== save.team || save.assist.rotation || !fo.plan;
  const plan = auto ? autoPlan(avail) : planFor(avail, fo.plan);
  const byId = new Map(avail.map((p, i) => [p.id, i]));
  const orderIdx = plan.ids.map((id) => byId.get(id)!).filter((i) => i !== undefined);
  const mins = avail.map((p) => plan.min[p.id] ?? 0);
  const grid = buildGrid(avail, orderIdx, mins);
  const on: Record<string, boolean[]> = {};
  avail.forEach((p, i) => {
    on[p.id] = grid.map((five) => five.includes(i));
  });
  const missing = !auto && fo.plan ? fo.plan.ids.filter((id) => !byId.has(id) && (fo.plan!.min[id] ?? 0) > 0).map((id) => save.players.find((p) => p.id === id)).filter((p): p is NPlayer => !!p && p.t === t) : [];
  return { order: orderIdx.map((i) => avail[i]!), min: plan.min, total: Object.values(plan.min).reduce((s, v) => s + v, 0), on, auto, missing };
}

/** Take the rotation over from the coach, starting from his plan. */
export function takeOver(save: NbaSave): RotationPlan {
  const fo = save.fo[save.team]!;
  const avail = available(save, save.team);
  const plan = fo.plan ? planFor(avail, fo.plan) : autoPlan(avail);
  fo.plan = { ids: [...plan.ids], min: { ...plan.min } };
  save.assist.rotation = false;
  return fo.plan;
}

export function handBack(save: NbaSave) {
  save.assist.rotation = true;
}

export function setMinutes(save: NbaSave, id: string, m: number) {
  const plan = takeOver(save);
  const v = Math.max(0, Math.min(44, Math.round(m)));
  if (v <= 0) delete plan.min[id];
  else plan.min[id] = v;
  if (!plan.ids.includes(id)) plan.ids.push(id);
}

/** Spread the gap to 240 across everyone playing, most to those playing most. */
export function balanceMinutes(save: NbaSave) {
  const plan = takeOver(save);
  const ids = Object.keys(plan.min).filter((id) => plan.min[id]! > 0);
  const total = ids.reduce((s, id) => s + plan.min[id]!, 0);
  if (!total) return;
  const k = 240 / total;
  let sum = 0;
  for (const id of ids) {
    plan.min[id] = Math.max(1, Math.min(44, Math.round(plan.min[id]! * k)));
    sum += plan.min[id]!;
  }
  // Rounding leftovers go to (or come off) the players with the most minutes.
  const sorted = [...ids].sort((a, b) => plan.min[b]! - plan.min[a]!);
  let i = 0;
  while (sum !== 240 && i < 200) {
    const id = sorted[i % sorted.length]!;
    const step = sum < 240 ? 1 : -1;
    if (plan.min[id]! + step >= 1 && plan.min[id]! + step <= 44) {
      plan.min[id]! += step;
      sum += step;
    }
    i++;
  }
}

/** Put a bench player in the starting five in place of a starter. */
export function swapStarter(save: NbaSave, inId: string, outId: string) {
  const plan = takeOver(save);
  const a = plan.ids.indexOf(inId);
  const b = plan.ids.indexOf(outId);
  if (a < 0 || b < 0) return;
  plan.ids[a] = outId;
  plan.ids[b] = inId;
  // Trade minutes too if the new starter was playing less.
  const ma = plan.min[inId] ?? 0;
  const mb = plan.min[outId] ?? 0;
  if (ma < mb) {
    plan.min[inId] = mb;
    if (ma > 0) plan.min[outId] = ma;
    else delete plan.min[outId];
  }
}

/** Move a bench player up or down the order. */
export function moveInOrder(save: NbaSave, id: string, dir: -1 | 1) {
  const plan = takeOver(save);
  const i = plan.ids.indexOf(id);
  const j = i + dir;
  if (i < 5 || j < 5 || j >= plan.ids.length) return;
  [plan.ids[i], plan.ids[j]] = [plan.ids[j]!, plan.ids[i]!];
}

export function setClosers(save: NbaSave, ids: string[]) {
  const plan = takeOver(save);
  if (ids.length === 5) plan.close = ids;
  else delete plan.close;
}
