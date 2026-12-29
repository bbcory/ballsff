/**
 * City · one small scene on each of the three streets: two play one on one at the curb's hoop and a third claps (Hoops), a father and his kid
 * throw a football, and now and then it gets past the kid (Field), one presses at the bench while another counts and racks the bar (Gym).
 * After dark they've gone home and somebody else is there. Nobody blocks: whoever he comes near steps aside, and the play waits.
 *
 * No draw of its own: every one of them, the balls and the bar are figures in the street's own batches (figures.ts). An arm that moves is
 * two or three figures in different poses, one of them shown; `run` gets one way to place them. Feet, seconds; a turn of 0 looks to +z.
 */
import * as THREE from "three";
import { strideOf, type Spot } from "./figures";
import { he } from "./notice";
import { FIGURES, type FigureLook, type FigurePose } from "./people";

/** Figure `n` of the scene's `spots`: shown or not, where (y: the ground under him), facing, and how far along his stride (-1: standing). */
export type Put = (n: number, on: boolean, x?: number, y?: number, z?: number, turn?: number, phase?: number) => void;
export interface Scene {
  spots: Spot[];
  /** Once the figures are built: returns what to do once a picture. */
  run(put: Put): (t: number) => void;
}

const who = (id: string, more: Partial<FigureLook> = {}): FigureLook => ({ ...FIGURES.find((f) => f.id === id)!, ...more });
const spot = (look: FigureLook, pose: string, x: number, z: number, more: Partial<Spot> = {}): Spot => ({ look, x, y: 0, z, turn: 0, pose: pose as FigurePose, play: true, ...more });
/** A piece that is no person (a ball, a bar), built about its own middle. */
const thing = (parts: [THREE.BufferGeometry, string][]): Spot => ({ look: { ...FIGURES[0]!, size: 1, wide: 1 }, x: 0, y: 0, z: 0, turn: 0, play: true, thing: parts });
const ball = (color: string, sx = 1, sy = 1, sz = 1, r = 0.45): Spot => thing([[new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz), color]]);

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (u: number) => u * u * (3 - 2 * u);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** From one place to another in the air, `high` feet over the straight line at the middle. */
const arc = (a: readonly [number, number, number], b: readonly [number, number, number], u: number, high: number): [number, number, number] =>
  [mix(a[0], b[0], u), mix(a[1], b[1], u) + 4 * high * u * (1 - u), mix(a[2], b[2], u)];

/**
 * The scene's own clock, which waits while he is close, and who steps out of his way: `from(i, x, z)` is where actor `i` is now,
 * given where the play has them.
 */
function manners() {
  const off: [number, number][] = [];
  let [clock, last, busy] = [0, NaN, false];
  return {
    tick(t: number): number {
      const dt = Number.isNaN(last) ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      if (!busy) clock += dt;
      busy = false;
      return clock;
    },
    from(i: number, x: number, z: number): [number, number] {
      const o = (off[i] ??= [0, 0]);
      let [wx, wz] = [0, 0];
      if (he.on) {
        const [dx, dz] = [x - he.x, z - he.z], d = Math.hypot(dx, dz);
        // (Right on top of them there is no "away": then to the side.)
        const [ux, uz] = d > 0.4 ? [dx / d, dz / d] : [1, 0];
        if (d < 5) (busy = true), ([wx, wz] = [ux * (5 - d), uz * (5 - d)]);
      }
      o[0] += (wx - o[0]) * 0.12;
      o[1] += (wz - o[1]) * 0.12;
      return [x + o[0], z + o[1]];
    },
  };
}

/** Shows one of an actor's poses and hides the rest: `ids` are their places in `spots`. */
function shown(put: Put, ids: readonly number[], which: number, x: number, y: number, z: number, turn: number, phase = -1) {
  ids.forEach((n, k) => put(n, k === which, x, y, z, turn, phase));
}

/** Somebody who walks a few yards to and fro, standing a moment at each end: the one who is there after dark. */
function rounds(look: FigureLook, x: number, y: number, z0: number, z1: number): Scene {
  return {
    spots: [spot(look, "walk", x, z0, { y })],
    run(put) {
      const m = manners(), pace = 2.6, leg = Math.abs(z1 - z0) / pace, wait = 3.5, stride = strideOf(look);
      return (t) => {
        const c = m.tick(t) % (2 * (leg + wait)), back = c > leg + wait, s = back ? c - leg - wait : c;
        const u = clamp(s / leg), z = back ? mix(z1, z0, u) : mix(z0, z1, u), going = s < leg;
        const [ax, az] = m.from(0, x, z);
        put(0, true, ax, y, az, (back ? z0 - z1 : z1 - z0) > 0 ? 0 : Math.PI, going ? (s * pace) / stride : -1);
      };
    },
  };
}

