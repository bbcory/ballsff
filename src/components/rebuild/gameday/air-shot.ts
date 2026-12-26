/** The camera of free football while one ball is thrown to one man. Pure, so that how long the ball can be seen can be measured (scripts/air/see.ts). */
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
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
  const m = s.me, w = s.free, b = w.ball, up = b && !w.held && !w.dead ? b : null;
  const flip = s.mode === "corner";
  const calm = CALM.on && !flip;
  if (!up && calm) return { fx: m.x, fy: m.y, back: CALM.back, height: CALM.height, ahead: 7, flip, lift: 0, speed: CALM.speed, pan: 1, lookUp: 0.8 };
  if (!up && flip) return { fx: m.x, fy: m.y, back: COVER.back - 1.2, height: COVER.height - 0.4, ahead: 7, flip, lift: 0, speed: 7, pan: 1 };
  if (!up) return { fx: m.x, fy: m.y, back: 8.6, height: 4.8, ahead: 7, flip, lift: 0, speed: 7, pan: 1 };
  if (flip) return { fx: m.x * 0.8 + up.x * 0.2, fy: m.y, back: COVER.back, height: COVER.height, ahead: 6, flip, lift: 0, speed: 7, pan: 1, lookUp: Math.min(COVER.most, 0.6 + Math.max(0, up.z - 3) * COVER.look) };
  // It comes from behind him: the camera drops back as it leaves the hand, until it has the ball in front of it too, and rides in with it. He runs in the lower
  // half of the picture, small and then bigger, and it comes down through the upper one.
  const behind = Math.max(0, m.y - up.y), more = Math.max(0, Math.min(FAR.most, behind + FAR.over + Math.max(0, up.z - 4) * FAR.rise - 9)), high = Math.max(0, up.z - 3);
  if (calm) {
    const far = Math.max(0, Math.min(CALM.most, behind + CALM.over + Math.max(0, up.z - 4) * FAR.rise - CALM.back));
    return { fx: m.x * 0.75 + up.x * 0.25, fy: m.y - far, back: CALM.back, height: CALM.height + far * 0.08, ahead: 6 + far, flip, lift: 0, speed: CALM.speed, pan: 1, lookUp: Math.min(FAR.look, 0.8 + high * 0.6) };
  }
  return { fx: m.x * 0.7 + up.x * 0.3, fy: m.y - more, back: 9, height: 5 + more * FAR.up, ahead: 6 + more, flip, lift: 0, speed: 7, pan: 1, lookUp: Math.min(FAR.look, 0.8 + high * 0.6) };
}
