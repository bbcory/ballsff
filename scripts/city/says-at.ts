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
export const HEAR = { near: 14, far: 21, pass: 4, tap: 7 };

export type Bubble = "none" | "pass" | "chip" | "tap";
export interface Heard {
  near: boolean;
  /** How many times he has come by. */
  turn: number;
  show: Bubble;
  /** When what shows now ends (seconds). */
  until: number;
  /** Their call has not been heard yet: somebody else was talking, or they were not on the screen. */
  owes?: boolean;
}
/** After one call, so long (seconds) before anybody calls out again: walking up Coral Street five called in fifteen seconds. */
export const CALM = 9;
/** Is it somebody's turn still, or just after it? (A call nobody saw doesn't count.) */
export const talking = (all: readonly Heard[], t: number): boolean => all.some((h) => h.show === "pass" || (!h.owes && h.until > 0 && t < h.until + CALM));
export const fresh = (): Heard => ({ near: false, turn: -1, show: "none", until: 0 });
/**
 * One speaker, a moment later. Coming near, they call something out (once per coming by, and only if nobody else is calling out just
 * now: `busy`, or while they cannot be seen); then a small "…" stays by them while he is near, to tap for more; going away ends it.
 * Whoever could not call out does so as soon as it is quiet and he is still by them: a street of silent "…" says nothing.
 */
export function hear(h: Heard, dist: number, t: number, busy: boolean): Heard {
  if (dist > HEAR.far) return h.near || h.show !== "none" ? { ...h, near: false, show: "none" } : h;
  if (!h.near) {
    if (dist > HEAR.near) return h;
    return busy ? { ...h, near: true, turn: h.turn + 1, show: "chip", owes: true } : { near: true, turn: h.turn + 1, show: "pass", until: t + HEAR.pass };
  }
  if (h.show === "chip" && h.owes && !busy && dist <= HEAR.near) return { ...h, show: "pass", until: t + HEAR.pass, owes: false };
  if ((h.show === "pass" || h.show === "tap") && t > h.until) return { ...h, show: "chip" };
  return h;
}
/** Tapped: the small mark says the longer line, for a while; a line that shows goes away at once (Cory, Dec 27: "doesnt let me skip it"). */
export const tapped = (h: Heard, t: number): Heard => (h.show === "none" ? h : h.show === "chip" ? { ...h, show: "tap", until: t + HEAR.tap, owes: false } : { ...h, show: "chip" });
/** Where a bubble w wide and h high hangs on a screen W wide, asked for at x with its foot at y: all of it is always on the screen, under what lies along its top. */
export const placed = (x: number, y: number, w: number, h: number, W: number, H: number, top = 64): [number, number] => {
  const half = w / 2 + 10;
  return [half * 2 > W ? W / 2 : Math.min(W - half, Math.max(half, x)), Math.min(H - 10, Math.max(top + h, y))];
};

/** A bubble (its middle x, its foot y) that would lie over his face (a box: left, top, right, foot) goes beside it, on the side it already leans to. */
export const offFace = ([x, y]: [number, number], w: number, h: number, face: readonly [number, number, number, number], W: number): [number, number] => {
  const [l, t, r, f] = face;
  if (x + w / 2 <= l || x - w / 2 >= r || y <= t || y - h >= f) return [x, y];
  const left = l - w / 2 - 4, right = r + w / 2 + 4, fits = (at: number) => at - w / 2 >= 4 && at + w / 2 <= W - 4;
  const first = x < (l + r) / 2 ? [left, right] : [right, left];
  const to = first.find(fits);
  // (No room on either side: under his chin.)
  return to === undefined ? [x, f + h + 4] : [to, y];
};
