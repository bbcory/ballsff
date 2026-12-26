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
  /** The camera is never nearer the fence than this far on the field's side of him (yards), whatever the shot wants. */
  inside: 2,
} as const;

/**
 * The shot's own swing, kept on the field's side of him (`side`: 1 = he is at the right-hand fence). Which shot it is
 * differs: a game's swings round in front of him (about half a turn), the Lot's own stands a little to one side behind
 * him and has the field's side already. So nothing is assumed about it: the camera is across from him by
 * sin(orbit) * back (stage3d.ts), and if that is on the fence's side the angle is mirrored. The stage eases the angle as
 * a plain number from 0, behind him; so it is named between minus and plus half a turn, where the way from 0 stays on
 * one side all along. (Named above half a turn, the way to the right place led across the outside, behind the crowd.)
 */
export function fenceSwing(want: CamWant, side: number): CamWant {
  if (want.orbit === undefined || !side) return want;
  const t = Math.atan2(Math.sin(want.orbit), Math.cos(want.orbit));
  return { ...want, orbit: Math.sin(t) * side > 0 ? -t : t };
}
/** `man`: where his hips are (the game's yards, and yards above the grass), from his first step toward the fence to his landing; null: nobody is at it. */
/** `wide`: the field across, in yards (which fence he is at). */
export function fenceShot(want: CamWant, man: { x: number; y: number; up: number } | null, wide: number): CamWant {
  if (!man) return want;
  const C = FENCE_CAM, w = fenceSwing(want, man.x > wide / 2 ? 1 : -1);
  return { ...w, fx: man.x, fy: man.y, back: Math.max(want.back * C.back, C.least), height: want.height + C.up, lookUp: Math.max(want.lookUp ?? 0, man.up * C.look + C.over) };
}
/**
 * The last word, on the camera's place itself and not on what the shot asks for: while he is at the fence the camera
 * is across the field at most `inside` short of him on the field's side. He is between it and the fence, so it cannot
 * be outside, at either fence, wherever the swing is or is on its way to. (`x`, `man`: across, in the same measure.)
 */
export function fenceHold(x: number, man: number, side: number): number {
  const edge = man - side * FENCE_CAM.inside;
  return (x - edge) * side > 0 ? edge : x;
}
/**
 * How far across the camera goes with the play: `pan` of the way while it stands behind it, all the way once it swings
 * round a man. The stage switched from one to the other the moment a swing began, which at the Lot, where a score is
 * by the fence, was six yards sideways in one frame. So after a play at a Park field the share grows with the swing
 * itself: none of it at the start, all of it at `SWING_PAN` round (about half a second at the stage's pace), slow at
 * both ends.
 */
export const SWING_PAN = 0.8;
export function swingPan(orbit: number, pan: number): number {
  const t = Math.min(1, Math.abs(orbit) / SWING_PAN);
  return pan + (1 - pan) * t * t * (3 - 2 * t);
}