// ── Hoops: one on one at the curb's hoop (street-front.ts, at -11.2, -22, its rim toward +z) ──
function hoops(night: boolean): Scene {
  if (night) return rounds(who("nurse"), -15.4, 0.5, -12, -28);
  const [A, D, W] = [who("hooper"), who("runner", { shirt: "#27324f", night: { shirt: "#27324f" } }), who("teen")];
  const at = (look: FigureLook, pose: string) => spot(look, pose, -11.2, -15);
  const spots = [at(A, "s-ready"), at(A, "s-dribble"), at(A, "s-up"), at(D, "s-guard"), at(D, "s-up"), at(W, "s-clap-open"), at(W, "s-clap-shut"), ball("#d9722e")];
  const rim = [-11.2, 9.1, -19.95] as const;
  return {
    spots,
    run(put) {
      const m = manners();
      return (t) => {
        const c = m.tick(t) % 6;
        // He works to one side and back, the other one with him.
        const sway = Math.sin(clamp(c / 2) * Math.PI * 2) * 1.5, [ax, az] = m.from(0, -11.2 + sway, -12.6), [dx, dz] = m.from(1, -11.2 + sway * 0.8, -16.4);
        const bounce = Math.abs(Math.sin(c * Math.PI * 2.2)), jump = c > 2 && c < 2.7 ? Math.sin(((c - 2) / 0.7) * Math.PI) : 0;
        const moving = c < 2 ? Math.abs(sway) * 0.5 + c * 0.7 : -1;
        shown(put, [0, 1, 2], c < 2 ? (bounce > 0.5 ? 0 : 1) : c < 3.2 ? 2 : 0, ax, jump * 0.9, az, Math.PI, moving);
        shown(put, [3, 4], c > 2.1 && c < 3 ? 1 : 0, dx, jump * 0.7, dz, 0, moving);
        const [wx, wz] = m.from(2, -8.6, -18.4);
        shown(put, [5, 6], c > 3.4 && c < 5.2 && Math.sin(c * 22) > 0 ? 1 : 0, wx, 0, wz, -0.45);
        const hand: [number, number, number] = [ax - 0.95, 0.45 + bounce * 2.2, az - 1.05], up: [number, number, number] = [ax - 0.3, 6.5, az - 0.6];
        const b = c < 2 ? hand : c < 2.3 ? ([ax - 0.3, mix(3.5, 6.5, (c - 2) / 0.3) + jump * 0.9, az - 0.7] as [number, number, number]) :
          c < 3.3 ? arc(up, rim, (c - 2.3) / 1, 4) :
          c < 3.8 ? ([rim[0], mix(rim[1], 0.45, ease((c - 3.3) / 0.5)), rim[2] + 0.1] as [number, number, number]) :
          arc([rim[0], 0.45, rim[2]], [ax - 0.95, 2.2, az - 1.05], clamp((c - 3.8) / 2.1), 1.2);
        put(7, true, b[0], b[1], b[2], 0);
      };
    },
  };
}

// ── Field: catch on the pavement. The third throw gets past the kid, who runs after it. ──
function field(night: boolean): Scene {
  if (night) return rounds(who("skater"), -16.6, 0.5, 6, -10);
  // (Out by the curb: the goal post and the palm stand behind them, not between.)
  const X = -13.4;
  const [F, K] = [who("big-man", { shirt: "#1f8f95" }), who("twin-b", { shirt: "#f0b84a" })];
  const at = (look: FigureLook, pose: string) => spot(look, pose, X, 0, { y: 0.5 });
  const spots = [at(F, "s-ready"), at(F, "s-throw-back"), at(F, "s-throw-out"), at(F, "s-catch"), at(K, "s-ready"), at(K, "s-throw-back"), at(K, "s-throw-out"), at(K, "s-catch"), ball("#c4561f", 0.7, 0.7, 1.15, 0.73)];
  const [FZ, KZ, Y] = [5, -7, 0.5];
  return {
    spots,
    run(put) {
      const m = manners(), stride = strideOf(K);
      return (t) => {
        const c = m.tick(t) % 10;
        const [fx, fz] = m.from(0, X, FZ);
        // Away after the one that got past, and back with it.
        const off = c < 6 ? 0 : c < 7.3 ? ease((c - 6) / 1.3) : c < 7.7 ? 1 : c < 9 ? 1 - ease((c - 7.7) / 1.3) : 0;
        const [kx, kz] = m.from(1, X, KZ - off * 5.5);
        const running = (c >= 6 && c < 7.3) || (c >= 7.7 && c < 9);
        // Which pose: 0 easy, 1 arm back, 2 arm through, 3 hands up for it.
        const father = c < 0.5 ? 1 : c < 0.9 ? 2 : c > 3.4 && c < 4.4 ? 3 : c >= 4.4 && c < 4.9 ? 1 : c >= 4.9 && c < 5.3 ? 2 : c > 9.3 ? 3 : 0;
        const kid = c > 1 && c < 2.3 ? 3 : c >= 2.3 && c < 2.8 ? 1 : c >= 2.8 && c < 3.2 ? 2 : c > 5.2 && c < 5.9 ? 3 : c >= 9 && c < 9.3 ? 1 : c >= 9.3 && c < 9.7 ? 2 : 0;
        shown(put, [0, 1, 2, 3], father, fx, Y, fz, Math.PI);
        shown(put, [4, 5, 6, 7], kid, kx, Y, kz, c >= 6 && c < 7.3 ? Math.PI : 0, running ? (off * 5.5) / stride : -1);
        const fh = [fx + 0.7, Y + 4.6, fz - 1.2] as const, kh = [kx - 0.2, Y + 2.8, kz + 0.9] as const, ground = [X, Y + 0.5, KZ - 6.3] as const;
        const b = c < 0.7 ? ([fx + 0.9, Y + 5.4, fz + 0.5] as [number, number, number]) :
          c < 1.7 ? arc(fh, kh, c - 0.7, 3) : c < 2.9 ? [...kh] as [number, number, number] :
          c < 3.8 ? arc(kh, fh, (c - 2.9) / 0.9, 2.4) : c < 5.1 ? [...fh] as [number, number, number] :
          c < 6 ? arc(fh, [kx + 0.3, Y + 3.6, kz + 0.2], (c - 5.1) / 0.9, 3) :
          c < 6.9 ? arc([kx + 0.3, Y + 3.6, KZ], ground, (c - 6) / 0.9, 0.9) :
          c < 7.5 ? ([...ground] as [number, number, number]) :
          c < 9.4 ? ([...kh] as [number, number, number]) : arc([kx - 0.2, Y + 3.4, kz + 0.9], fh, clamp((c - 9.4) / 0.6), 2);
        put(8, true, b[0], b[1], b[2], 0);
      };
    },
  };
}

