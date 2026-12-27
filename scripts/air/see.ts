/** Free football: how long before it is due the ball is in the picture, (not under a button or at the very edge) and how big he is in it, with the real camera (air-shot.ts, stage3d.ts aim and frame).   bun scripts/air/see.ts [width height] */
import { airShot, CALM } from "../../src/components/rebuild/gameday/air-shot";
import { makeRng } from "../../src/lib/games/rng";
import { THROWS, type AirMode, type AirPractice, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { one } from "./feel";
const [W, H] = [Number(process.argv[2]) || 844, Number(process.argv[3]) || 390], rad = Math.PI / 180, aspect = W / H, hf = aspect < 1 ? 54 : 82;
const vf = Math.max(30, Math.min(96, (2 * Math.atan(Math.tan((hf * rad) / 2) / aspect)) / rad)), ease = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-k));
void makeRng;
export function watch(mode: AirMode, kind: Throw, seed: number) {
  const c = { fx: 0, fy: 0, back: 0, height: 0, ahead: 0, look: 0, set: false }, seen: { left: number; x: number; y: number; ball: boolean; man: number; mx: number; my: number; strip: boolean }[] = [];
  one(mode, kind, seed, 0.35, 0.35, 0.5, (s: AirPractice) => {
    // (He covers: the camera looks back, which is what `side` -1 is here.)
    const w = airShot(s), k = c.set ? 1 / 60 : 9, side = w.flip || Math.cos(w.orbit ?? 0) < 0 ? -1 : 1;
    c.set = true;
    [c.fx, c.fy, c.back, c.height, c.ahead, c.look] = [ease(c.fx, w.fx, k * w.speed), ease(c.fy, w.fy, k * w.speed), ease(c.back, w.back, k * 2.6), ease(c.height, w.height, k * 2.6), ease(c.ahead, w.ahead, k * 2.6), ease(c.look, w.lookUp ?? 0, k * 3)];
    const b = s.free.ball;
    if (!b || s.end) return;
    const eye = [c.fx, c.fy - side * c.back, c.height], to = [c.fx, c.fy + side * c.ahead, c.look], f = [0, (to[1]! - eye[1]!), to[2]! - eye[2]!], n = Math.hypot(f[1]!, f[2]!), [fy, fz] = [f[1]! / n, f[2]! / n];
    const put = (x: number, y: number, z: number) => { const [dx, dy, dz] = [x - eye[0]!, y - eye[1]!, z - eye[2]!], deep = dy * fy + dz * fz, up = -dy * fz * side * side + dz * fy, t = Math.tan((vf * rad) / 2); return { deep, x: W / 2 + (dx * side / deep / (t * aspect)) * (W / 2), y: H / 2 - ((fy < 0 ? -1 : 1) * up / deep / t) * (H / 2), size: H / 2 / t / deep }; };
    const p = put(b.x, b.y, b.z), m = put(s.me.x, s.me.y, s.me.up + s.me.tall / 2);
    seen.push({ left: b.aim.t - s.free.t, x: p.x, y: p.y, ball: p.deep > 0.5 && p.x > 8 && p.x < W - 8 && p.y > 12 && p.y < H - 8 && !(p.x > W - 250 && p.y > H - 150) && !(p.x < 150 && p.y > H - 150), man: m.size * s.me.tall, mx: m.x, my: m.y, strip: p.deep > 0.5 && p.y >= 0 && p.y < 44 });
  });
  let first = 0;
  for (const x of [...seen].reverse()) { if (!x.ball) break; first = x.left; }
  const at = seen.find((x) => x.left <= 0.36);
  const small = Math.min(...seen.map((x) => x.man)), big = Math.max(...seen.map((x) => x.man));
  const out = seen.filter((x) => x.mx < 40 || x.mx > W - 40 || x.my < 40 || x.my > H - 30 || (x.mx < 150 && x.my > H - 150) || (x.mx > W - 250 && x.my > H - 150)).length / seen.length;
  const jolt = Math.max(...seen.slice(6).map((x, i) => Math.abs(x.man - seen[i]!.man) * 10));
  return { strip: seen.filter((x) => x.strip).length / 60, out, jolt, mine: [Math.min(...seen.map((x) => x.mx)), Math.max(...seen.map((x) => x.mx)), Math.min(...seen.map((x) => x.my)), Math.max(...seen.map((x) => x.my))].map(Math.round), first, man: at?.man ?? 0, y: at?.y ?? -1, small, big };
}
if (process.argv.includes("calm")) CALM.on = true;
if (import.meta.main) for (const mode of ["alone", "covered", "corner"] as const) for (const kind of Object.keys(THROWS) as Throw[]) {
  if (mode !== "alone" && (kind === "low" || kind === "chest")) continue;
  const r = [1, 2, 3, 4].map((n) => watch(mode, kind, n));
  console.log(mode.padEnd(8), kind.padEnd(9), `in the picture for the last ${r.map((x) => x.first.toFixed(2)).join(" ")} s of ${THROWS[kind].air}; at the press the ball is ${r.map((x) => x.y.toFixed(0)).join(" ")} px from the top, he is ${r[0]!.man.toFixed(0)} px tall, over the flight ${r[0]!.small.toFixed(0)} to ${r[0]!.big.toFixed(0)} | ball only in the top strip ${r[0]!.strip.toFixed(2)} s | his man x ${r[0]!.mine[0]}-${r[0]!.mine[1]} y ${r[0]!.mine[2]}-${r[0]!.mine[3]}, out or under a thumb ${r.map((x) => Math.round(100 * x.out)).join(" ")}% | grows at most ${Math.max(...r.map((x) => x.jolt)).toFixed(0)} px/s`);
}
