// Dad and Mrs. Pell on their way, eight moments of it from the side; how far a standing foot slides, and what one picture of them costs.
import * as THREE from "three";
import { BI } from "@/components/rebuild/athlete/athlete";
import { alive, loadFull, walker } from "./full";
import { FULL, NEAR } from "./people";

(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;
await loadFull();
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
const [W, H] = [1600, 440];
r.setSize(W, H * 3);
r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping;
const s = new THREE.Scene();
s.background = new THREE.Color("#bfe0de");
s.add(new THREE.HemisphereLight("#eaf6ff", "#c98f6e", 1.3), new THREE.GridHelper(200, 200, 0x8a6a50, 0xc9a98a));
const key = new THREE.DirectionalLight("#fff0d6", 2.6);
key.position.set(9, 8, 5);
s.add(key);
const cam = new THREE.OrthographicCamera(-3.4, 3.4, 6.2, -1.35, 0.1, 100);
const said: string[] = [];
const go = (row: number, w: ReturnType<typeof walker>, speed: number, bend: number) => {
  s.add(w.ath.root);
  let [x, z, turn] = [0, 0, 0];
  const flat: number[] = [];
  const dt = 1 / 60;
  const was = [new THREE.Vector3(), new THREE.Vector3()];
  const now = new THREE.Vector3();
  let ms = 0;
  for (let i = 0; i < 480; i++) {
    turn += bend * dt;
    x += Math.sin(turn) * speed * dt;
    z += Math.cos(turn) * speed * dt;
    w.ath.root.position.set(x, 0, z);
    w.ath.root.rotation.y = turn;
    const t = performance.now();
    w.step(dt, speed);
    ms += performance.now() - t;
    [BI.footp, BI.footn].forEach((b, k) => {
      w.ath.bones[b]!.getWorldPosition(now);
      if (i > 120 && w.ath.feet & (k ? 2 : 1) && now.y < 0.05 * w.ath.H) flat.push(Math.hypot(now.x - was[k]!.x, now.z - was[k]!.z) / dt);
      was[k]!.copy(now);
    });
    if (i >= 240 && (i - 240) % 11 === 0 && (i - 240) / 11 < 6) {
      const k = (i - 240) / 11;
      const cw = W / 6;
      const half = ((cam.top - cam.bottom) * cw) / H / 2;
      Object.assign(cam, { left: -half, right: half });
      cam.updateProjectionMatrix();
      const f = w.ath.root.localToWorld(new THREE.Vector3(30, 1, row ? 1.0 : 0));
      cam.position.copy(f);
      cam.lookAt(w.ath.root.localToWorld(new THREE.Vector3(0, 1, row ? 1.0 : 0)));
      r.setViewport(k * cw, H * (2 - row), cw, H);
      r.setScissor(k * cw, H * (2 - row), cw, H);
      r.render(s, cam);
    }
  }
  flat.sort((a, b) => a - b);
  said.push(`row ${row}: a flat foot moves ${flat[flat.length >> 1]?.toFixed(2)} ft/s in the middle, ${flat[Math.floor(flat.length * 0.9)]?.toFixed(2)} at the 90th of 100 (${flat.length} looks), one step ${(ms / 480).toFixed(3)} ms, draws ${(() => { let d = 0; w.ath.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) d++; }); return d; })()}`);
  s.remove(w.ath.root);
  w.gone();
};
go(0, walker(FULL[3]!, false), 4.2, 0);
go(1, walker(NEAR[3]!, false), 3.6, 0);
go(2, walker(NEAR[3]!, true), 3.6, 0.5);
// Those who stand: what a breath costs, and how far a head gets.
for (const p of [FULL[0]!, FULL[1]!, FULL[2]!, NEAR[0]!, NEAR[1]!, NEAR[2]!]) {
  const w = alive(p, false);
  s.add(w.ath.root);
  const [h, lo, hi] = [new THREE.Vector3(), new THREE.Vector3(9, 9, 9), new THREE.Vector3(-9, -9, -9)];
  const t = performance.now();
  for (let i = 0; i < 1200; i++) (w.step(1 / 60, 0), i % 20 || (w.ath.root.updateMatrixWorld(true), w.ath.bones[BI.head]!.getWorldPosition(h), lo.min(h), hi.max(h)));
  let d = 0;
  w.ath.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) d++; });
  said.push(`${p.name}: ${((performance.now() - t) / 1200).toFixed(4)} ms, ${d} draws, head moves ${lo.distanceTo(hi).toFixed(3)} ft`);
  s.remove(w.ath.root);
  w.gone();
}
console.error(said.join(" | "));
(window as unknown as { SHEETS: string }).SHEETS = r.domElement.toDataURL("image/jpeg", 0.9);
