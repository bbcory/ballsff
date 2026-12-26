/** Free football's camera at a jump and a dive (air-leap.ts) beside the one there is (air-shot.ts), with the stage's own easing and lens:
 *  how long the ball is in the picture before it is due, whether it is in it all the time he is off his feet, how big he is then, and
 *  from how far round he is seen (0° = straight from behind: shoes and a back).   bun scripts/air/see-leap.ts [width height] */
import { airShot } from "../../src/components/rebuild/gameday/air-shot";
import { leapShot, type LeapContact } from "../../src/components/rebuild/gameday/air-leap";
import type { CamWant } from "../../src/components/rebuild/gameday/stage3d";
import type { AirMode, AirPractice, Throw } from "../../src/lib/rebuild/play/air-practice";
import { one } from "./feel";
const [W, H] = [Number(process.argv[2]) || 844, Number(process.argv[3]) || 390], rad = Math.PI / 180, aspect = W / H, hf = aspect < 1 ? 54 : 82;
const vf = Math.max(30, Math.min(96, (2 * Math.atan(Math.tan((hf * rad) / 2) / aspect)) / rad)), ease = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-k));
type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => ((n) => [a[0] / n, a[1] / n, a[2] / n])(Math.hypot(...a) || 1);
/** The contact written by hand, as the rules will fill it (contact.ts): a first pass finds when his hands were on the ball, the second is told at the press. */
const hands = new Map<string, number>();
function contactFor(s: AirPractice, key: string) {
  const m = s.me as AirPractice["me"] & { contact?: LeapContact | null }, l = m.leap;
  if (!l) return void (m.contact = null);
  if (m.contact && m.contact.at === l.at) return;
  const t = hands.get(key);
  m.contact = t === undefined ? null : { at: l.at, t, stance: l.kind, body: { dir: Math.atan2(m.vx, m.vy), speed: Math.hypot(m.vx, m.vy) }, lands: l.at + l.len };
}
export function watch(mode: AirMode, kind: Throw, seed: number, shot: (s: AirPractice) => CamWant, move?: "jump" | "dive") {
  const key = `${mode}:${kind}:${seed}:${move}`;
  if (!hands.has(key)) { const s0 = one(mode, kind, seed, 0.35, 0.35, 0.5, undefined, move); if (s0.end) hands.set(key, s0.free.t); }
  const c = { fx: 0, fy: 0, back: 0, height: 0, ahead: 0, look: 0, orbit: 0, set: false };
  const seen: { left: number; ball: boolean; man: number; out: boolean; air: boolean; round: number; turn: number; over: boolean; wide: number }[] = [];
  let was = 0;
  const each = (s: AirPractice) => {
    contactFor(s, key);
    // (stage3d.ts `aim`, then where its `frame` puts the camera: three's own axes, x across, y up, z toward the near end.)
    const w = shot(s), k = c.set ? 1 / 60 : 9, side = w.flip ? -1 : 1;
    c.set = true;
    [c.fx, c.fy, c.back, c.height, c.ahead, c.look, c.orbit] = [ease(c.fx, w.fx, k * w.speed), ease(c.fy, w.fy, k * w.speed), ease(c.back, w.back, k * 2.6), ease(c.height, w.height, k * 2.6), ease(c.ahead, w.ahead, k * 2.6), ease(c.look, w.lookUp ?? 0, k * 3), ease(c.orbit, w.orbit ?? 0, k * ((w as { round?: number }).round ?? 2.2))];
    const b = s.free.ball;
    if (!b) return;
    const eye: V = [c.fx + Math.sin(c.orbit) * c.back, c.height, -(c.fy - side * Math.cos(c.orbit) * c.back)], to: V = [c.fx, c.look, -(c.fy + side * c.ahead)];
    const f = unit(sub(to, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), t = Math.tan((vf * rad) / 2);
    const put = (x: number, y: number, z: number) => { const d = sub([x, z, -y], eye), deep = dot(d, f); return { deep, x: W / 2 + (dot(d, r) / deep / (t * aspect)) * (W / 2), y: H / 2 - (dot(d, u) / deep / t) * (H / 2), size: H / 2 / t / deep }; };
    const p = put(b.x, b.y, b.z), m = put(s.me.x, s.me.y, s.me.up + s.me.tall / 2);
    const inPic = (q: { deep: number; x: number; y: number }) => q.deep > 0.5 && q.x > 8 && q.x < W - 8 && q.y > 12 && q.y < H - 8 && !(q.x > W - 250 && q.y > H - 150) && !(q.x < 150 && q.y > H - 150);
    // From how far round he is seen: the angle between where the camera looks (on the ground) and where he is going.
    const v = Math.hypot(s.me.vx, s.me.vy), view = Math.atan2(f[0], -f[2]), go = v > 0.5 ? Math.atan2(s.me.vx, s.me.vy * side) : 0;
    const round = Math.abs(((view - go + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / rad;
    seen.push({ left: b.aim.t - s.free.t, ball: inPic(p), man: m.size * s.me.tall, out: m.x < 40 || m.x > W - 40 || m.y < 40 || m.y > H - 30 || (m.x < 150 && m.y > H - 150) || (m.x > W - 250 && m.y > H - 150), air: !!s.me.leap || s.me.down > 0, round, turn: Math.abs(c.orbit - was) * 60 / rad, over: !!s.end, wide: Math.abs(c.orbit) / rad });
    was = c.orbit;
  };
  // (And the 0.8 s after it is over, in which he lands and lies: the practice draws those too.)
  const s = one(mode, kind, seed, 0.35, 0.35, 0.5, each, move);
  for (let i = 0; i < 48; i++) (s.step(), each(s));
  const fly = seen.filter((x) => !x.over), after = seen.filter((x) => x.over);
  let first = 0;
  for (const x of [...fly].reverse()) { if (!x.ball) break; first = x.left; }
  // (Off his feet, up to 0.3 s after the ball was due: one that has been dropped and rolls under a button after that is not the camera's.)
  const air = seen.filter((x) => x.air && x.left > -0.3), hit = after[0] ?? fly.at(-1)!, base0 = fly.find((x) => x.air) ?? hit;
  return { first, lost: air.filter((x) => !x.ball).length / 60, out: air.filter((x) => x.out).length / 60, big: air.length ? Math.max(...air.map((x) => x.man)) : 0, round: hit.wide, hitMan: hit.man, grew: hit.man / base0.man, most: Math.max(0, ...seen.map((x) => x.wide)), turn: Math.max(0, ...seen.map((x) => x.turn)), span: hit.left };
}
/** Slice A's four balls (CATCH.md), then every other one with the press it gets. */
export const BALLS: [string, AirMode, Throw, ("jump" | "dive")?][] = [
  ["A deep, on the run", "alone", "shoulder"], ["A high, in a jump", "alone", "fade", "jump"], ["A dive to the side", "alone", "wide", "dive"], ["A over a corner", "covered", "deep", "jump"],
  ["deep", "alone", "deep"], ["short", "alone", "short"], ["low dive", "alone", "low", "dive"], ["chest", "alone", "chest"], ["over, dive", "alone", "over", "dive"],
  ["covered fade", "covered", "fade", "jump"], ["covered wide", "covered", "wide", "dive"], ["corner deep", "corner", "deep", "jump"], ["corner wide", "corner", "wide", "dive"],
];
if (import.meta.main) {
  console.log("ball".padEnd(20), "seen before it is due, today | with | ball out of the picture while he is off his feet | he is under a thumb or out | how tall he is as it ends | round him by then, at the most | fastest swing");
  for (const [name, mode, kind, move] of BALLS) {
    const a = [1, 2, 3, 4].map((n) => watch(mode, kind, n, airShot, move)), b = [1, 2, 3, 4].map((n) => watch(mode, kind, n, (s) => leapShot(s, airShot(s)), move));
    const f = (x: number[], d = 2) => x.map((v) => v.toFixed(d)).join(" "), most = (x: number[]) => Math.max(...x).toFixed(0);
    console.log(name.padEnd(20), f(a.map((x) => x.first)), "|", f(b.map((x) => x.first)), "| lost", f(a.map((x) => x.lost)), "→", f(b.map((x) => x.lost)), "s | out", most(a.map((x) => x.out * 60)), "→", most(b.map((x) => x.out * 60)), "frames |", most(a.map((x) => x.hitMan)), "→", most(b.map((x) => x.hitMan)), "px |", most(b.map((x) => x.round)), "°,", most(b.map((x) => x.most)), "° |", most(b.map((x) => x.turn)), "°/s");
  }
}
