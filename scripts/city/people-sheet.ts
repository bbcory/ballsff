// The four full people of the corner by day, by night, and close up: /people-sheet.html?arcade=1 (people-shot.ts opens it).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadFull, person } from "./full";
import { CityFigures } from "./figures";
import { FIGURES, FULL } from "./people";

(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;
const [W, ROWS] = [360, [540, 540, 380]];
await loadFull();

const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
const tall = ROWS.reduce((a, b) => a + b, 0);
r.setSize(FULL.length * W, tall);
r.setScissorTest(true);
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
const stage = (night: boolean) => {
  const s = new THREE.Scene();
  s.background = new THREE.Color(night ? "#1d2b44" : "#bfe0de");
  s.environment = env;
  s.environmentIntensity = night ? 0.14 : 0.3;
  s.add(new THREE.HemisphereLight(night ? "#6f8fd0" : "#eaf6ff", night ? "#3a2430" : "#c98f6e", night ? 0.7 : 0.7));
  const key = new THREE.DirectionalLight(night ? "#ffc58a" : "#fff0d6", night ? 2.2 : 2.7);
  key.position.set(4, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 8, bottom: -3 });
  key.shadow.normalBias = 0.03;
  const back = new THREE.DirectionalLight(night ? "#5fd0d8" : "#ffffff", night ? 1.6 : 1);
  back.position.set(-6, 6, -6);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshStandardMaterial({ color: night ? "#4a3a44" : "#e6cdb0", roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  s.add(key, back, floor);
  return s;
};
const scenes = [stage(false), stage(true)];
const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
const shoot = (s: THREE.Scene, col: number, row: number, y: number, dist: number, x = 0, z = 0) => {
  const [h, top] = [ROWS[row]!, ROWS.slice(0, row).reduce((a, b) => a + b, 0)];
  cam.aspect = W / h;
  cam.updateProjectionMatrix();
  cam.position.set(x, y + dist * 0.05, z + dist);
  cam.lookAt(x, y, z);
  r.setViewport(col * W, tall - top - h, W, h);
  r.setScissor(col * W, tall - top - h, W, h);
  r.render(s, cam);
};
FULL.forEach((p, col) => {
  for (const night of [false, true]) {
    const s = scenes[night ? 1 : 0]!;
    const m = person(p, night, true);
    m.ath.root.rotation.y = 0.42;
    s.add(m.ath.root);
    m.ath.root.updateMatrixWorld(true);
    shoot(s, col, night ? 1 : 0, 3.35, 18.5);
    if (!night) {
      m.ath.root.rotation.y = 0.3;
      m.ath.root.updateMatrixWorld(true);
      const h = m.ath.headAnchor.getWorldPosition(new THREE.Vector3());
      shoot(s, col, 2, h.y + 0.62 * p.size, 6, h.x, h.z);
    }
    s.remove(m.ath.root);
    m.gone();
  }
});
const out = document.createElement("canvas");
[out.width, out.height] = [cv.width, cv.height];
const x = out.getContext("2d")!;
x.drawImage(cv, 0, 0);
x.font = "600 17px sans-serif";
FULL.forEach((p, i) => {
  x.fillStyle = "#20242c";
  x.fillText(`${p.name}, ${p.age}`, i * W + 12, 26);
  x.font = "15px sans-serif";
  x.fillText(p.doing, i * W + 12, 47);
  x.font = "600 17px sans-serif";
});
const pictures = [out.toDataURL("image/jpeg", 0.88)];

// The sixteen, eight to a row, by day and by night.
const [FW, FH] = [1480, 460];
r.setSize(FW, FH * 4);
r.setScissorTest(true);
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const [span, high] = [27, (27 * FH) / FW];
Object.assign(flat, { left: -span / 2, right: span / 2, top: high * 0.96, bottom: -high * 0.04 });
flat.position.set(0, 2.2, 30);
flat.lookAt(0, 0, 0);
flat.updateProjectionMatrix();
for (const night of [false, true])
  for (const row of [0, 1]) {
    const s = scenes[night ? 1 : 0]!;
    const f = new CityFigures(FIGURES.slice(row * 8, row * 8 + 8).map((look, i) => ({ look, x: (i - 3.5) * 3.3, y: 0, z: 0, turn: 0.35 })), null, (o) => o, night);
    s.add(f.group);
    const y = FH * (3 - row - (night ? 2 : 0));
    r.setViewport(0, y, FW, FH);
    r.setScissor(0, y, FW, FH);
    r.render(s, flat);
    s.remove(f.group);
  }
[out.width, out.height] = [cv.width, cv.height];
x.drawImage(cv, 0, 0);
x.font = "14px sans-serif";
x.fillStyle = "#20242c";
FIGURES.forEach((l, i) => [`${l.id}, ${l.age}`, l.doing].forEach((t, k) => x.fillText(t, 740 + ((i % 8) - 3.5) * 181 - 70, Math.floor(i / 8) * FH + 18 + k * 17)));
pictures.push(out.toDataURL("image/jpeg", 0.88));
// The same, in the light of the corner: its low sun, and one lamp in front of each eight.
const v3 = (a: number, b: number, c: number) => new THREE.Color(a, b, c);
for (const night of [false, true])
  for (const row of [0, 1]) {
    const s = scenes[night ? 1 : 0]!;
    const light = night
      ? { key: new THREE.Vector4(3, 13, 7, 1), keyC: v3(3.4, 2.3, 1.2), reach: 16, shade: v3(0.05, 0.065, 0.12), rim: v3(0.1, 0.13, 0.22), haze: v3(0.03, 0.045, 0.095), thick: 0.0018, fade: [1.5, 2.5] as [number, number], mid: [0, 0, 90] as [number, number, number] }
      : { key: new THREE.Vector4(0.5, 0.27, -0.83, 0), keyC: v3(2, 1.5, 0.98), reach: 1, shade: v3(0.44, 0.48, 0.62), rim: v3(0.7, 0.45, 0.2), haze: v3(1.3, 0.98, 0.72), thick: 0.0018, fade: [1.5, 2.5] as [number, number], mid: [0, 0, 90] as [number, number, number] };
    const f = new CityFigures(FIGURES.slice(row * 8, row * 8 + 8).map((look, i) => ({ look, x: (i - 3.5) * 3.3, y: 0, z: 0, turn: 0.35 })), light, (o) => o, night);
    s.add(f.group);
    const y = FH * (3 - row - (night ? 2 : 0));
    r.setViewport(0, y, FW, FH);
    r.setScissor(0, y, FW, FH);
    r.render(s, flat);
    s.remove(f.group);
  }
x.drawImage(cv, 0, 0);
pictures.push(out.toDataURL("image/jpeg", 0.88));
(window as unknown as { SHEETS: string }).SHEETS = pictures.join("|");
document.title = "done";
