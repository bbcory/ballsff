/** LOOK: held from `after` seconds into the flight, when are he and the ball both in the picture, clear of the buttons, and for how long; how fast does it turn.   bun scripts/air/look.ts [width height] */
import { Looking } from "../../src/components/rebuild/gameday/air-shot";
import { THROWS, type AirMode, type AirPractice, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { one } from "./feel";
const [W, H] = [Number(process.argv[2]) || 844, Number(process.argv[3]) || 390], rad = Math.PI / 180, aspect = W / H, hf = aspect < 1 ? 54 : 82;
const tv = Math.tan((Math.max(30, Math.min(96, (2 * Math.atan(Math.tan((hf * rad) / 2) / aspect)) / rad)) * rad) / 2), ease = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-k));
type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V): V => { const n = Math.hypot(...a); return [a[0] / n, a[1] / n, a[2] / n]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
for (const mode of ["alone", "covered"] as AirMode[]) for (const kind of Object.keys(THROWS) as Throw[]) {
  if (mode === "covered" && (kind === "low" || kind === "chest")) continue;
  const rows = [1, 2, 3, 4].map((seed) => {
    const eye = new Looking(), c = { fx: 0, fy: 0, back: 0, height: 0, ahead: 0, look: 0, orbit: 0, set: false };
    const seen: { left: number; ball: boolean; man: boolean; bs: number; ms: number; bx: number; by: number; mx: number; turn: number }[] = [];
    let was: V | null = null;
    one(mode, kind, seed, 0.35, 0.35, 0.5, (s: AirPractice) => {
      const b = s.free.ball;
      eye.held = !!b && b.aim.t - s.free.t < THROWS[kind].air - 0.2;
      const w = eye.shot(s, 1 / 60), k = c.set ? 1 / 60 : 9, r = w.rate;
      c.set = true;
      c.fx = ease(c.fx, w.fx, k * (r ?? w.speed)); c.fy = ease(c.fy, w.fy, k * (r ?? w.speed)); c.back = ease(c.back, w.back, k * (r ?? 2.6)); c.height = ease(c.height, w.height, k * (r ?? 2.6)); c.ahead = ease(c.ahead, w.ahead, k * (r ?? 2.6)); c.look = ease(c.look, w.lookUp ?? 0, k * (r ?? 3)); c.orbit = ease(c.orbit, w.orbit ?? 0, k * (r ?? 2.2));
      if (!b || s.end) return;
      const at: V = [c.fx + Math.sin(c.orbit) * c.back, c.fy - Math.cos(c.orbit) * c.back, c.height], f = unit(sub(w.round ? [c.fx - Math.sin(c.orbit) * c.ahead, c.fy + Math.cos(c.orbit) * c.ahead, c.look] : [c.fx, c.fy + c.ahead, c.look], at)), right = unit(cross(f, [0, 0, 1])), up = cross(right, f);
      const put = (p: V) => { const d = sub(p, at), z = dot(d, f); return { z, x: W / 2 + (dot(d, right) / z / (tv * aspect)) * (W / 2), y: H / 2 - (dot(d, up) / z / tv) * (H / 2), px: H / 2 / tv / z }; };
      const clear = (p: { z: number; x: number; y: number }) => p.z > 0.5 && p.x > 12 && p.x < W - 12 && p.y > 8 && p.y < H - 6 && !(p.x > W - 232 && p.y > H - 146) && !(p.x > W - 126 && p.y > H - 232) && !(p.x < 146 && p.y > H - 146);
      const q = put([b.x, b.y, b.z]), head = put([s.me.x, s.me.y, s.me.up + s.me.tall]), feet = put([s.me.x, s.me.y, s.me.up + 0.2]);
      seen.push({ left: b.aim.t - s.free.t, ball: clear(q), man: clear(head) && feet.z > 0 && feet.y < H + 10, bs: q.px * 0.42, ms: feet.y - head.y, bx: q.x, by: q.y, mx: head.x, turn: was ? Math.acos(Math.min(1, dot(was, f))) * 60 / rad : 0 });
      was = f;
    });
    const press = THROWS[kind].air - 0.2, on = seen.filter((x) => x.left < press), first = on.find((x) => x.ball && x.man), rest = on.filter((x) => first && x.left <= first.left && x.left > 0.03);
    return { wait: first ? press - first.left : 9, both: rest.filter((x) => x.ball && x.man).length / Math.max(1, rest.length), man: on.map((x) => x.ms), ball: on.map((x) => x.bs), turn: Math.max(...on.map((x) => x.turn)), off: rest.filter((x) => !(x.ball && x.man)).map((x) => `${x.left.toFixed(1)}:${x.ball ? "" : "b"}${x.man ? "" : "m"}${x.bx | 0},${x.by | 0}`).filter((_, i) => i % 12 === 0) };
  });
  const r = rows[0]!;
  console.log(mode.padEnd(8), kind.padEnd(9), `both in the picture ${rows.map((x) => x.wait.toFixed(2)).join(" ")} s after the press, from then on ${rows.map((x) => Math.round(100 * x.both)).join(" ")}% of the time | he is ${Math.min(...r.man.slice(20)).toFixed(0)}-${Math.max(...r.man.slice(20)).toFixed(0)} px, ball ${Math.min(...r.ball.slice(20)).toFixed(0)}-${Math.max(...r.ball.slice(20)).toFixed(0)} px | turns at most ${Math.max(...rows.map((x) => x.turn)).toFixed(0)} deg/s`, rows[0]!.off.join(" "));
}
