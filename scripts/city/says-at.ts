/**
 * City · who says something as he walks by, and when (a trial on the walking page). Pure: the words are src/lib/city/says.ts, this is
 * only where the speakers are who have no place of their own on the street yet, and the small rule of the bubble.
 * Feet, as the street. In DRIP SHOP the room's own feet.
 */
/** Speakers who are not one of the street's full people: where their bubble hangs [x, y, z]. */
export const SAY_AT: Readonly<Record<string, [number, number, number]>> = {
  // (He stands behind the middle chair inside FRESH CUTS: his words come out of the window.)
  "city-barber": [-23.2, 7.2, -51],
  "city-busker": [-15, 6.4, -60.7],
};
/** Behind DRIP SHOP's counter (the room's own feet). */
export const SAY_IN_SHOP: Readonly<Record<string, [number, number, number]>> = { "city-drip": [6.3, 7.4, -16.2] };
export const HEAR = { near: 10, far: 16, pass: 4, tap: 7 };

export type Bubble = "none" | "pass" | "chip" | "tap";
export interface Heard {
  near: boolean;
  /** How many times he has come by. */
  turn: number;
  show: Bubble;
  /** When what shows now ends (seconds). */
  until: number;
}
export const fresh = (): Heard => ({ near: false, turn: -1, show: "none", until: 0 });
/**
 * One speaker, a moment later. Coming near, they call something out (once per coming by, and only if nobody else is calling out just
 * now: `busy`); then a small "…" stays by them while he is near, to tap for more; going away ends it.
 */
export function hear(h: Heard, dist: number, t: number, busy: boolean): Heard {
  if (dist > HEAR.far) return h.near || h.show !== "none" ? { ...h, near: false, show: "none" } : h;
  if (!h.near) {
    if (dist > HEAR.near) return h;
    return busy ? { ...h, near: true, turn: h.turn + 1, show: "chip" } : { near: true, turn: h.turn + 1, show: "pass", until: t + HEAR.pass };
  }
  if ((h.show === "pass" || h.show === "tap") && t > h.until) return { ...h, show: "chip" };
  return h;
}
/** Tapped: the longer line, for a while. */
export const tapped = (h: Heard, t: number): Heard => (h.show === "none" ? h : { ...h, show: "tap", until: t + HEAR.tap });
