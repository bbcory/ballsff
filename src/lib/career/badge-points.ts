/**
 * Career mode — badge points, for a player with a pie. Both sports.
 *
 * His archetype sets how many badge points he can ever have in each category: the bigger the slice, the more. Playing
 * unlocks them, category by category (the badge progress a game gives, added up over the category). He puts them on any
 * badges in that category, as high as his ratings and body allow, and can move them whenever he likes.
 * A player made before pies keeps the old way (math.ts `budget`, `toggleBadge`). Pure.
 */
import type { BadgeDef, BuilderTable, CareerPlayer, Stage, Tier } from "./contract";
import { canHave, reach } from "./math";
import { abilitiesOf, ranked } from "./pie";

type Table = Pick<BuilderTable, "pies">;
/** Points a finished career can have on skill badges, and on body ones before a body edge adds to it. */
const SKILL_POINTS = 32;
const BODY_POINTS = 4;

export interface Category {
  /** A skill slice's key, or "body". */
  k: string;
  name: string;
  /** Points he has unlocked, and the most his archetype can have. */
  have: number;
  max: number;
  /** 0…1 of the way to the next point. */
  part: number;
}
const inCat = (t: Table, k: string, p: Pick<CareerPlayer, "pos">, defs: BadgeDef[]) => defs.filter((d) => d.kind === "skill" && canHave(d, p) && t.pies.badges[d.id] === k);

/** The most points each category can have: its slice's share, and never more than its badges could use. */
export function maxPoints(t: Table, p: Pick<CareerPlayer, "pos" | "pie">, defs: BadgeDef[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of t.pies.skill) {
    const room = inCat(t, s.k, p, defs).reduce((n, d) => n + d.cost[4], 0);
    if (room) out[s.k] = Math.min(room, Math.max(1, Math.round((SKILL_POINTS * (p.pie!.skill[s.k] ?? 0)) / 100)));
  }
  const body = inCat(t, "body", p, defs).reduce((n, d) => n + d.cost[3], 0);
  if (body) out["body"] = Math.min(body, BODY_POINTS + (abilitiesOf(t, p.pie!).edge?.level ?? 0));
  return out;
}

/** Progress in a category, per badge in it, that brings him about two thirds of the way. */
const PACE = 70;
/** His categories, biggest slice first, the body last. */
export function categories(t: Table, p: CareerPlayer, defs: BadgeDef[]): Category[] {
  if (!p.pie) return [];
  const max = maxPoints(t, p, defs);
  const order = ranked(t, p.pie, "skill");
  const rows = [...order.map((x, i) => ({ k: x.slice.k, name: x.slice.name, start: i === 0 ? 2 : i === 1 ? 1 : 0 })), { k: "body", name: "Body", start: 0 }];
  return rows
    .filter((r) => max[r.k])
    .map(({ k, name, start }) => {
      const mine = inCat(t, k, p, defs);
      const did = mine.reduce((n, d) => n + (p.badges[d.id]?.xp ?? 0), 0) / Math.sqrt(mine.length);
      const top = max[k]!;
      // Quick at first, slower toward the end; the last point does come.
      const v = Math.min(top, start + (top - start) * 1.04 * (1 - Math.exp(-did / PACE)));
      // A badge the admin gave comes with the points to wear it.
      const given = mine.reduce((n, d) => n + (d.cost[(p.admin?.badges?.[d.id] ?? 0) - 1] ?? 0), 0);
      return { k, name, have: Math.floor(v + 1e-6) + given, max: top + given, part: v >= top ? 1 : v - Math.floor(v) };
    });
}

/** What he has on in a loadout. */
export const spendOf = (p: CareerPlayer, i = p.loadout): Record<string, Tier> =>
  p.spend?.[i] ?? Object.fromEntries((p.loadouts[i] ?? []).map((id) => [id, p.badges[id]?.tier ?? 0]).filter(([, v]) => v)) as Record<string, Tier>;
export const usedIn = (t: Table, k: string, on: Record<string, Tier>, defs: BadgeDef[]) => defs.reduce((n, d) => n + (t.pies.badges[d.id] === k && on[d.id] ? d.cost[on[d.id]! - 1]! : 0), 0);

function write(p: CareerPlayer, i: number, on: Record<string, Tier>): CareerPlayer {
  const spend = p.loadouts.map((_, j) => (j === i ? on : spendOf(p, j)));
  return { ...p, spend, loadouts: spend.map((s) => Object.keys(s)) };
}
/** Puts a badge on at a rarity (0 = off). Unchanged if his ratings or his points don't reach. */
export function setBadge(t: Table, p: CareerPlayer, d: BadgeDef, tier: Tier, defs: BadgeDef[], stage: Stage, feats: ReadonlySet<string>): CareerPlayer {
  const { [d.id]: _, ...rest } = spendOf(p);
  if (!tier) return write(p, p.loadout, rest);
  const k = t.pies.badges[d.id];
  const can = reach(d, p, stage, feats);
  const cat = categories(t, p, defs).find((c) => c.k === k);
  if (tier > can || !cat || usedIn(t, cat.k, rest, defs) + d.cost[tier - 1]! > cat.have) return p;
  const next = write(p, p.loadout, { ...rest, [d.id]: tier });
  return { ...next, badges: { ...next.badges, [d.id]: { xp: next.badges[d.id]?.xp ?? 0, tier: can } } };
}

/** After growth or a year older: what he has on comes down with a rating that fell, and still fits his points. */
export function fitBadges(t: Table, p: CareerPlayer, defs: BadgeDef[], stage: Stage, feats: ReadonlySet<string>): CareerPlayer {
  const cats = categories(t, p, defs);
  const by = new Map(defs.map((d) => [d.id, d]));
  let out = p;
  p.loadouts.forEach((_, i) => {
    const on = { ...spendOf(p, i) };
    for (const id of Object.keys(on)) {
      const d = by.get(id);
      const v = d && canHave(d, p) && t.pies.badges[id] ? (Math.min(on[id]!, reach(d, p, stage, feats)) as Tier) : 0;
      if (v) on[id] = v;
      else delete on[id];
    }
    for (const c of cats) {
      const mine = () => Object.keys(on).filter((id) => t.pies.badges[id] === c.k);
      while (usedIn(t, c.k, on, defs) > c.have && mine().length) {
        const last = mine().at(-1)!;
        if (on[last]! > 1) on[last] = (on[last]! - 1) as Tier;
        else delete on[last];
      }
    }
    out = write(out, i, on);
  });
  return out;
}
/** The rarity a badge plays at: what he put on it, as far as his ratings still carry it. */
export const wornTier = (p: CareerPlayer, id: string): Tier => {
  const t = p.badges[id]?.tier ?? 0;
  return p.pie && p.spend ? (Math.min(p.spend[p.loadout]?.[id] ?? 0, t) as Tier) : t;
};
