// What one can't see in a still: starts, stops, a tight turn, and Biscuit's legs, picture by picture; and what the shader walkers cost.
import * as THREE from "three";
import { CityFigures, strideOf } from "./figures";
import { loadFull, walker } from "./full";
import { FIGURES, FULL, NEAR } from "./people";
import { BI } from "@/components/rebuild/athlete/athlete";

(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;
await loadFull();
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
const [N, CW, H] = [10, 170, 330];
r.setSize(N * CW, H * 5);
r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping;
const s = new THREE.Scene();
s.background = new THREE.Color("#bfe0de");
s.add(new THREE.HemisphereLight("#eaf6ff", "#c98f6e", 1.3), new THREE.GridHelper(200, 200, 0x8a6a50, 0xc9a98a));
const key = new THREE.DirectionalLight("#fff0d6", 2.6);
key.position.set(9, 8, 5);
s.add(key);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
const cell = (row: number, k: number, at: THREE.Vector3, from: THREE.Vector3, tall: number) => {
  Object.assign(cam, { top: tall / 2, bottom: -tall / 2, left: (-tall / 2) * (CW / H), right: (tall / 2) * (CW / H) });
  cam.updateProjectionMatrix();
  cam.position.copy(at).add(from);
  cam.lookAt(at);
  r.setViewport(k * CW, H * (4 - row), CW, H);
  r.setScissor(k * CW, H * (4 - row), CW, H);
  r.render(s, cam);
};
const said: string[] = [];
let picture = "";
const dt = 1 / 60;
/** `speed(t)`, `bend(t)`; a picture every `gap` steps from `t0`. */
const run = (row: number, w: ReturnType<typeof walker>, speed: (t: number) => number, bend: number, t0: number, gap: number, look: (o: THREE.Object3D, k: number) => [THREE.Vector3, THREE.Vector3, number]) => {
  s.add(w.ath.root);
  let [x, z, turn, k, jerk] = [0, 0, 0, 0, 0];
  const [now, a, b] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const flat: number[] = [];
  const foot = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; k < N; i++) {
    const v = speed(i * dt);
    turn += bend * dt * (v > 0 ? 1 : 0);
    x += Math.sin(turn) * v * dt;
    z += Math.cos(turn) * v * dt;
    w.ath.root.position.set(x, 0, z);
    w.ath.root.rotation.y = turn;
    w.step(dt, v);
    w.ath.root.updateMatrixWorld(true);
    // How suddenly a hand changes its way (feet a second, from one picture to the next): a jump would show here.
    w.ath.root.worldToLocal(w.ath.bones[BI.handn]!.getWorldPosition(now));
    if (i > 30) jerk = Math.max(jerk, now.clone().sub(a).sub(a.clone().sub(b)).length() / dt);
    b.copy(a);
    a.copy(now);
    [BI.footp, BI.footn].forEach((f, q) => {
      w.ath.bones[f]!.getWorldPosition(now);
      if (i > 60 && w.ath.feet & (q ? 2 : 1) && now.y < 0.05 * w.ath.H) flat.push(Math.hypot(now.x - foot[q]!.x, now.z - foot[q]!.z) / dt);
      foot[q]!.copy(now);
    });
    if (i * dt >= t0 && (i - Math.ceil(t0 / dt)) % gap === 0) cell(row, k, ...look(w.ath.root, k++));
  }
  flat.sort((p, q) => p - q);
  said.push(`row ${row}: hand jumps at most ${jerk.toFixed(2)} ft/s, flat foot 90th of 100 ${flat[Math.floor(flat.length * 0.9)]?.toFixed(2)} ft/s, most ${flat[flat.length - 1]?.toFixed(2)}`);
  s.remove(w.ath.root);
  w.gone();
};
const side = (o: THREE.Object3D): [THREE.Vector3, THREE.Vector3, number] => [o.position.clone().setY(3.1), new THREE.Vector3(60, 0, 0).applyQuaternion(o.quaternion), 7];
const ease = (t: number) => Math.min(1, Math.max(0, t));
run(0, walker(FULL[3]!, false), (t) => 4.2 * ease((t - 1.5) / 0.3), 0, 1.4, 8, side);
run(1, walker(FULL[3]!, false), (t) => 4.2 * ease((3 - t) / 0.3), 0, 2.7, 6, side);
run(2, walker(FULL[3]!, false), () => 4.2, 0.84, 3, 9, (o) => [o.position.clone().setY(3.1), new THREE.Vector3(10, 9, 50), 7.4]);
run(3, walker(NEAR[3]!, false), () => 3.6, 0, 3, 5, (o) => [o.localToWorld(new THREE.Vector3(1.7, 1.15, 2.6)), new THREE.Vector3(60, 6, 0).applyQuaternion(o.quaternion), 3.6]);
// A standing one starts, walks, stops and turns round.
{
  const c3 = (p: number, q: number, t: number) => new THREE.Color(p, q, t);
  const light = { key: new THREE.Vector4(0.7, 0.7, 0.3, 0), keyC: c3(1.7, 1.4, 1.1), reach: 1, shade: c3(0.44, 0.48, 0.62), rim: c3(0.5, 0.35, 0.2), haze: c3(1, 1, 1), thick: 0, fade: [1, 2] as [number, number], mid: [0, 0, 900] as [number, number, number] };
  const look = FIGURES.find((f) => f.id === "runner")!;
  const f = new CityFigures([{ look, x: 0, y: 0, z: 0, turn: 0, pose: "walk" }], light, (o) => o, false, true);
  s.add(f.group);
  let z = 0;
  for (let i = 0, k = 0; k < N; i++) {
    const t = i * dt;
    const how = Math.min(ease(t / 0.3), ease((1.1 - t) / 0.3));
    z += 0.95 * strideOf(look) * how * dt;
    f.walker(0, 0, z, 0, z / strideOf(look), how);
    if (i % 8 === 0) cell(4, k++, new THREE.Vector3(0, 3.1, z), new THREE.Vector3(60, 0, 0), 7);
  }
  s.remove(f.group);
  picture = r.domElement.toDataURL("image/jpeg", 0.9);
  // The price: sixteen of them, 300 pictures of 844 by 390, waited for.
  const many = new CityFigures(FIGURES.map((l, i) => ({ look: l, x: (i % 8) * 3 - 11, y: 0, z: i < 8 ? 0 : 6, turn: 0, pose: "walk" as const })), light, (o) => o, false, true);
  const mesh = many.group.children[0] as THREE.Mesh;
  const px = new Uint8Array(4);
  const into = new THREE.WebGLRenderTarget(844, 390);
  r.setRenderTarget(into);
  Object.assign(cam, { top: 8, bottom: -2, left: -16, right: 16 });
  cam.updateProjectionMatrix();
  cam.position.set(0, 3, 60);
  cam.lookAt(0, 3, 0);
  const only = new THREE.Scene();
  only.add(many.group);
  const wait = () => r.readRenderTargetPixels(into, 400, 200, 1, 1, px);
  const time = () => { wait(); const t = performance.now(); for (let i = 0; i < 300; i++) { for (let q = 0; q < 16; q++) many.walker(q, (q % 8) * 3 - 11, 0, 0, i / 60 + q); r.render(only, cam); wait(); } return ((performance.now() - t) / 300).toFixed(3); };
  time();
  const [shared, a1] = [mesh.geometry, time()];
  mesh.geometry = shared.toNonIndexed();
  time();
  const [b1] = [time()];
  mesh.geometry = shared;
  const a2 = time();
  said.push(`sixteen walkers: ${shared.getAttribute("position").count} corners shared, ${mesh.geometry.index!.count} loose; ${a1} and ${a2} ms shared, ${b1} ms loose`);
}
console.error(said.join(" | "));
(window as unknown as { SHEETS: string }).SHEETS = picture;
