/**
 * Two teammates glad about the same thing, together: a high five, a chest bump. Only where they are drawn: once the play is over, the
 * man who did it and a teammate already standing near him are drawn a step nearer and face to face, do it, and are let go again.
 * Where the game has them never changes. Arcade only (court3d.ts asks). Clips from scripts/athlete/hoops2/cheer.py.
 */
import { roll } from "./finishes";

/** How far apart they stand, hips to hips (heights). Each does the same move. */
export const DUO: Readonly<Record<string, number>> = { e_five: 0.6, e_low: 0.6, e_fore: 0.58, e_fists: 0.6, e_shake: 0.6, e_bump: 0.48 };
const IDS = Object.keys(DUO);

export interface Mate {
  /** Where the game has him (scene, feet), how tall and heavy he is, and whether nothing else has him. */
  x: number;
  z: number;
  tall: number;
  wt: number;
  free: boolean;
  /** How fast he is going (feet a second). */
  going: number;
  team: number;
  id: string;
}
/** The furthest either is drawn from where he is, and the furthest apart they may be to start with (feet). */
export const STEP = 2.6;
const NEAR = 9;
/** Seconds: to come together, and when they start the move. After a basket there is little more than a second before play moves to the
 *  other end, so they wind up as they come: hands meet about 0.4 in. */
const COME = 0.4;
const BEGIN = 0.08;
const GO = 0.45;

export class Duo {
  private wanted: { who: number; n: number; until: number } | null = null;
  private now: { a: number; b: number; id: string; t: number; T: number; left: number; k: number } | null = null;
  private last = "";
  /** He looked round for somebody and nobody came: he may do something by himself. Called once. */
  onAlone: ((who: number, n: number) => void) | null = null;
  private looked = 0;
  /** Something happened worth sharing: who did it, and how far his nearest teammate is. True if they mean to. */
  want(who: number, n: number, often: number, id: string, near: number) {
    if (near > NEAR || roll("together", n, id) >= often) return false;
    this.wanted = { who, n, until: n + 260 };
    this.looked = 0;
    return true;
  }
  /** Whether he is in one now. */
  has(i: number) {
    return !!this.now && (this.now.a === i || this.now.b === i);
  }
  /**
   * Once a frame. `dead`: the play is over. `start` is called for each man as they begin. Back come the two of them, how far each is
   * moved, which way he faces and how much of that there is yet; null when nobody is in one.
   */
  step(men: readonly Mate[], n: number, dead: boolean, dt: number, ready: (id: string) => boolean, secs: (id: string) => number, start: (i: number, id: string) => void): { i: number; x: number; z: number; yaw: number; k: number }[] | null {
    const w = this.wanted;
    if (w && (n > w.until || n < w.n)) this.wanted = null;
    else if (w && dead && !this.now) {
      const a = men[w.who]!;
      let best = NEAR;
      let mate = -1;
      if (a.free && a.going < 4)
        men.forEach((o, i) => {
          const d = Math.hypot(o.x - a.x, o.z - a.z);
          if (i !== w.who && o.team === a.team && o.free && o.going < 4 && d < best) [best, mate] = [d, i];
        });
      const l = IDS.filter((x) => x !== this.last && ready(x));
      if (mate >= 0 && l.length) {
        const id = l[Math.floor(roll("two", w.n, a.id) * l.length)]!;
        this.now = { a: w.who, b: mate, id, t: 0, T: secs(id), left: 0, k: 0 };
        this.last = id;
        this.wanted = null;
      } else if (a.free && (this.looked += dt) > 0.12) {
        this.wanted = null;
        this.onAlone?.(w.who, w.n);
      }
    }
    const p = this.now;
    if (!p) return null;
    const [a, b] = [men[p.a]!, men[p.b]!];
    const was = p.t;
    p.t += dt;
    // (One of them has somewhere to be: they part.)
    if (!p.left && (!dead || a.going > 6 || b.going > 6 || p.t > BEGIN + p.T)) p.left = p.t;
    if (!p.left && was < BEGIN && p.t >= BEGIN) for (const i of [p.a, p.b]) start(i, p.id);
    const ease = (u: number) => {
      const x = Math.max(0, Math.min(1, u));
      return x * x * (3 - 2 * x);
    };
    const to = p.left ? 0 : ease(p.t / COME);
    p.k = p.left ? p.k - Math.min(p.k, dt / GO) : Math.max(p.k, to);
    if (p.left && p.k <= 0) {
      this.now = null;
      return null;
    }
    const wide = (m: Mate) => Math.max(0, Math.min(1, (m.wt - 200) / 90)) * 0.05;
    const gap = (DUO[p.id]! + wide(a) + wide(b)) * ((a.tall + b.tall) / 2);
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const d = Math.max(0.01, Math.hypot(dx, dz));
    const [ux, uz] = [dx / d, dz / d];
    const s = Math.max(-STEP, Math.min(STEP, (d - gap) / 2));
    const face = Math.atan2(ux, uz);
    return [
      { i: p.a, x: ux * s, z: uz * s, yaw: face, k: p.k },
      { i: p.b, x: -ux * s, z: -uz * s, yaw: face + Math.PI, k: p.k },
    ];
  }
}
