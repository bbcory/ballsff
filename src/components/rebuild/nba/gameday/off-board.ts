/**
 * Off the backboard, as it is seen (arcade). The game has a ball thrown off the glass on the board twelve steps in, whatever comes then, and on its way back for
 * as long as he takes to get there: up to it like a shot, and off it like a feather. Only when it is his is the game's word; in between it is drawn as a
 * ball flies: up in near two thirds of the time, back about half as fast, falling all the while as a ball falls. Pure: steps in, feet out.
 */
type V3 = readonly [number, number, number];
/** Half of what falls, feet a second, a second. */
const FALL = 16.1;
/** The step it leaves his hand on. */
export const LET = 3;
/** The step it is on the board. `all`: the step it is his; `least`: the game's own. */
export const boardAt = (all: number, least: number): number => Math.min(all - 6, Math.max(least, Math.round(all * 0.62)));
/** From `a` to `b` in `secs`, thrown: where it is after `t` of them. (y is up.) */
export function thrown(a: V3, b: V3, secs: number, t: number): [number, number, number] {
  const u = secs > 0 ? Math.min(1, Math.max(0, t / secs)) : 1;
  const s = u * secs;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (secs > 0 ? ((b[1] - a[1] + FALL * secs * secs) / secs) * s : b[1] - a[1]) - FALL * s * s, a[2] + (b[2] - a[2]) * u];
}
/** Where a ball off the glass is at step `n`: out of his hand at `from`, on the board at `board`, his at `to` on step `all`. */
export function offBoard(n: number, all: number, least: number, from: V3, board: V3, to: V3): [number, number, number] {
  const T = boardAt(all, least);
  return n <= T ? thrown(from, board, (T - LET) / 60, (n - LET) / 60) : thrown(board, to, (all - T) / 60, (n - T) / 60);
}
/** How far the board is bent back, −1…1 or so, `t` seconds after something hit it that hard: once hard, and soon still. */
export const boardSwing = (t: number, hard: number): number => (t >= 0 && t < 0.5 ? hard * Math.sin(t * 40) * (1 - t / 0.5) ** 2 : 0);
/** How hard, by how fast it came (feet a second). */
export const hardness = (fast: number): number => Math.min(1.3, Math.max(0.2, fast / 45));
