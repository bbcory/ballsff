// Park online: the computer's thumb for TWO ON TWO for two friends (scripts/park/two-mates.ts and the test page). Never shipped.
import type { MateDown } from "@/lib/park/net/two-mates";

/** One phone's thumb for one picture. (The test page's computer thumbs use it too.) */
export function hand(p: { of: MateDown | null; leg: number; up: boolean }, s: MateDown, how: "good" | "still" | "slow" = "good") {
  if (p.of !== s) [p.of, p.leg, p.up] = [s, 0, false];
  const m = s.me, b = s.free.ball;
  if (s.phase !== "live") return;
  // (Thumbs that lose: one that never moves, and one that jogs his way and stands under the ball without jumping.)
  if (how === "still") return s.thumb(0, 0);
  if (how === "slow" && (s.flying || s.carry)) return s.thumb(0, 0);
  if (s.carry && !s.carry.over && s.wr === m) return s.thumb(m.x < 3 ? 0.3 : m.x > 50 ? -0.3 : 0, 1);
  if (s.flying && b && s.wr === m) {
    const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 - m.y, d = Math.hypot(dx, dy), go = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
    if (!m.leap) s.thumb(d < 0.12 ? 0 : (dx / d) * go, d < 0.12 ? 0 : (dy / d) * go);
    if (!p.up && left <= 0.27 && b.aim.z > m.tall * 0.86) (p.up = true), s.press("jump");
    return;
  }
  if (s.end || !s.gone0) return s.thumb(0, s.end ? 0 : 0.4);
  const way = s.ways.you, to = way[Math.min(p.leg + 1, way.length - 1)]!, d = Math.hypot(to[0] - m.x, to[1] - m.y);
  if (p.leg < way.length - 1 && d < 1) p.leg++;
  const k = how === "slow" ? 0.55 : 1;
  s.thumb(p.leg < way.length - 1 ? ((to[0] - m.x) / (d || 1)) * k : 0, p.leg < way.length - 1 ? ((to[1] - m.y) / (d || 1)) * k : 0.25 * k);
}
