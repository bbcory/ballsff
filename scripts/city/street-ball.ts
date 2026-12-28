// A ball to play with in the street, without a menu or a wait: where it lies, which rim he shoots at, the bar, the gold in it and the
// ball's way through the air. Pure: no drawing. Feet, the ground at 0 unless the street says otherwise.
export type V = [number, number, number];
/** Hoops Street's rims a ball can reach from the street: the one hung in the arch. (The Cage's stand edge-on behind its fence: from
 *  out here nobody could see what the shot did.) */
export const RIMS: readonly V[] = [[0, 10, -14]];
/** Where the ball lies to be picked up, and how near he must be to take it (feet). */
export const RACK: V = [8, 0.4, -9];
export const REACH = 9;
export const BALL = 0.46;

/** The rim he shoots at from here: near enough and in front of him, the nearest of those. */
export function aim(x: number, z: number, heading: number, rims: readonly V[] = RIMS): V | null {
  let best: V | null = null, near = 36;
  for (const r of rims) {
    const dx = r[0] - x, dz = r[2] - z, d = Math.hypot(dx, dz);
    if (d > near || d < 1.5) continue;
    if ((dx * Math.sin(heading) + dz * Math.cos(heading)) / d < 0.2) continue;
    [best, near] = [r, d];
  }
  return best;
}
/** The bar while the button is held: up in 0.8 s, down again, and so on. 0..1. */
export const meter = (held: number): number => 1 - Math.abs(((held / 0.8) % 2) - 1);
/** The gold in the bar from this far: wide close in, narrow from deep. */
export function gold(far: number): [number, number] {
  const half = Math.max(0.05, 0.14 - (far - 6) * 0.0035);
  return [0.78 - half, Math.min(0.99, 0.78 + half)];
}
export const goesIn = (bar: number, far: number): boolean => bar >= gold(far)[0] && bar <= gold(far)[1];
/**
 * Where the ball is `u` (0..1) of the way from his hands to the rim. A make drops through the middle; a miss ends on the iron, short
 * if he let go early and long if late.
 */
export function flight(from: V, rim: V, bar: number, u: number): V {
  const far = Math.hypot(rim[0] - from[0], rim[2] - from[2]) || 1;
  const made = goesIn(bar, far), miss = made ? 0 : bar < gold(far)[0] ? -0.95 : 0.95;
  const end: V = [rim[0] + ((rim[0] - from[0]) / far) * miss, rim[1] + (made ? 0 : 0.2), rim[2] + ((rim[2] - from[2]) / far) * miss];
  const high = 3 + far * 0.18;
  return [from[0] + (end[0] - from[0]) * u, from[1] + (end[1] - from[1]) * u + high * 4 * u * (1 - u), from[2] + (end[2] - from[2]) * u];
}
/** How long it is in the air (s). */
export const airTime = (from: V, rim: V): number => 0.7 + Math.hypot(rim[0] - from[0], rim[2] - from[2]) * 0.018;
