/**
 * Hands that go to the ball (FREE-FOOTBALL.md): where each of his hands has to be this very moment, whatever his legs are doing. A jump is drawn without a ball; this
 * is what makes it a catch. Nothing here decides anything: it only looks at where the ball is and where it is going. World as the stage has it: x across, y up,
 * z towards the camera, yards; H = how tall he is.
 */
export type V3 = readonly [number, number, number];
export interface Man3 {
  /** His shoulder joints, left and right. */
  shoulders: readonly [V3, V3];
  /** How he moves (yards a second). */
  v: V3;
  /** Which way his chest points, on the ground (unit). */
  ahead: readonly [number, number];
  H: number;
}
export interface Hands {
  /** Where the middle of the ball will be when his hands have it (or is, once it's there). */
  at: V3;
  /** How far each hand is on its way there (0 to 1), left and right. */
  k: readonly [number, number];
  /** Only one of them gets there: 0 left, 1 right. */
  one: 0 | 1 | null;
  /** Seconds until it is in reach; 0 = now. */
  left: number;
}
/** An arm from the shoulder joint to the middle of a ball in the palm (heights); behind him it is shorter. */
export const REACH = 0.4, BEHIND = 0.29;
/** He starts to reach this long before it is there: time for an arm to go all the way (Arm). */
export const SOON = 0.34;
/** Farther than this to one side of the middle of him, one hand goes alone (heights); it takes less to bring the second one back. */
const ALONE = 0.3, TOGETHER = 0.22;
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Seen from between his shoulders: to his right, up, ahead (heights). */
export function from(m: Man3, p: V3): { right: number; up: number; ahead: number } {
  const [l, r] = m.shoulders;
  const [x, y, z] = [p[0] - (l[0] + r[0]) / 2, p[1] - (l[1] + r[1]) / 2, p[2] - (l[2] + r[2]) / 2];
  const [fx, fz] = m.ahead;
  return { right: (-fz * x + fx * z) / m.H, up: y / m.H, ahead: (fx * x + fz * z) / m.H };
}
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Can this hand get to it? How much too far (yards; under 0 = in reach). */
export function short(m: Man3, s: 0 | 1, p: V3): number {
  const { ahead } = from(m, p);
  return far(m.shoulders[s], p) - m.H * (REACH + (BEHIND - REACH) * smooth(-ahead / 0.15));
}

/** One hand or both for a ball at this place. `was` = what he had begun with: that stays, unless it has come well over to the other side. */
export function sideOf(m: Man3, at: V3, was: Hands | null): 0 | 1 | null {
  const { right, ahead } = from(m, at);
  const alone = was?.one != null ? Math.abs(right) > TOGETHER || ahead < -0.02 : Math.abs(right) > ALONE || ahead < -0.08;
  return !alone ? null : (was?.one ?? (right > 0 ? 1 : 0));
}
/** It won't be his: his hands go up for it and don't get there. As far as this from the shoulder (heights), towards it, and no farther. */
const FALLS_SHORT = 0.24, UNDER = 0.05, CLEAR = 0.24;
export function shortOf(m: Man3, p: V3, one: 0 | 1 | null): V3 {
  const [l, r] = m.shoulders, o: V3 = one === null ? [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2] : m.shoulders[one];
  // (However near him it is taken: his hands stay this clear of it, or it reads as off his hands.)
  const n = far(p, o), f = Math.min(1, (FALLS_SHORT * m.H) / (n || 1), Math.max(0, n - CLEAR * m.H) / (n || 1));
  // (And a little under it: seen from behind there has to be air between them.)
  return [o[0] + (p[0] - o[0]) * f, o[1] + (p[1] - o[1]) * f - UNDER * m.H, o[2] + (p[2] - o[2]) * f];
}
/** The rules let it snap in from a bit past his fingertips. Where his hands really have it then: on the way from there to him, as far out as they get. */
export function atHand(m: Man3, p: V3, one: 0 | 1 | null): V3 {
  const out = () => Math.max(...(one === null ? [short(m, 0, p), short(m, 1, p)] : [short(m, one, p)]));
  const [l, r] = m.shoulders, to: V3 = one === null ? [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2] : m.shoulders[one];
  for (let i = 0; i < 6; i++) {
    const over = out() + 0.01, n = far(p, to) || 1;
    if (over <= 0.01) break;
    p = [p[0] + ((to[0] - p[0]) / n) * over, p[1] + ((to[1] - p[1]) / n) * over, p[2] + ((to[2] - p[2]) / n) * over];
  }
  return p;
}
/** It flies into them in this long: seen, never a jump. */
export const SNAP = 0.07;
/** It is his. He has it up there a moment, for everybody to see, and then brings it down to his chest: this long, all of it. One he takes at his chest goes straight in. */
export const IN = 0.46, IN_LOW = 0.24;
/** Where the ball is while he brings it in: `t` seconds after it was in his hands at `met`, `chest` = where he will hold it. `high` = he took it over his shoulders. */
export function broughtIn(met: V3, chest: V3, t: number, high: boolean): V3 {
  const stay = high ? 0.13 : 0.02, k = smooth((t - stay) / ((high ? IN : IN_LOW) - stay));
  return [0, 1, 2].map((i) => met[i]! * (1 - k) + chest[i]! * k) as unknown as V3;
}
/** Not his: his hands close where it was and fall away. How firmly they are still there, `t` seconds after it went by. */
export const letGo = (t: number) => 1 - smooth((t - 0.05) / 0.22);

