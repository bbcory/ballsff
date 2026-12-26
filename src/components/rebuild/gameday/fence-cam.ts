/**
 * The Lot: up the fence and a flip off it after a score (park-moves.ts, clFence). The game's camera sits low behind the
 * play, and from there he went out of the top of the picture, under the score bar, with only the fence left to see.
 * So for that moment it follows him: a little further back, a little higher, and looking at him, not at the grass. It
 * takes the shot there is and gives it back changed; the stage eases every number, so it goes there and comes back
 * gently by itself. Nothing else is touched. Pure.
 */
import type { CamWant } from "./stage3d";

export const FENCE_CAM = {
  /** So much further back, and at least this far (yards): he is whole in the picture at the top of the fence. */
  back: 1.35,
  least: 13,
  /** So much higher (yards). */
  up: 1.2,
  /** It looks at a point this much of his hips' height above the grass, and this far above that (yards): he sits a little under the middle, clear of the score bar. */
  look: 0.85,
  over: 0.3,
  /** The shot after a score swings round him, and half of that swing is outside the fence, behind the crowd: for this
   *  moment it stays on the field's side of him, at least this far round from straight in front (radians). */
  round: 0.3,
} as const;

/** `man`: where his hips are (the game's yards, and yards above the grass), from his first step toward the fence to his landing; null: nobody is at it. */
/** `wide`: the field across, in yards (which fence he is at). */
export function fenceShot(want: CamWant, man: { x: number; y: number; up: number } | null, wide: number): CamWant {
  if (!man) return want;
  const C = FENCE_CAM, side = (man.x > wide / 2 ? 1 : -1) * (want.flip ? -1 : 1);
  // (Its own swing, folded over to the field's side: it keeps moving as it did, and never crosses behind the crowd.)
  const orbit = want.orbit === undefined ? undefined : Math.PI + side * Math.max(C.round, Math.abs(want.orbit - Math.PI));
  return { ...want, orbit, fx: man.x, fy: man.y, back: Math.max(want.back * C.back, C.least), height: want.height + C.up, lookUp: Math.max(want.lookUp ?? 0, man.up * C.look + C.over) };
}
