/**
 * Rebuild — your game plan: how your team plays, every game (sims too).
 * Pure. Featured players get the ball, touch splits, balance, deep shots,
 * 4th downs, tempo, the red zone and a few defensive habits. Feeding one
 * player hard has a cost: smart defensive coordinators start doubling him.
 */
import { addTrust, hasTrait } from "./people";
import { depthOf, rosterOf, type RebuildSave } from "./season";
import type { PlanCtx } from "./sim";
import type { Player } from "./types";

export const DEFAULT_PLAN: PlanCtx = { feature: [], rb1: 0.64, qbRun: 0, balance: 0, deep: 0, fourth: null, tempo: 0, rz: "auto", shadow: false, blitz: 0, spy: 0 };

export const planOf = (save: RebuildSave): PlanCtx => save.plan ?? DEFAULT_PLAN;

export function setPlan(save: RebuildSave, patch: Partial<PlanCtx>) {
  save.plan = { ...planOf(save), ...patch, feature: [...(patch.feature ?? planOf(save).feature)].slice(0, 3) };
}

/** Feature a player (front of the list) or take him off it. */
export function toggleFeature(save: RebuildSave, id: string) {
  const f = planOf(save).feature;
  setPlan(save, { feature: f.includes(id) ? f.filter((x) => x !== id) : [id, ...f].slice(0, 3) });
}

/** Players who can be featured: your top receivers, tight ends and backs. */
export function featureChoices(save: RebuildSave): Player[] {
  const d = depthOf(save, save.team);
  const roster = new Map(rosterOf(save, save.team).map((p) => [p.id, p]));
  const ids = [...(d.WR ?? []).slice(0, 4), ...(d.TE ?? []).slice(0, 2), ...(d.RB ?? []).slice(0, 2)];
  return ids.map((id) => roster.get(id)).filter((p): p is Player => !!p);
}

/** Season target share for your pass catchers. */
export function targetShares(save: RebuildSave): { p: Player; share: number; tg: number }[] {
  const mine = rosterOf(save, save.team);
  const att = mine.reduce((t, p) => t + (save.stats[p.id]?.pa ?? 0), 0);
  return mine
    .filter((p) => (save.stats[p.id]?.tg ?? 0) > 0)
    .map((p) => ({ p, tg: save.stats[p.id]?.tg ?? 0, share: att ? (save.stats[p.id]?.tg ?? 0) / att : 0 }))
    .sort((a, b) => b.tg - a.tg);
}

/** After each week: featured players who want the ball are happy; starved ones aren't. */
export function planTrust(save: RebuildSave) {
  const plan = save.plan;
  if (!plan) return;
  for (const id of plan.feature) {
    const p = save.players.find((x) => x.id === id);
    if (p && p.t === save.team && hasTrait(p, "B")) addTrust(p, 1);
  }
  if (save.week < 6) return;
  for (const { p, share } of targetShares(save)) {
    if (!hasTrait(p, "B") || plan.feature.includes(p.id) || p.ovr < 80 || share >= 0.12) continue;
    addTrust(p, -1);
  }
}

export const LEVEL3 = (v: number, low: string, mid: string, high: string) => (v < 0 ? low : v > 0 ? high : mid);