/** What a man's hands, trunk and eyes are after, this frame (Rig.toBall). */
export interface ToBall {
  /** The middle of the ball, where it is or will be when he has it. */
  at: V3;
  /** Each hand, left and right, 0 to 1; and how much the palm turns to that point. */
  k: readonly [number, number];
  palm: number;
  /** How long his hands have to get there, from when they set off (seconds). */
  into?: number;
  /** One hand has something else to do: the stroke of a swat, the man beside him. */
  other?: { s: 0 | 1; at: V3; k: number; palm: number } | null;
  /** His trunk helps: leaned to his right, turned to his left (radians). */
  trunk: readonly [number, number];
  /** What he looks at, and how much. */
  look: V3;
  eyes: number;
}
/** How far his trunk goes along with a reach: over to that side, and round when it is behind him. An arm by itself looks like a doll's. */
export function helps(m: Man3, h: Hands): [number, number] {
  const { right, up, ahead } = from(m, h.at), k = Math.max(...h.k), side = Math.sign(right);
  const lean = Math.max(-0.42, Math.min(0.42, right * 0.75)) * (h.one === null ? 0.7 : 1);
  // (The shoulder of that hand goes towards it: forward for one in front of him, back for one behind.)
  // (With both to one behind him: his chest comes round to it.)
  const round = h.one === null ? (ahead < 0.05 && up > 0 ? -side * Math.min(0.35, (0.05 - ahead) * 2) : 0) : side * Math.max(-0.65, Math.min(0.4, ahead * 1.6 - (ahead < 0.05 ? 0.12 : 0))) * (up > 0.3 && ahead > 0 ? 0.5 : 1);
  return [lean * k, round * k];
}

/** How soon an arm has left what the drawing had it do, how soon it is back; and how quickly a hand gets where it is sent (a spring, one a second). */
const INTO = 0.18, OUT = 0.22, QUICK = 24;
/** One arm: it never whips to a ball. It sets off, gets faster, slows down as it is there, and stays with it. */
export class Arm {
  k = 0;
  private line = 0;
  private at: [number, number, number] | null = null;
  private v: [number, number, number] = [0, 0, 0];
  /** `to` = from his shoulder to the ball (yards), `want` = how much of the arm it should have. Gives where the hand is sent now. */
  step(to: V3 | null, want: number, dt: number, /** How far he has turned since the last picture (radians, + = to his left): his arm goes round with him. */ turned = 0, /** How long he has for it (seconds): no hurry when there is none. */ into = INTO): V3 | null {
    if (this.at && turned) {
      const [c, s] = [Math.cos(turned), Math.sin(turned)];
      for (const a of [this.at, this.v]) [a[0], a[2]] = [a[0] * c + a[2] * s, a[2] * c - a[0] * s];
    }
    this.line = Math.max(0, Math.min(1, this.line + Math.max(-dt / OUT, Math.min(dt / into, (to ? want : 0) - this.line))));
    this.k = smooth(this.line);
    if (this.k <= 0.001) return (this.at = null);
    if (to) {
      if (!this.at) [this.at, this.v] = [[...to], [0, 0, 0]];
      for (const i of [0, 1, 2] as const) {
        this.v[i] += (QUICK * QUICK * (to[i] - this.at[i]) - 2 * QUICK * this.v[i]) * dt;
        this.at[i] += this.v[i] * dt;
      }
    }
    return this.at;
  }
}
