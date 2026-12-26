/**
 * Feel B for Park basketball (BB Players/FEEL.md): what his upper body and the ball do as the thumb changes (pack nba-feel). One hard dribble, in the very picture the thumb
 * changes, so that the ball goes where he goes. It decides nothing: the rules (rebuild/nba/play/sim.ts) start, stop and turn him as they always have.
 */
export type FeelMove = "m_fcross" | "m_fpound" | "m_fgo" | "m_fstop";
/** A turn from here on is one (degrees), from `round` on it is right round; slower than `still` he stands (feet a second), from `run` on he can stop; not again for so long (seconds). */
export const FEEL = { least: 50, round: 140, still: 3, run: 6, again: 0.22 } as const;

/** After a three: one short gesture, arm and head only, while his legs run back. Never the same twice running; the perfect one has its own. */
export const THREES = ["ef_wrist", "ef_temple", "ef_calm", "ef_pull"] as const;
export const threeOf = (nth: number, perfect: boolean): string => (perfect ? "ef_perfect" : THREES[((nth % 4) + 4) % 4]!);

/** Coming down off a dunk: so long he holds the rim (seconds), and over a man it has put on the floor; and what he makes of it as his feet hit the floor. */
export const HANGS = { rule: 0.3, over: 0.9 } as const;
export const SLAMS = ["ef_slamroar", "ef_slamfist", "ef_slamhand"] as const;
export const slamOf = (nth: number): string => SLAMS[((nth % 3) + 3) % 3]!;

export class Feel {
  private was: readonly [number, number] | null = null;
  private since = 9;
  /**
   * Once a picture. `stick` = where his thumb points and `v` = how he goes, both x across and y down the floor as the rules have them; `right` = the ball is in his right hand.
   * The rules count an angle as atan2(y, x), and + is to his right.
   */
  step(stick: readonly [number, number], v: readonly [number, number], right: boolean, dt = 1 / 60): FeelMove | null {
    this.since += dt;
    const was = this.was, len = Math.hypot(...stick), fast = Math.hypot(...v);
    this.was = stick;
    // (A thumb is never quite still: only a real change counts.)
    if (!was || Math.hypot(stick[0] - was[0], stick[1] - was[1]) < 0.35) return this.kept(was, stick);
    if (this.since < FEEL.again) return null;
    let m: FeelMove | null = null;
    if (len < 0.2) m = fast > FEEL.run ? "m_fstop" : null;
    else if (fast < FEEL.still) m = "m_fgo";
    else {
      const a = Math.atan2(stick[1], stick[0]) - Math.atan2(v[1], v[0]), turn = Math.atan2(Math.sin(a), Math.cos(a)), deg = (Math.abs(turn) * 180) / Math.PI;
      // (Right round there is no time to change hands: the ball stays on the side it is.)
      if (deg >= FEEL.round) m = "m_fpound";
      else if (deg >= FEEL.least) m = turn > 0 === right ? "m_fpound" : "m_fcross";
    }
    if (m) this.since = 0;
    return m;
  }
  /** A thumb that creeps is measured from where it was when it last did something. */
  private kept(was: readonly [number, number] | null, stick: readonly [number, number]) {
    if (was) this.was = was;
    else this.was = stick;
    return null;
  }
}
