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
  if (!up && flip) return { fx: m.x, fy: m.y, back: COVER.back - 1.2, height: COVER.height - 0.4, ahead: 7, flip, lift: 0, speed: 7, pan: 1 };
  if (flip) return { fx: m.x * 0.8 + up!.x * 0.2, fy: m.y, back: COVER.back, height: COVER.height, ahead: 6, flip, lift: 0, speed: 7, pan: 1, lookUp: Math.min(COVER.most, 0.6 + Math.max(0, up!.z - 3) * COVER.look) };
  // Always along the way he runs: up the field, or back again after the turn at its end.
  const [dx, dy] = [Math.sin(s.heading), Math.cos(s.heading)], round = { orbit: -s.heading, round: 2.2, flip, lift: 0, pan: 1 };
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

/**
 * The camera of the practice: the shot above, and round him while he is in the air (air-leap.ts). The two swings are kept apart: the turn at the end of the field has to be
 * followed at once, the look from the side goes out and comes back gently.
 */
export class AirCam {
  private lean = 0;
  shot(s: AirPractice, dt: number, cut = false): CamWant {
    const base = airShot(s), slow = base.round ?? 2.2, want = leapShot(s, base);
    if (base.round === undefined) return want;
    this.lean = cut ? 0 : this.lean + ((want.orbit ?? 0) - (base.orbit ?? 0) - this.lean) * (1 - Math.exp(-slow * dt));
    return { ...want, orbit: (base.orbit ?? 0) + this.lean, round: 30 };
  }
}

/** LOOK: the camera in front of him, looking back at the ball. Yards from him, height, seconds to turn, how far off the ball's line (radians, so that his head isn't in front of it). */
export const LOOK = { back: 10.5, height: 2.3, turn: 0.4, off: 0.17, past: 6 };
/**
 * The LOOK button. Held, the camera swings round him; let go, it swings back the same way. No cut either way. What the stick means doesn't change: it runs him over
 * the field, not over the picture. A press of JUMP or DIVE by sliding over from LOOK (`stay`) keeps the picture until the ball is decided.
 */
export class Looking {
  held = false;
  stay = false;
  /** 0: behind him, 1: all the way round. */
  k = 0;
  private side = 1;
  private angle = Math.PI;
  private rise = 0;
  shot(s: AirPractice, dt: number): CamWant {
    const w = s.free, b = w.ball, m = s.me, a = airShot(s), up = !!b && !w.held && !w.dead && !b.loose && s.mode !== "corner";
    if (!up) this.stay = false;
    const on = up && (this.held || this.stay);
    if (on && this.k === 0) {
      // Round by the side where there is more field, and then along the ball's own line.
      this.side = m.x > (s.room.left + s.room.right) / 2 ? -1 : 1;
      const o = Math.atan2(b!.vx, -b!.vy);
      this.angle = (this.side > 0 ? (o < 0 ? o + Math.PI * 2 : o) : o > 0 ? o - Math.PI * 2 : o) - this.side * LOOK.off;
      this.rise = 0;
    }
    this.k = Math.max(0, Math.min(1, this.k + (on ? dt : -dt) / LOOK.turn));
    if (this.k === 0) return a;
    // (Not through the fence at the end of a small field: nearer to him then.)
    const back = Math.max(5, Math.min(LOOK.back, s.room.far + 1 - m.y));
    if (up) {
      // Halfway between his feet and the ball: both in the picture.
      const far = Math.hypot(b!.x - m.x, b!.y - m.y), feet = Math.atan2(LOOK.height, back), ball = Math.atan2(b!.z - LOOK.height, back + far);
      this.rise = Math.tan((ball - feet) / 2) * (back + LOOK.past);
    }
    const t = this.k * this.k * (3 - 2 * this.k), mix = (p: number, q: number) => p + (q - p) * t;
    return { ...a, fx: mix(a.fx, m.x), fy: mix(a.fy, m.y), back: mix(a.back, back), height: mix(a.height, LOOK.height), ahead: mix(a.ahead, LOOK.past), orbit: this.angle * t, lookUp: mix(a.lookUp ?? 0, LOOK.height + this.rise), rate: 16, round: true };
  }
}
