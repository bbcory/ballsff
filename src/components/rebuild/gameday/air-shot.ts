/** The camera of free football while one ball is thrown to one man. Pure, so that how long the ball can be seen can be measured (scripts/air/see.ts). */
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
import type { CamWant } from "./stage3d";

/** How far the camera drops back at most, how far behind the ball it stays and how much farther for a high one, how much it rises, how high it looks. */
const FAR = { most: 13, over: 6, rise: 1.6, up: 0.12, look: 5.5 };
/** Behind him and wide enough to run. With the ball on its way: farther back and higher the higher it is, so that the ball and he are both in the picture. */
export function airShot(s: AirPractice): CamWant {
  const m = s.me, w = s.free, b = w.ball, up = b && !w.held && !w.dead ? b : null;
  const flip = s.mode === "corner";
  if (!up) return { fx: m.x, fy: m.y, back: 8.6, height: 4.8, ahead: 7, flip, lift: 0, speed: 7, pan: 1 };
  if (flip) return { fx: m.x * 0.7 + up.x * 0.3, fy: m.y, back: 10.5, height: 5.2 + Math.min(1.4, Math.max(0, up.z - 3) * 0.2), ahead: 6, flip, lift: 0, speed: 7, pan: 1, lookUp: Math.min(4.6, 0.6 + Math.max(0, up.z - 3) * 0.55) };
  // It comes from behind him: the camera drops back as it leaves the hand, until it has the ball in front of it too, and rides in with it. He runs in the lower
  // half of the picture, small and then bigger, and it comes down through the upper one.
  const behind = Math.max(0, m.y - up.y), more = Math.max(0, Math.min(FAR.most, behind + FAR.over + Math.max(0, up.z - 4) * FAR.rise - 9)), high = Math.max(0, up.z - 3);
  return { fx: m.x * 0.7 + up.x * 0.3, fy: m.y - more, back: 9, height: 5 + more * FAR.up, ahead: 6 + more, flip, lift: 0, speed: 7, pan: 1, lookUp: Math.min(FAR.look, 0.8 + high * 0.6) };
}
