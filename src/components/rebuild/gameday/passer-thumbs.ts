/**
 * The passer's two thumbs (new look, Dec 30, 2026). Cory: "i keep accidentally throwing when i go to move in the pocket as a qb". Only the round stick moved him, and a thumb put down anywhere
 * beside it was the start of a throw. Now the picture is halved for him, as it already is for a runner: the left half moves him, wherever the thumb comes down, and only the right half throws.
 * Not where two people play each other: there everything stays as both know it.
 */
export const THUMBS = { halves: true };

export type Thumb = "move" | "throw";
/** Which thumb is this: `x` across the picture as he sees it, `w` its width. */
export const thumbAt = (x: number, w: number): Thumb => (x < w * 0.5 ? "move" : "throw");

/** A thumb so far from where it came down (pixels), as a stick: nothing for a thumb that only lies there, all of it at 45. */
export function pushOf(dx: number, dy: number): [number, number] {
  const far = Math.hypot(dx, dy);
  if (far < 6) return [0, 0];
  const k = Math.min(1, far / 45) / far;
  return [dx * k, dy * k];
}

/** A thumb has to go this far (pixels) before it is a pull at all: less is a wobble and throws nothing. Once it was one it may come back as short as the throw allows (14, sim.ts slingshot), so a short
 * throw is as short as ever; closer than that to where it began, it is called off. */
export const PULL_FROM = 24, PULL_OFF = 14;
export type PullState = "none" | "pull" | "off";
export function pullOf(was: PullState, far: number): PullState {
  if (was === "none") return far >= PULL_FROM ? "pull" : "none";
  return far < PULL_OFF ? "off" : "pull";
}

const KEY = "bb-passer-thumbs";
/** Said over the field on his first dropbacks, then never again. */
export const THUMBS_TOLD = 3;
export function thumbsToTell(): boolean {
  try {
    const n = Number(localStorage.getItem(KEY) ?? 0);
    if (n >= THUMBS_TOLD) return false;
    localStorage.setItem(KEY, String(n + 1));
    return true;
  } catch {
    return false;
  }
}
