/**
 * Career — "Spend for me" and "Fill them for me": what he would most likely do with the points that are waiting. Pure, and nothing is
 * ever spent without his tap (the pages keep what he had, so he can take it back).
 *
 * Training points go where they do the most for a man of his position and build: how much the position's overall leans on a skill,
 * times how high he built it, eased off for a skill that already got some of this handful, so it never all goes to one.
 * Badge points go to the badges he has shown he uses, as high as his ratings and points reach. Nothing he wears comes off.
 */
import { setBadge, categories, spendOf, usedIn } from "./badge-points";
import type { BadgeDef, BuilderTable, CareerPlayer, Ratings, Stage, Tier } from "./contract";
import { attrsOf, canHave, loadCost, needAt, place, reach, toggleBadge } from "./math";
import { isIdle } from "./open";

/** How much the position's overall moves with each skill. */
function weights(t: BuilderTable): Ratings {
  const attrs = attrsOf(t);
  const flat = (k: string, by: number) => t.overall(Object.fromEntries(attrs.map((x) => [x, 70 + (x === k ? by : 0)])));
  return Object.fromEntries(attrs.map((k) => [k, Math.max(0, flat(k, 25) - flat(k, -25))]));
}

/** Every waiting training point placed, never past what is open to him. Whatever can take no more stays waiting. */
export function spendTraining(t: BuilderTable, p: CareerPlayer, open: Ratings = p.ceil): CareerPlayer {
  const w = weights(t);
  const skills = attrsOf(t).filter((k) => t.attrName[k] && !(p.open && isIdle(t, k)));
  const got: Record<string, number> = {};
  let out = p;
  for (let guard = 0; out.points >= 1 && guard < 500; guard++) {
    let pick = "";
    let most = -1;
    for (const k of skills) {
      if ((out.now[k] ?? 0) >= (open[k] ?? 0)) continue;
      // A little for every skill that is open, so points are never left over only because the position hardly counts it.
      const v = ((w[k]! + 0.05) * ((p.ceil[k] ?? 0) / 99) ** 4) / (1 + (got[k] ?? 0) * 0.35);
      if (v > most) [pick, most] = [k, v];
    }
    const next = pick ? place(out, pick, open) : out;
    if (next === out) break;
    got[pick] = (got[pick] ?? 0) + 1;
    out = next;
  }
  return out;
}

/** What moved, for the list shown after. */
export const movedBy = (t: BuilderTable, was: CareerPlayer, now: CareerPlayer) =>
  Object.keys(now.now).filter((k) => now.now[k] !== was.now[k]).map((k) => ({ k, name: t.attrName[k] ?? k, from: was.now[k] ?? 0, to: now.now[k]! }));

/** Most used first, then what his ratings carry highest, then what they carry most easily. */
function ranked(p: CareerPlayer, defs: BadgeDef[], stage: Stage, top: (d: BadgeDef) => number): BadgeDef[] {
  const spare = (d: BadgeDef) => Object.entries(needAt(d, 0, stage).need).reduce((n, [k, v], _, a) => n + ((p.now[k] ?? 0) - v) / a.length, 0);
  return defs.filter((d) => d.kind === "skill" && canHave(d, p) && top(d) > 0).sort((a, b) => (p.badges[b.id]?.xp ?? 0) - (p.badges[a.id]?.xp ?? 0) || top(b) - top(a) || spare(b) - spare(a) || (a.id < b.id ? -1 : 1));
}

/** With a pie: each category's free points put on, first up to Gold on as many as they reach, then higher on the best. */
export function fillBadges(t: BuilderTable, p: CareerPlayer, defs: BadgeDef[], stage: Stage, feats: ReadonlySet<string>): CareerPlayer {
  const list = ranked(p, defs, stage, (d) => reach(d, p, stage, feats));
  let out = p;
  for (const stop of [3, 5]) {
    for (const d of list) {
      const cat = categories(t, out, defs).find((c) => c.k === t.pies.badges[d.id]);
      if (!cat) continue;
      const on = spendOf(out);
      for (let tier = Math.min(stop, reach(d, out, stage, feats)); tier > (on[d.id] ?? 0); tier--) {
        const { [d.id]: _, ...rest } = on;
        if (usedIn(t, cat.k, rest, defs) + d.cost[tier - 1]! > cat.have) continue;
        out = setBadge(t, out, d, tier as Tier, defs, stage, feats);
        break;
      }
    }
  }
  return out;
}

/** Without a pie: one budget, and each badge is worn at what he has earned of it. */
export function fillLoadout(p: CareerPlayer, defs: BadgeDef[], stage: Stage, max: number): CareerPlayer {
  let out = p;
  for (const d of ranked(p, defs, stage, (x) => p.badges[x.id]?.tier ?? 0))
    if (!(out.loadouts[out.loadout] ?? []).includes(d.id) && loadCost([...(out.loadouts[out.loadout] ?? []), d.id], out, defs) <= max) out = toggleBadge(out, d.id, defs, max);
  return out;
}
