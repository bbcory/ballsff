// The computer's thumb for ONE ON ONE for two (scripts/park/one-two.ts and the test page's ?auto=1): a receiver who runs to the ball
// and jumps for it, a corner who stays on him and jumps too, from what this phone's own screen shows. Never shipped.
import type { TwoBall } from "@/lib/park/net/one-two";
import { LEAP } from "@/lib/rebuild/play/air";

export interface Thumb {
  /** The ball this thumb has pressed for; the one it knows; how far off its best moment it means to be (seconds). */
  pressed: TwoBall | null;
  of: TwoBall | null;
  jit: number;
  next: () => number;
}
export const newThumb = (next: () => number): Thumb => ({ pressed: null, of: null, jit: 0, next });
export function thumbs(p: Thumb, s: TwoBall) {
  if (p.of !== s) [p.of, p.jit] = [s, Math.round((p.next() * 2 - 1) * 3) / 60];
  if (s.part === "idle" || s.phase !== "live") return;
  const w = s.free, b = w.ball, r = s.wr, c = s.cb!, mine = s.part === "host" ? r : c;
  const flying = s.flying && b && !b.loose;
  let to: [number, number];
  if (flying) to = [b.aim.x + (mine === c ? (c.x < r.x ? -0.4 : 0.4) : 0), b.aim.y];
  else if (mine === r) to = [r.x + (s.carry && !s.carry.over ? (c.x > r.x ? -3 : 3) : 0), r.y + 8];
  else to = s.end ? [r.x, r.y] : [r.x, r.y + 4];
  const dx = to[0] - mine.x, dy = to[1] - mine.y, d = Math.hypot(dx, dy), k = d < 0.2 ? 0 : Math.min(1, d / 1.5) / d;
  // (The corner's picture looks the other way: his thumb is the other way round.)
  if (mine === r) s.thumb(dx * k, dy * k);
  else s.thumb(-dx * k, -dy * k);
  if (flying && p.pressed !== s) {
    const left = b.aim.t - w.t, dive = b.needs === "dive";
    if (d < 4.5 && left < (dive ? 0.3 : LEAP.jump.peak) + p.jit) (p.pressed = s), s.press(dive && mine === r ? "dive" : "jump");
  }
}
