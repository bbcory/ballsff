// The four full people of the corner by day, by night, and close up: /people-sheet.html?arcade=1 (people-shot.ts opens it).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadFull, person } from "./full";
import { CityFigures } from "./figures";
import { FIGURES, FULL, NEAR } from "./people";
import { BELL, MANNY } from "./two";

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
const out = document.createElement("canvas");
const x = out.getContext("2d")!;
const sheet = (who: typeof FULL) => {
who.forEach((p, col) => {
  for (const night of [false, true]) {
    const s = scenes[night ? 1 : 0]!;
    const m = person(p, night, true);
    m.ath.root.rotation.y = 0.42;
    s.add(m.ath.root);
    m.ath.root.updateMatrixWorld(true);
    shoot(s, col, night ? 1 : 0, 3.35, p.holds === "dog" ? 21 : 18.5, p.holds === "dog" ? 1.45 : 0);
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
[out.width, out.height] = [cv.width, cv.height];
x.drawImage(cv, 0, 0);
x.font = "600 17px sans-serif";
who.forEach((p, i) => {
  x.fillStyle = "#20242c";
  x.fillText(`${p.name}, ${p.age}`, i * W + 12, 26);
  x.font = "15px sans-serif";
  x.fillText(p.doing, i * W + 12, 47);
  x.font = "600 17px sans-serif";
});
return out.toDataURL("image/jpeg", 0.88);
};
const pictures = [sheet(FULL)];
const nearby = sheet(NEAR);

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
// The four at each level: whole and close up, with what each costs.
const [LW, LH] = [240, [420, 300]];
r.setSize(LW * 6, LH[0]! + LH[1]! + LH[0]! + LH[1]!);
const costs: string[] = [];
NEAR.forEach((p, i) => ([0, 1, 2] as const).forEach((level, k) => {
  const [s, m] = [scenes[0]!, person(p, false, true, level)];
  s.add(m.ath.root);
  const [cx, top] = [((i % 2) * 3 + k) * LW, Math.floor(i / 2) * (LH[0]! + LH[1]!)];
  m.ath.root.rotation.y = 0.35;
  m.ath.root.updateMatrixWorld(true);
  const h = m.ath.headAnchor.getWorldPosition(new THREE.Vector3());
  const all = LH[0]! * 2 + LH[1]! * 2;
  for (const [j, y, dist, x0, z0] of [[0, 3.35, 19, 0, 0], [1, h.y + 0.6 * p.size, 6.4, h.x, h.z]] as const) {
    cam.aspect = LW / LH[j]!;
    cam.updateProjectionMatrix();
    cam.position.set(x0, y + dist * 0.05, z0 + dist);
    cam.lookAt(x0, y, z0);
    const y0 = all - top - (j ? LH[0]! : 0) - LH[j]!;
    r.setViewport(cx, y0, LW, LH[j]!);
    r.setScissor(cx, y0, LW, LH[j]!);
    r.render(s, cam);
  }
  let [n, draws] = [0, 0];
  m.ath.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) draws++; if (g) n += (g.index?.count ?? g.getAttribute("position").count) / 3; });
  costs.push(`${p.name} ${level}: ${Math.round(n)}, ${draws} draws`);
  s.remove(m.ath.root);
  m.gone();
}));
console.error("triangles " + costs.join("; "));
[out.width, out.height] = [cv.width, cv.height];
x.drawImage(cv, 0, 0);
x.font = "14px sans-serif";
x.fillStyle = "#20242c";
costs.forEach((t, i) => x.fillText(t, ((Math.floor(i / 3) % 2) * 3 + (i % 3)) * LW + 8, Math.floor(i / 6) * (LH[0]! + LH[1]!) + 18));
pictures.push(out.toDataURL("image/jpeg", 0.9));
pictures.push(nearby);
// The stories, as they could stand; and the sixteen on their way.
{
  const [SW, SH] = [1500, 560];
  r.setSize(SW, SH * 3);
  const s = scenes[0]!;
  const by = (id: string) => [...FULL, ...NEAR].find((p) => p.id === id)!;
  const here: ReturnType<typeof person>[] = [];
  const put = (id: string, px: number, pz: number, turn: number, look = 0) => {
    const m = person(by(id), false, false, 1, look);
    m.ath.root.position.set(px, 0, pz);
    m.ath.root.rotation.y = turn;
    s.add(m.ath.root);
    here.push(m);
  };
  const Q = Math.PI / 2;
  put("city-lou", -10.4, 0, -Q);
  put("city-dee", -14.7, 0.1, Q);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 5), new THREE.MeshStandardMaterial({ color: "#9a6a48" }));
  bar.position.set(-12.3, 3.65, 0);
  s.add(bar);
  put("city-renata", -6.6, 0, Q);
  put("city-moe", -3.8, 0, -Q, 70);
  put("city-junie", 0.6, 0, 0.2);
  put("city-dad", 4.8, 0, 0.7);
  put("city-pell", 9.4, 0, 0.7);
  s.updateMatrixWorld(true);
  const c2 = new THREE.PerspectiveCamera(25, SW / SH, 0.1, 200);
  const snap = (row: number, a: number) => {
    c2.position.set(-1.5 + Math.sin(a) * 27, 5.5, Math.cos(a) * 27);
    c2.lookAt(-1, 3.1, 0);
    r.setViewport(0, SH * (2 - row), SW, SH);
    r.setScissor(0, SH * (2 - row), SW, SH);
    r.render(s, c2);
  };
  const sun = s.children.find((o) => (o as THREE.DirectionalLight).castShadow && (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
  Object.assign(sun.shadow.camera, { left: -18, right: 18, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  snap(0, 0);
  snap(1, -0.5);
  for (const m of here) (s.remove(m.ath.root), m.gone());
  s.remove(bar);
  const f = new CityFigures(FIGURES.map((look, i) => ({ look, x: (i % 8) * 3.3 - 11.6, y: 0, z: i < 8 ? 0 : -7, turn: i % 2 ? 1.1 : 0.4, pose: i % 3 === 2 ? "carry" : "walk" })), null, (o) => o, false);
  s.add(f.group);
  c2.position.set(0, 8, 30);
  c2.lookAt(0, 3, -2);
  r.setViewport(0, 0, SW, SH);
  r.setScissor(0, 0, SW, SH);
  r.render(s, c2);
  s.remove(f.group);
  pictures.push(cv.toDataURL("image/jpeg", 0.9));
}
// The rival and the friend: four whole, three faces, each on a page of his own.
for (const [who, about, back] of [[BELL, "Marcus Bell, the rival. 17. Last one off the floor, counts everything.", "#c9c3cf"], [MANNY, "Manny Reyes, the best friend. 17. Never stops talking, until he is ashamed.", "#cfe0ea"]] as const) {
  const [PW, TOP, FH0, FH1] = [1480, 92, 600, 520];
  r.setSize(PW, FH0 + FH1);
  const s = scenes[0]!;
  const was = s.background;
  s.background = new THREE.Color(back);
  const view = (px: number, py: number, w: number, h: number, look: [number, number, number], d: number) => {
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.position.set(look[0], look[1] + d * 0.03, look[2] + d);
    cam.lookAt(...look);
    r.setViewport(px, FH0 + FH1 - py - h, w, h);
    r.setScissor(px, FH0 + FH1 - py - h, w, h);
    r.render(s, cam);
  };
  const faces = who.filter((x) => x.title !== "Street clothes" && x.title !== "In uniform");
  for (const [i, x0] of who.entries()) {
    const one = person(x0.p, false, true);
    s.add(one.ath.root);
    one.ath.root.rotation.y = 0.35;
    one.ath.root.updateMatrixWorld(true);
    view(i * 370, 0, 370, FH0, [0, 3.35, 0], 17.5);
    const f = faces.indexOf(x0);
    if (f >= 0) {
      one.ath.root.rotation.y = 0.22;
      one.ath.root.updateMatrixWorld(true);
      const h = one.ath.headAnchor.getWorldPosition(new THREE.Vector3());
      view(Math.round((f * PW) / 3), FH0, Math.round(PW / 3), FH1, [h.x, h.y + 0.62, h.z], 4.9);
    }
    s.remove(one.ath.root);
    one.gone();
  }
  s.background = was;
  [out.width, out.height] = [PW, TOP + FH0 + 34 + FH1];
  x.fillStyle = "#f7f3ea";
  x.fillRect(0, 0, out.width, out.height);
  x.drawImage(cv, 0, 0, PW, FH0, 0, TOP, PW, FH0);
  x.drawImage(cv, 0, FH0, PW, FH1, 0, TOP + FH0 + 34, PW, FH1);
  x.fillStyle = "#20242c";
  x.font = "700 21px sans-serif";
  x.fillText(about, 14, 28);
  who.forEach((b, i) => { x.font = "600 16px sans-serif"; x.fillText(b.title, i * 370 + 14, 57); x.font = "15px sans-serif"; x.fillText(b.line, i * 370 + 14, 78); });
  faces.forEach((b, i) => { x.font = "600 16px sans-serif"; x.fillText(b.title, (i * PW) / 3 + 14, TOP + FH0 + 23); });
  pictures.push(out.toDataURL("image/jpeg", 0.9));
}
(window as unknown as { SHEETS: string }).SHEETS = pictures.join("|");
document.title = "done";
