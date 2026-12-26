/** The jump and dive camera in the practice as it goes on, up the field and back: how fast does it turn, from how far round is he SEEN at the catch (the angle between where the
 *  camera looks and the way he FLIES: 0 is straight from behind, soles and a back), is he in the picture. `other`: as if a dive were looked at from the other side.
 *  bun scripts/air/leap-turn.ts [other] */
import { AirCam } from "../../src/components/rebuild/gameday/air-shot";
import { run } from "./on";
import { THUMBS } from "./goals";
const eye = new AirCam();
const ease = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-k)), D = 180 / Math.PI, H = 1 / 60, tv = Math.tan((43.8 / 2) / D), W = 844, HT = 390;
const got: Record<string, number[]> = {}, fast: Record<string, number> = {}; const other = process.argv.includes("other");
let h0 = 0, c: any = null, out = 0, all = 0, was: string | null = null;
run(120, 4, 60, THUMBS.good, 0.5, undefined, (s) => {
  const w0 = eye.shot(s, H, !c), dives = s.free.ball?.needs === "dive", w = other && dives ? { ...w0, orbit: -s.heading - (w0.orbit! + s.heading) } : w0, k = c ? H : 9; c ??= { fx: 0, fy: 0, back: 0, height: 0, ahead: 0, look: 0, orbit: 0 };
  const o0 = c.orbit + h0;
  h0 = s.heading;
  Object.assign(c, { fx: ease(c.fx, w.fx, k * w.speed), fy: ease(c.fy, w.fy, k * w.speed), back: ease(c.back, w.back, k * 2.6), height: ease(c.height, w.height, k * 2.6), ahead: ease(c.ahead, w.ahead, k * 2.6), look: ease(c.look, w.lookUp ?? 0, k * 3), orbit: ease(c.orbit, w.orbit ?? 0, k * ((w as any).round ?? 2.2)) });
  const m = s.me, dir = s.way > 0 ? "up  " : "back", turning = Math.abs(Math.sin(s.heading)) > 0.01;
  if (k < 1) fast[dir] = Math.max(fast[dir] ?? 0, Math.abs(c.orbit + s.heading - o0) * D * 60);
  if (m.leap && !turning) {
    const at = [c.fx + Math.sin(c.orbit) * c.back, c.fy - Math.cos(c.orbit) * c.back, c.height], to = [c.fx - Math.sin(c.orbit) * c.ahead, c.fy + Math.cos(c.orbit) * c.ahead, c.look];
    const f = [0, 1, 2].map((i) => to[i]! - at[i]!), n = Math.hypot(...f), F = f.map((x) => x / n), rl = Math.hypot(F[0]!, F[1]!), R = [F[1]! / rl, -F[0]! / rl, 0], U = [R[1]! * F[2]!, -R[0]! * F[2]!, R[0]! * F[1]! - R[1]! * F[0]!], d = [m.x - at[0]!, m.y - at[1]!, m.up + 1.5 - at[2]!], dot = (a: number[]) => a[0]! * d[0]! + a[1]! * d[1]! + a[2]! * d[2]!, z = dot(F), x = W / 2 + (dot(R) / z / (tv * (W / HT))) * (W / 2), y = HT / 2 - (dot(U) / z / tv) * (HT / 2);
    all++; if (z < 1 || x < 150 || x > W - 230 || y < 20 || y > HT - 20) out++;
  }
  if (s.free.held === m.id && was !== s.free.held && m.leap && !turning) { const seen = Math.abs(((((-c.orbit - Math.atan2(m.vx, m.vy)) * D) % 360) + 540) % 360 - 180); (got[`${dir} ${m.leap.kind}`] ??= []).push(seen); }
  was = s.free.held;
});
for (const [k, a] of Object.entries(got)) { a.sort((x, y) => x - y); console.log(k, `${a.length} catches, seen from ${a[0]!.toFixed(0)} / ${a[a.length >> 1]!.toFixed(0)} / ${a[a.length - 1]!.toFixed(0)} degrees (least, middle, most)`); }
console.log("swings round him at most, degrees a second (besides the turn at the end of the field):", JSON.stringify(fast), "| in the air he is out of the picture or under a button in", out, "of", all, "pictures");
