/**
 * Free football's throws: what the passer throws, where he puts it for this man, and the man himself as the rules of the air see him. Used by the practice (air-practice.ts)
 * and by a real down (air-down.ts).
 */
import { newMan, topOf, type Air, type Man } from "./air";
import type { Ent } from "./sim";

export type Throw = "deep" | "fade" | "shoulder" | "short" | "low" | "chest" | "over" | "wide";
/**
 * Seconds in the air; how much of his own running he is led by; how high it is meant to be met, in shares of his height; yards to the side (to the sideline).
 * `past`: placed by how far HE can get: this many yards past where he is at a full run, `turn` radians to the outside. Only a dive gets there.
 */
export const THROWS: Record<Throw, { air: number; lead: number; high: number; out: number; name: string; past?: number; turn?: number; jump?: boolean }> = {
  deep: { air: 2.5, lead: 1, high: 1.35, out: 0, name: "Deep", jump: true },
  fade: { air: 2.2, lead: 0.92, high: 1.5, out: 1.6, name: "Fade", jump: true },
  shoulder: { air: 2.65, lead: 1.03, high: 0.8, out: 0.4, name: "Over the shoulder" },
  short: { air: 1.55, lead: 0.5, high: 1.3, out: 0, name: "Short", jump: true },
  low: { air: 1.3, lead: 1.12, high: 0.22, out: 0.6, name: "Low" },
  chest: { air: 1.05, lead: 0.96, high: 0.68, out: 0, name: "On his numbers" },
  over: { air: 2.3, lead: 1, high: 0.42, out: 0, name: "Overthrown", past: 4.1 },
  wide: { air: 2, lead: 1, high: 0.42, out: 0, name: "Far to the side", past: 4.1, turn: 0.45 },
};
/** The ground he has, in the down's own yards. */
export interface Room {
  left: number;
  right: number;
  far: number;
}
const A = (e: Ent, k: string, d = 70) => (e.p.a as Partial<Record<string, number>>)[k] ?? d;
/** How tall a man is as he is drawn (stage3d.ts), in yards. */
export const TALL = 3;
export const manOf = (e: Ent): Man =>
  newMan({
    id: e.id, side: e.side, tall: TALL * Math.max(0.94, Math.min(1.07, (e.p.ht || 73) / 73)), x: e.x, y: e.y, dir: e.side === "o" ? 0 : Math.PI,
    spd: A(e, "spd", 85), acc: A(e, "acc", 85), agi: A(e, "agi", 80),
    // (Spring has no number of its own: legs and reach for a ball in a crowd.)
    spring: A(e, "acc", 85) * 0.5 + (e.side === "o" ? A(e, "cit", 75) : A(e, "bsk", 72)) * 0.5,
    hands: e.side === "o" ? A(e, "cth", 75) : A(e, "bsk", 68), hold: e.side === "o" ? A(e, "cit", 75) : 70,
  });

/** `jump`: thrown so that it passes this far above the feet of the man it is for as he is at his top, falling: his full reach. */
const REACH = 1.13;
/** What a ball will most likely take: a hint for whoever draws it, no promise. */
export const needsOf = (kind: Throw, z: number, tall: number): "feet" | "jump" | "dive" => (THROWS[kind].past || kind === "low" ? "dive" : z > tall * 0.95 ? "jump" : "feet");
/** Where this ball is put for him, as he runs now, and how high it is meant to be met. */
export function aimOf(w: Air, m: Man, kind: Throw, o: { way: 1 | -1; room: Room; corner: boolean }) {
  const k = THROWS[kind], v = Math.hypot(m.vx, m.vy);
  // He leads him where he is running; a man who has stopped gets it a little up the field of him.
  const [vx, vy] = v > 2.5 ? [m.vx, m.vy] : [m.vx, m.top * 0.45 * o.way], out = m.x < (o.room.left + o.room.right) / 2 ? -1 : 1;
  // (To the outside while there is ground there, else to the inside.)
  const room = out > 0 ? o.room.right - 2.2 - m.x : m.x - o.room.left - 2.2, deep = m.top * k.air * Math.sin(k.turn ?? 0);
  const way = Math.atan2(vx, vy) + (room > deep + 1 ? out : -out) * (k.turn ?? 0) * o.way, far = m.top * k.air * 0.97 - ((m.top - Math.min(m.top, v)) ** 2 / m.accel) * 0.5 + (k.past ?? 0);
  const to = {
    x: Math.max(o.room.left + 2.2, Math.min(o.room.right - 2.2, k.past ? m.x + Math.sin(way) * far : m.x + vx * k.air * k.lead + out * k.out)),
    y: Math.max(w.near + 1.5, Math.min(o.room.far - 1.5, k.past ? m.y + Math.cos(way) * far : m.y + vy * k.air * k.lead)),
    // (With a corner on him one over the shoulder is put up where only a jump gets it.)
    z: m.tall * (k.jump ? topOf(m) + REACH : o.corner && kind === "shoulder" ? 1.05 : k.high),
  };
  return to;
}
