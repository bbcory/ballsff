/**
 * The park: a man who guards the ball, and what of it is to be felt (pack nba-guard, scripts/athlete/anim/arcade_guard.py). The rules say what happens
 * (lib/park/game/onball.ts); this only tells when a hard run out at his man turns into chopped feet and a hand up. Pure.
 */
export const COMES_OUT = {
  /** Feet a second: he came at least this fast, and has lost this much of it. */
  fast: 10.5,
  lost: 2.5,
  /** From this near to this far from his man (feet), a second and a half at least from one to the next. */
  near: [2.5, 9],
  /** And he has come this much nearer in the last half a second (feet): sliding along with a man is no coming out. */
  nearer: 4,
  again: 1.5,
} as const;

export class ComesOut {
  private most = 0;
  private rest = 0;
  private readonly fars: number[] = [];
  /** Every picture; true once, as he starts to brake. `on`: he guards the man with the ball. `far`: how far away that man is. */
  step(on: boolean, v: number, far: number, dt: number): boolean {
    this.rest = Math.max(0, this.rest - dt);
    // (What he had is forgotten in a quarter of a second or so.)
    this.most = Math.max(v, this.most - dt * 24);
    this.fars.push(far);
    while (this.fars.length > 0.5 / Math.max(dt, 1e-3)) this.fars.shift();
    if (!on || this.rest > 0 || this.most < COMES_OUT.fast || v > this.most - COMES_OUT.lost || far < COMES_OUT.near[0] || far > COMES_OUT.near[1] || Math.max(...this.fars) - far < COMES_OUT.nearer) return false;
    this.most = 0;
    this.rest = COMES_OUT.again;
    return true;
  }
}
