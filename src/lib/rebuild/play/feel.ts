/**
 * How a man of free football runs (BB Players/FEEL.md): three to pick from. A is as it always was. In B and C the thumb's word is done at once: he is at full speed within a few
 * pictures, turns round as fast, and what he had the other way is gone, not blended away. A part of the world (`Air.feel`), so a recording and the other phone have it too.
 */
export type Feel = "A" | "B" | "C";
/** The jump and the catch: his or not his, and the thumb's doing. A: hangs, 0.6 yards, all of the snap, 4. */
export interface Grabs {
  /** Yards the game brings him to the ball at most. */
  push: number;
  /** Shares of how far past his hands the ball snaps in, and how much farther his hands reach by themselves (shares of his height). */
  snap: number;
  reach: number;
  /** Steering in the air, yards a second each second. */
  drift: number;
  /** For a perfect one: the ball so near the middle of him (shares of his height). */
  spot: number;
}
export const GRABS: Readonly<Record<Exclude<Feel, "A">, Grabs>> = {
  B: { push: 0.2, snap: 0.5, reach: 0.03, drift: 9, spot: 0.2 },
  C: { push: 0, snap: 0.33, reach: 0.06, drift: 14, spot: 0.235 },
};
/** A perfect one is rare: his press within so many seconds of the best moment, in a jump and in a dive; in a jump the ball has to be right in his hands too (GRABS `spot`). Good: so near. */
export const TIMED = { perfect: 0.03, good: 0.11 } as const;
export interface Legs {
  /** Seconds from standing to full speed, and from full speed to standing. Turning right round is both. */
  go: number;
  stop: number;
  /** Seconds to face right round. */
  face: number;
  /** Times his top speed. */
  top: number;
  /** What he had to the side of where he wants to go is gone so many times faster than he gets going. */
  sheds: number;
}
export const LEGS: Readonly<Record<Exclude<Feel, "A">, Legs>> = {
  B: { go: 0.12, stop: 0.12, face: 0.12, top: 1, sheds: 1.8 },
  C: { go: 0.05, stop: 0.045, face: 0.06, top: 1.1, sheds: 2 },
};
/** The stick: how far the thumb has to be from its middle for full speed, how far the middle lets it go before it comes along, and where it begins (pixels). */
export const PAD: Readonly<Record<Feel, { full: number; rim: number; dead: number }>> = {
  A: { full: 41.6, rim: 52, dead: 5 },
  // (The middle stays nearer: right round takes the thumb 53 and 48 pixels, not 94.)
  B: { full: 21, rim: 32, dead: 5 },
  C: { full: 19, rim: 29, dead: 4 },
};
/** How far the stick is pushed, 0 to 1, for a thumb so many pixels from its middle. In B and C a walk below full speed, and nothing between. */
export function pushed(feel: Feel, px: number): number {
  const p = PAD[feel];
  if (feel === "A") return Math.min(1, px / p.full) < 0.12 ? 0 : Math.min(1, px / p.full);
  return px < p.dead ? 0 : px >= p.full ? 1 : 0.25 + (0.3 * (px - p.dead)) / (p.full - p.dead);
}
/** His speed after one step: (vx, vy) = what he has, (wx, wy) = what the thumb asks for. `own` = how quick he is for a man (1: like most). */
export function stride(l: Legs, vx: number, vy: number, wx: number, wy: number, top: number, own: number, dt: number): [number, number] {
  const want = Math.hypot(wx, wy), step = (top / l.go) * own * dt, halt = (top / l.stop) * own * dt, v = Math.hypot(vx, vy);
  if (want < 1e-6) return v <= halt ? [0, 0] : [vx * (1 - halt / v), vy * (1 - halt / v)];
  const [ux, uy] = [wx / want, wy / want], on = vx * ux + vy * uy, side = vy * ux - vx * uy;
  const next = on < 0 ? Math.min(want, on + halt) : on > want ? Math.max(want, on - halt) : Math.min(want, on + step), left = Math.sign(side) * Math.max(0, Math.abs(side) - step * l.sheds);
  return [ux * next - uy * left, uy * next + ux * left];
}
