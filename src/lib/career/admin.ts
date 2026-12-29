/**
 * What the site admin can do to somebody's career (Cory, Dec 29, 2026). The careers live on the phone, so an
 * admin's change is a short list of operations the owner's app picks up and puts in itself, once. Pure.
 *
 * Badges, gear and moves are worked out from his ratings after every game, so what the admin sets is kept on
 * the player (`player.admin`) and wins over the working-out. null takes the admin's word back.
 */
import type { CareerPlayer, CareerSave, CareerSport, Ratings, Tier } from "./contract";

/** What the admin has set on a player. `done`: the changes already put in, so none goes in twice. */
export interface AdminKept {
  badges?: Record<string, Tier>;
  gear?: Record<string, boolean>;
  moves?: Record<string, boolean>;
  done?: string[];
}

export type Op =
  | { t: "ratings"; by: Record<string, number>; /** Only on an undo: what was open to him before. */ ceil?: Record<string, number> }
  | { t: "points"; by: number }
  | { t: "badge"; id: string; name: string; to: Tier | null; /** Only on an undo: the tier he showed before (null: he had no such badge). */ had?: Tier | null }
  | { t: "gear"; id: string; name: string; to: boolean | null }
  | { t: "move"; id: string; name: string; to: boolean | null };

export interface AdminAction {
  id: string;
  ops: Op[];
}

export const RATING = { low: 25, high: 99 } as const;
const within = (v: number) => Math.max(RATING.low, Math.min(RATING.high, Math.round(v)));

/** Which career a change is meant for: a new one made in the same spot is not it. */
export const careerIdOf = (s: Pick<CareerSave, "created"> & { player: Pick<CareerPlayer, "id"> }) => `${s.player.id}:${s.created}`;

export interface Applied {
  save: CareerSave;
  /** The operations that put back exactly what this one changed, and nothing he earned since. */
  undo: Op[];
}

/** Puts a change into the save. null: it is in already. */
export function applyAction(save: CareerSave, a: AdminAction): Applied | null {
  const kept: AdminKept = save.player.admin ?? {};
  if (kept.done?.includes(a.id)) return null;
  let p: CareerPlayer = save.player;
  const k: Required<Omit<AdminKept, "done">> = { badges: { ...kept.badges }, gear: { ...kept.gear }, moves: { ...kept.moves } };
  const undo: Op[] = [];
  const put = <T,>(map: Record<string, T>, id: string, to: T | null): T | null => {
    const was = id in map ? map[id]! : null;
    if (to === null) delete map[id];
    else map[id] = to;
    return was;
  };
  for (const op of a.ops) {
    if (op.t === "ratings") {
      const now: Ratings = { ...p.now }, ceil: Ratings = { ...p.ceil };
      const by: Record<string, number> = {}, had: Record<string, number> = {};
      for (const [r, d] of Object.entries(op.by)) {
        // Only ratings he has.
        if (now[r] === undefined) continue;
        const to = within(now[r] + d);
        by[r] = now[r] - to;
        had[r] = ceil[r] ?? now[r];
        now[r] = to;
        ceil[r] = Math.max(to, op.ceil?.[r] ?? ceil[r] ?? to);
      }
      p = { ...p, now, ceil };
      undo.push({ t: "ratings", by, ceil: had });
    } else if (op.t === "points") {
      const to = Math.max(0, p.points + Math.round(op.by));
      undo.push({ t: "points", by: p.points - to });
      p = { ...p, points: to };
    } else if (op.t === "badge") {
      const worn = p.badges[op.id];
      undo.push({ t: "badge", id: op.id, name: op.name, to: put(k.badges, op.id, op.to), had: worn?.tier ?? null });
      const tier = op.to ?? (op.had === undefined ? undefined : (op.had ?? 0));
      if (tier !== undefined) {
        const badges = { ...p.badges, [op.id]: { xp: worn?.xp ?? 0, tier } };
        // He had no such badge and nothing earned toward it since: it goes altogether.
        if (op.to === null && op.had === null && !worn?.xp) delete badges[op.id];
        p = { ...p, badges };
      }
    } else if (op.t === "gear") {
      undo.push({ ...op, to: put(k.gear, op.id, op.to) });
      // Taken away: it comes off him.
      if (op.to === false) p = unwear(p, [op.id], []);
    } else undo.push({ ...op, to: put(k.moves, op.id, op.to) });
  }
  p = { ...p, admin: { ...k, done: [...(kept.done ?? []), a.id].slice(-200) } };
  // An undo goes back in the other order.
  return { save: { ...save, player: p }, undo: undo.reverse() };
}

/** Off him: gear by "slot:option", moves by id. */
export function unwear(p: CareerPlayer, gear: readonly string[], moves: readonly string[]): CareerPlayer {
  const off = (slot: string, option: string | undefined) => gear.includes(`${slot}:${option}`);
  return {
    ...p,
    gear: Object.fromEntries(Object.entries(p.gear).map(([n, pick]) => [n, Object.fromEntries(Object.entries(pick).filter(([slot, o]) => !off(slot, o)))])),
    anims: Object.fromEntries(Object.entries(p.anims ?? {}).filter(([, id]) => !moves.includes(id))),
  };
}

/** Something was taken off him: the card says "changed", not "gave you". */
export const takes = (ops: readonly Op[]) =>
  ops.some((o) => (o.t === "ratings" ? Object.values(o.by).some((d) => d < 0) : o.t === "points" ? o.by < 0 : o.to === null || (o.t === "badge" ? o.to === 0 : o.to === false)));

/** The copy of a build the server keeps: what the admin page needs, and nothing of the story. */
export interface BuildCopy {
  careerId: string;
  sport: CareerSport;
  slot: number;
  name: string;
  team: string;
  /** Where he is, in the words of his own card ("Week 1"). */
  line: string;
  ovr: number;
  stage: string;
  updated: number;
  player: Pick<CareerPlayer, "pos" | "body" | "now" | "ceil" | "open" | "norm" | "base" | "marks" | "pie" | "points" | "badges" | "anims" | "admin">;
}

/** One operation in words: the card he sees, and the admin's log. */
export function describe(op: Op, names: (rating: string) => string, rarity: readonly string[]): string {
  const up = (n: number) => (n > 0 ? `+${n}` : String(n));
  if (op.t === "ratings") {
    const all = Object.entries(op.by).filter(([, d]) => d);
    return all.length > 4 ? `${all.length} ratings ${all.every(([, d]) => d > 0) ? "up" : all.every(([, d]) => d < 0) ? "down" : "changed"}` : all.map(([r, d]) => `${names(r)} ${up(d)}`).join(", ");
  }
  if (op.t === "points") return `${up(op.by)} points to spend on ratings`;
  if (op.t === "badge") return op.to === null ? (op.had === undefined ? `${op.name} badge as you earn it` : op.had ? `${op.name} badge back to ${rarity[op.had - 1]}` : `${op.name} badge taken back`) : op.to === 0 ? `${op.name} badge taken off` : `${op.name} badge (${rarity[op.to - 1]})`;
  if (op.t === "gear") return op.to === null ? `${op.name} as you earn it` : op.to ? op.name : `${op.name} taken back`;
  return op.to === null ? `${op.name} move as your ratings open it` : op.to ? `${op.name} move` : `${op.name} move locked`;
}
