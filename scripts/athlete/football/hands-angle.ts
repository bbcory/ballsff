// How far a waist-up catch's hands move when he runs at an angle to the way he faces: bun scripts/athlete/football/hands-angle.ts. His hips and trunk go with his run,
// and the hands ride on them. Prints how far (ahead, right, up in heights) from the straight-ahead place for each angle, and the one formula that suits all.
import { readFileSync } from "node:fs";
import * as THREE from "three";
const ROOT = new URL("../../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const store = new Map<string, string>();
Object.assign(globalThis, { window: { location: { search: "?arcade=1" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }, fetch: async (u: string) => new Response(readFileSync(`${ROOT}public${u}`)) });
const { Athlete, Drive, lengthOf, loadAthletes } = await import("../../../src/components/rebuild/athlete/athlete");
const { packClip, want } = await import("../../../src/components/rebuild/athlete/packs");
const { padBuild } = await import("../../../src/components/rebuild/gameday/body3d");
const { CATCH_AT, isFootballMove, ONE_HAND, TUCK, WAIST_UP } = await import("../../../src/components/rebuild/gameday/football-moves");
await import("../../../src/components/rebuild/gameday/football-moves2");
await loadAthletes("nfl");
for (const p of ["nfl-catches", "nfl-coverage", "nfl-stars"] as const) await want(p);
const H = 6.5;
const R = (0.158 * 1.5 * 0.98 * 0.62 * H) / (6.5 * 1);
const dt = 1 / 60;
const [a, b, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Where his palms are at each frame up to `to`: right, left, and the ball's middle in one hand (ahead, right, up in heights). */
function play(id: string, top: boolean, to: number, come: number, speed = 2.4, way = 0): Record<"right" | "left" | "one", THREE.Vector3>[] {
  const out: Record<"right" | "left" | "one", THREE.Vector3>[] = [];
  const N = top ? 6 : 1;
  const T = lengthOf(id as never);
  for (let k = 0; k < N; k++) {
    const build = padBuild(0.35);
    const ath = new Athlete(H, build, null, false);
    ath.pad(build);
    const drive = new Drive();
    drive.look = 0;
    const [vf, vr] = [speed * Math.cos(way), speed * Math.sin(way)];
    // (He comes into it at a different point of his stride each time.)
    const before = 40 + k * 4;
    for (let f = 0; f <= before + to * 2; f++) {
      if (f === before) ath.play(id as never, T, { hold: true, in: come, top });
      if (f >= before) ath.seek((f - before) / 60 / T);
      ath.root.position.z += vf * dt * H;
      ath.root.position.x -= vr * dt * H;
      ath.root.updateMatrixWorld(true);
      ath.move({ dt, vf, vl: -vr, af: 0, al: 0, low: false, ball: false, snap: f === 0, clock: f * dt, seed: 0.3, arcade: "light" });
      ath.turning = !!ath.playing;
      ath.finish(drive, dt, f === 0);
      ath.quick = ath.playing ? 24 : 15;
      ath.steady(dt, !ath.playing ? 7.5 : /^sw/.test(id) ? 17 : 12, [f < 2, f < 2]);
      if (f < before || (f - before) % 2) continue;
      ath.root.updateMatrixWorld(true);
      const at = (out[(f - before) / 2] ??= { right: new THREE.Vector3(), left: new THREE.Vector3(), one: new THREE.Vector3() });
      // (Three's x is his left.)
      const put = (v: THREE.Vector3, into: THREE.Vector3) => into.addScaledVector(b.set(v.z - ath.root.position.z, ath.root.position.x - v.x, v.y - ath.root.position.y), 1 / (H * N));
      put(ath.palm(1, a, n), at.right);
      put(a.addScaledVector(n, R), at.one);
      put(ath.palm(0, a), at.left);
    }
  }
  return out;
}
const num = (v: THREE.Vector3) => v.toArray().map((x) => +x.toFixed(2) + 0);
const ids = Object.keys(TUCK).filter((id) => WAIST_UP.has(id) && (isFootballMove(id) || packClip(id, "nfl")));
const WAYS = [-3.14, -2.4, -1.8, -1.4, -1, -0.6, -0.3, 0.3, 0.6, 1, 1.4, 1.8, 2.4, 3.14];
const at = (id: string, speed: number, way: number) => { const p = play(id, true, CATCH_AT, 0.12, speed, way)[CATCH_AT]!; return ONE_HAND.has(id) ? p.one : p.right.add(p.left).multiplyScalar(0.5); };
const got: { id: string; speed: number; way: number; d: THREE.Vector3 }[] = [];
for (const speed of [1.4, 2.4]) for (const id of ids) {
  const base = at(id, speed, 0);
  for (const way of WAYS) got.push({ id, speed, way, d: at(id, speed, way).sub(base) });
}
const f2 = (x: number) => (x < 0 ? "" : " ") + x.toFixed(2);
console.log(ids.length, "catches:", ids.join(" "));
for (const speed of [1.4, 2.4]) {
  console.log(`speed ${speed}: angle | ahead right up (mean) | spread of right, least to most`);
  for (const way of WAYS) {
    const l = got.filter((g) => g.speed === speed && g.way === way);
    const m = l.reduce((s, g) => s.add(g.d), new THREE.Vector3()).divideScalar(l.length);
    console.log(` ${f2(way)} | ${f2(m.x)} ${f2(m.y)} ${f2(m.z)} | ${f2(Math.min(...l.map((g) => g.d.y)))} ${f2(Math.max(...l.map((g) => g.d.y)))}`);
  }
}
(globalThis as any).got = got; // eslint-disable-line @typescript-eslint/no-explicit-any
if (process.argv[2]) (await import("node:fs")).writeFileSync(process.argv[2], JSON.stringify(got.map((g) => ({ ...g, d: g.d.toArray() }))));