// ── Gym: the press at the bench (street-front.ts "weights" at 10.1, 4: the rack is at its -z end) ──
function gym(night: boolean): Scene {
  // (In the colors of the rack it comes off: street-front.ts "weights".)
  const plate = (r: number, w: number, color: string, x: number): [THREE.BufferGeometry, string] => [new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).translate(x, 0, 0), color];
  const bar = thing([
    [new THREE.CylinderGeometry(0.13, 0.13, 6.4, 6).rotateZ(Math.PI / 2), "#aeb9c8"],
    ...[-1, 1].flatMap((s) => [plate(0.68, 0.32, "#f2b632", s * 2.35), plate(0.5, 0.28, "#2fb3a8", s * 2.7), plate(0.2, 0.16, "#aeb9c8", s * 2.98)]),
  ]);
  const RACK = [10.1, 3.9, 0.8] as const;
  if (night) {
    // A couple who sit on the bench, their heads together; the bar is where it was left.
    const [a, b] = [who("student"), who("skater")];
    return {
      spots: [spot(a, "sitB", 10.5, 2.3, { y: 0.55 }), spot(b, "sitB", 10.5, 3.9, { y: 0.55 }), bar],
      run(put) {
        put(2, true, ...RACK, 0);
        const m = manners();
        return (t) => {
          const c = m.tick(t), lean = 0.18 + Math.max(0, Math.sin(c * 0.5)) * 0.25;
          for (const [i, z, turn] of [[0, 2.3, lean], [1, 3.9, -lean]] as const) {
            const [x, az] = m.from(i, 10.5, z);
            put(i, true, x, 0.55, az, -Math.PI / 2 + turn);
          }
        };
      },
    };
  }
  const [L, S] = [who("runner", { shirt: "#c8503f", shorts: true }), who("painter")];
  const at = (look: FigureLook, pose: string, z: number) => spot(look, pose, 10.1, z);
  const spots = [...["s-lie-down", "s-lie-1", "s-lie-2", "s-lie-up"].map((p) => at(L, p, 6.5)), at(S, "s-count", -0.6), at(S, "s-spot", -0.6), at(S, "s-ready", -0.6), bar];
  return {
    spots,
    run(put) {
      const m = manners();
      return (t) => {
        const c = m.tick(t) % 8;
        // Three presses from 1 to 5.8, then the spotter takes it back to the rack.
        const rep = c > 1 && c < 5.8 ? 0.5 + 0.5 * Math.cos(((c - 1) / 1.6) * Math.PI * 2) : 1;
        // The arms bend and straighten in four steps, and the bar is at the height of the hands shown.
        const step = Math.round(rep * 3), held = 3.35 + step * 0.4;
        shown(put, [0, 1, 2, 3], step, 10.1, 0, 6.5, 0);
        const [sx, sz] = m.from(1, 10.1, -0.6);
        const counts = c > 1 && c < 5.8, takes = c >= 5.8 && c < 7;
        shown(put, [4, 5, 6], takes ? 1 : counts && (c - 1) % 1.6 > 0.95 ? 0 : 2, sx, 0, sz, 0);
        const home = c < 1 ? 1 - ease(clamp((c - 0.4) / 0.6)) : ease(clamp((c - 5.9) / 0.8));
        put(7, true, RACK[0], mix(held, RACK[1], home), mix(2, RACK[2], home), 0);
      };
    },
  };
}

export const SCENES = { hoops, field, gym } as const;
