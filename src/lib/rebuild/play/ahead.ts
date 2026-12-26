/**
 * How a pass in the air is going to end, a moment before it does, for the picture only. The game settles a pass at the instant it lands (the dice
 * are thrown then), which is too late to draw it honestly: a hand has to be on its way before the ball is. So a copy of the down, dice and all, is
 * played on from here and asked. The real one is never touched, and nothing here is ever told to it: whatever a person still does before it lands
 * counts as it always did, and the next look ahead sees it.
 */
import { comingCatch } from "./catch-look";
import type { Ent, PlaySim } from "./sim";

export type End = "caught" | "dropped" | "broken" | "picked" | "missed";
export interface Fate {
  end: End;
  /** Who it was for, and whose hands it ends up in or against (null: nobody's). */
  to: string;
  who: string | null;
  /** Seconds from now, and where the ball is then (field yards, and its height as the game has it). */
  left: number;
  x: number;
  y: number;
  z: number;
  /** Where the two of them are then. */
  toAt: readonly [number, number];
  whoAt: readonly [number, number] | null;
  /** Missed: which way it went by him. */
  by: "over" | "wide" | "short" | "out";
}

/** A copy that shares nothing the down can change. (Players are only ever read: shared.) */
export function copyOf(sim: PlaySim): PlaySim | null {
  const rng = sim.o.rng.copy?.();
  if (!rng) return null;
  const seen = new Map<object, unknown>([[sim.o, { ...sim.o, rng }]]);
  const cp = (v: unknown): unknown => {
    if (typeof v !== "object" || v === null) return v;
    const had = seen.get(v);
    if (had) return had;
    if (Array.isArray(v)) {
      const a: unknown[] = new Array(v.length);
      seen.set(v, a);
      for (let i = 0; i < v.length; i++) a[i] = cp(v[i]);
      return a;
    }
    if (v instanceof Map) {
      const m = new Map();
      seen.set(v, m);
      for (const [k, x] of v) m.set(cp(k), cp(x));
      return m;
    }
    if (v instanceof Set) {
      const s = new Set();
      seen.set(v, s);
      for (const x of v) s.add(cp(x));
      return s;
    }
    const o = Object.create(Object.getPrototypeOf(v)) as Record<string, unknown>;
    seen.set(v, o);
    // (`inputs` is only the record of what was pressed.)
    for (const k of Object.keys(v)) o[k] = k === "p" ? (v as Record<string, unknown>)[k] : k === "inputs" ? [] : cp((v as Record<string, unknown>)[k]);
    return o;
  };
  return cp(sim) as PlaySim;
}

/** Null: there is nothing in the air, it is further off than `most` seconds, or this phone only watches (it isn't told the dice). */
export function foresee(sim: PlaySim, most = 0.7): Fate | null {
  const air = sim.ball.air;
  if (!air || sim.mirrorAct) return null;
  const c = copyOf(sim);
  if (!c) return null;
  const at = (e: Ent | undefined) => (e ? ([e.x, e.y] as const) : null);
  for (let i = 1; i <= Math.ceil(most * 60); i++) {
    const was = new Map(c.ents.map((e) => [e.id, [e.x, e.y] as const]));
    const [bx, by, bz] = [c.ball.x, c.ball.y, c.ball.z];
    c.step();
    if (c.ball.air) continue;
    const res = c.result;
    const held = c.ball.held;
    const who = held ?? res?.by ?? null;
    const note = res?.note ?? "";
    const end: End = held ? (c.byId.get(held)?.side === "o" ? "caught" : "picked") : res?.by ? "broken" : note === "Dropped" ? "dropped" : "missed";
    const landed = 1 - (air.t + i / 60) / air.dur < 0.06;
    const to = was.get(air.to) ?? at(c.byId.get(air.to))!;
    return {
      end, to: air.to, who: end === "dropped" ? air.to : who, left: i / 60,
      x: landed ? air.x1 : bx, y: landed ? air.y1 : by, z: landed ? 0 : bz,
      toAt: to, whoAt: who ? (was.get(who) ?? null) : null,
      by: /^Out/.test(note) ? "out" : air.y1 > to[1] + 1 ? "over" : air.y1 < to[1] - 1 ? "short" : "wide",
    };
  }
  return null;
}

/** The phone that only watches: from where everyone is, only whether it can get to him at all. */
export function guess(sim: PlaySim): Fate | null {
  const air = sim.ball.air;
  const c = comingCatch(sim);
  if (!air || !c) return null;
  const { to, left } = c;
  const k = Math.min(1, Math.hypot(to.vx, to.vy) * left / Math.max(0.01, Math.hypot(air.x1 - to.x, air.y1 - to.y)));
  const at = [to.x + (air.x1 - to.x) * k, to.y + (air.y1 - to.y) * k] as const;
  const miss = Math.hypot(at[0] - air.x1, at[1] - air.y1) > (air.kind === "lob" ? 3 : air.kind === "touch" ? 2.6 : 2.3);
  return { end: miss ? "missed" : "caught", to: to.id, who: miss ? null : to.id, left, x: air.x1, y: air.y1, z: 0, toAt: at, whoAt: miss ? null : at, by: air.y1 > at[1] + 1 ? "over" : air.y1 < at[1] - 1 ? "short" : "wide" };
}
