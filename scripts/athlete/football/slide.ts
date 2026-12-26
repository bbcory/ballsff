// Do his feet stay where he puts them? bun scripts/athlete/football/slide.ts : a man going every way at every speed, as the game moves him (his own
// running, no move on top), and how fast his planted feet slide: heights a second, 0 = not at all. `low` = a defender, down and watching.
import { readFileSync } from "node:fs";
import * as THREE from "three";
const ROOT = new URL("../../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const store = new Map<string, string>();
Object.assign(globalThis, { window: { location: { search: "?arcade=1" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }, fetch: async (u: string) => new Response(readFileSync(`${ROOT}public${u}`)) });
const { Athlete, Drive, loadAthletes } = await import("../../../src/components/rebuild/athlete/athlete");
const { padBuild } = await import("../../../src/components/rebuild/gameday/body3d");
await loadAthletes("nfl");
const H = 6.5;
const dt = 1 / 60;
const v = new THREE.Vector3();
/** He runs one way while he is turned about by `by` radians at `rate` a second (0.3 s in). Slide over that and the third of a second after, and how
 *  much of that time a foot is on the ground at all. */
export function turning(speed: number, way: number, by: number, rate: number, o: { low: boolean; heavy?: boolean }): [number, number] {
  const build = padBuild(o.heavy ? 1.15 : 0.35);
  const ath = new Athlete(H, build, null, false);
  ath.pad(build);
  const drive = new Drive();
  drive.look = 0;
  let [sum, n, on, all, face] = [0, 0, 0, 0, 0];
  const was: number[][] = [[], []];
  const end = 60 + Math.ceil((Math.abs(by) / rate) * 60) + 20;
  for (let f = 0; f < end; f++) {
    if (f >= 60) face = Math.sign(by) * Math.min(Math.abs(by), ((f - 60) / 60) * rate);
    const rel = way - face;
    ath.root.rotation.y = face;
    ath.root.position.z += speed * Math.cos(way) * dt * H;
    ath.root.position.x += speed * Math.sin(way) * dt * H;
    ath.root.updateMatrixWorld(true);
    ath.move({ dt, vf: speed * Math.cos(rel), vl: speed * Math.sin(rel), af: 0, al: 0, low: o.low, ball: false, snap: f === 0, clock: f * dt, seed: 0.3, turn: 0, arcade: o.heavy ? "heavy" : "light" });
    ath.finish(drive, dt, f === 0);
    ath.quick = 15;
    ath.steady(dt, 7.5, [f < 2, f < 2]);
    ath.root.updateMatrixWorld(true);
    let any = 0;
    [20, 24].forEach((b, i) => {
      ath.bones[b]!.getWorldPosition(v).divideScalar(H);
      const p = was[i]!;
      if (f > 60 && v.y < 0.025 && p[1]! < 0.025) [sum, n, any] = [sum + Math.hypot(v.x - p[0]!, v.z - p[2]!) * 60, n + 1, 1];
      was[i] = [v.x, v.y, v.z];
    });
    if (f > 60) [on, all] = [on + any, all + 1];
  }
  return [sum / Math.max(1, n), on / all];
}
export function slide(speed: number, way: number, o: { low: boolean; start?: boolean; heavy?: boolean }): number {
  const build = padBuild(o.heavy ? 1.15 : 0.35);
  const ath = new Athlete(H, build, null, false);
  ath.pad(build);
  const drive = new Drive();
  drive.look = 0;
  let [sum, n] = [0, 0];
  const was: number[][] = [[], []];
  for (let f = 0; f < (o.start ? 96 : 180); f++) {
    // (`start`: from standing, at six heights a second a second.)
    const u = o.start ? (f < 60 ? 0 : Math.min(speed, (f - 60) / 10)) : speed;
    const [vf, vl] = [u * Math.cos(way), u * Math.sin(way)];
    ath.root.position.z += vf * dt * H;
    ath.root.position.x += vl * dt * H;
    ath.root.updateMatrixWorld(true);
    ath.move({ dt, vf, vl, af: 0, al: 0, low: o.low, ball: false, snap: f === 0, clock: f * dt, seed: 0.3, arcade: o.heavy ? "heavy" : "light" });
    ath.finish(drive, dt, f === 0);
    ath.quick = 15;
    ath.steady(dt, 7.5, [f < 2, f < 2]);
    ath.root.updateMatrixWorld(true);
    [20, 24].forEach((b, i) => {
      ath.bones[b]!.getWorldPosition(v).divideScalar(H);
      const p = was[i]!;
      if (f > 61 && p.length && v.y < 0.025 && p[1]! < 0.025) [sum, n] = [sum + Math.hypot(v.x - p[0]!, v.z - p[2]!) * 60, n + 1];
      was[i] = [v.x, v.y, v.z];
    });
  }
  return sum / Math.max(1, n);
}
if (import.meta.main) {
  const speeds = [0.4, 0.8, 1.1, 1.4, 1.7, 2, 2.4, 2.8];
  for (const low of [true, false]) {
    console.log(low ? "down low, watching" : "upright", "  speed", speeds.join("   "));
    for (const [name, way] of [["ahead", 0], ["half across", 0.8], ["across", 1.57], ["back and across", 2.36], ["straight back", 3.14]] as const)
      console.log(" ", name.padEnd(16), speeds.map((s) => slide(s, way, { low }).toFixed(2)).join("  "), " from standing", [1.4, 2.4].map((s) => slide(s, way, { low, start: true }).toFixed(2)).join("  "));
  }
  // Turned about while he moves: out of a backpedal, off a sideways step, a full about-face.
  for (const heavy of [false, true]) for (const low of [true, false]) {
    console.log(heavy ? "heavy" : "slim", low ? "low" : "upright", "turned about: slide (share of the time a foot is down)");
    for (const [name, way, by] of [["back, to a run", Math.PI, Math.PI], ["across, to a run", 1.57, 1.57], ["ahead, to face back", 0, 2.6]] as const)
      console.log(" ", name.padEnd(20), [0.8, 1.4, 2, 2.6].map((sp) => [4, 5.5, 9].map((r) => { const [a, b] = turning(sp, way, by, r, { low, heavy }); return `${a.toFixed(2)} (${Math.round(b * 100)})`; }).join(" / ")).join("   "));
  }
}
