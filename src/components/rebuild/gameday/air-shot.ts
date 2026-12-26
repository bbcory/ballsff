/** The camera of free football while one ball is thrown to one man. Pure, so that how long the ball can be seen can be measured (scripts/air/see.ts). */
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
import { leapShot } from "./air-leap";
import type { CamWant } from "./stage3d";

/** How far the camera drops back at most, how far behind the ball it stays and how much farther for a high one, how much it rises, how high it looks. */
const FAR = { most: 13, over: 6, rise: 1.6, up: 0.12, look: 5.5 };
/**
 * The same, calmer (off; for whoever gets dizzy from it): he is farther away all the time he runs, so that nothing rushes back as the ball is thrown, and the camera
 * takes its time. The ball is seen as long.
 */
export const CALM = { on: false, back: 13.5, height: 6.1, most: 9.5, over: 7, speed: 4.2 };
/** He covers: the ball comes at him over everybody. How far back, how high, how much it looks up after the ball: never so much that his own feet leave the picture. */
export const COVER = { back: 13.5, height: 6, look: .55, most: 4.6 };
/** Behind him and wide enough to run. With the ball on its way: farther back and higher the higher it is, so that the ball and he are both in the picture. */
export function airShot(s: AirPractice): CamWant {
  const m = s.me, w = s.free, b = w.ball, up = b && s.flying ? b : null;
  const flip = s.mode === "corner";
  const calm = CALM.on && !flip;
  // He covers: it looks back at the passer, and turns with them at the end of the field.
  const back = { orbit: -s.heading - Math.PI, round: 2.2, flip: false, lift: 0, pan: 1 };
  if (!up && flip) return { fx: m.x, fy: m.y, back: COVER.back - 1.2, height: COVER.height - 0.4, ahead: 7, speed: 7, ...back };
  if (flip) return { fx: m.x * 0.8 + up!.x * 0.2, fy: m.y, back: COVER.back, height: COVER.height, ahead: 6, speed: 7, ...back, lookUp: Math.min(COVER.most, 0.6 + Math.max(0, up!.z - 3) * COVER.look) };
  // Always along the way he runs: up the field, or back again after the turn at its end.
  const [dx, dy] = [Math.sin(s.heading), Math.cos(s.heading)], round = { orbit: -s.heading, round: 2.2, flip: false, lift: 0, pan: 1 };
  if (!up && calm) return { fx: m.x, fy: m.y, back: CALM.back, height: CALM.height, ahead: 7, speed: CALM.speed, lookUp: 0.8, ...round };
  if (!up) return { fx: m.x, fy: m.y, back: 8.6, height: 4.8, ahead: 7, speed: 7, ...round };
  // It comes from behind him: the camera drops back as it leaves the hand, until it has the ball in front of it too, and rides in with it. He runs in the lower
  // half of the picture, small and then bigger, and it comes down through the upper one.
  const [bx, by] = [up.x - m.x, up.y - m.y], behind = Math.max(0, -(bx * dx + by * dy)), aside = bx * dy - by * dx;
  const more = Math.max(0, Math.min(FAR.most, behind + FAR.over + Math.max(0, up.z - 4) * FAR.rise - 9)), high = Math.max(0, up.z - 3);
  const at = (side: number, back: number) => ({ fx: m.x + dy * aside * side - dx * back, fy: m.y - dx * aside * side - dy * back });
  if (calm) {
    const far = Math.max(0, Math.min(CALM.most, behind + CALM.over + Math.max(0, up.z - 4) * FAR.rise - CALM.back));
    return { ...at(0.25, far), back: CALM.back, height: CALM.height + far * 0.08, ahead: 6 + far, speed: CALM.speed, lookUp: Math.min(FAR.look, 0.8 + high * 0.6), ...round };
  }
  return { ...at(0.3, more), back: 9, height: 5 + more * FAR.up, ahead: 6 + more, speed: 7, lookUp: Math.min(FAR.look, 0.8 + high * 0.6), ...round };
}

/** How they run (play/feel.ts): the camera goes by his place and hardly by his turns. How fast it is after him, and how much of the look from the side is left. */
const AFTER = { A: { speed: 1, swing: 1 }, B: { speed: 1.6, swing: 0.5 }, C: { speed: 2.4, swing: 0 } } as const;
/** Whatever asks for it, the look from the side never swings faster than this (radians a second). */
const SWING = (80 * Math.PI) / 180;
/**
 * The camera of the practice: the shot above, and round him while he is in the air (air-leap.ts). The two swings are kept apart: the turn at the end of the field has to be
 * followed at once, the look from the side goes out and comes back gently.
 */
export class AirCam {
  private lean = 0;
  shot(s: AirPractice, dt: number, cut = false): CamWant {
    const q = AFTER[s.feel], shot = airShot(s), base = s.feel === "A" ? shot : { ...shot, speed: shot.speed * q.speed }, slow = base.round ?? 2.2, want = q.swing ? leapShot(s, base) : base;
    if (base.round === undefined) return want;
    const go = ((want.orbit ?? 0) - (base.orbit ?? 0) - this.lean) * (1 - Math.exp(-slow * dt)), most = SWING * q.swing * dt;
    this.lean = cut ? 0 : this.lean + Math.max(-most, Math.min(most, go));
    return { ...want, orbit: (base.orbit ?? 0) + this.lean, round: 30 };
  }
}
