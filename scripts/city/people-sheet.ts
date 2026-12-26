// The four full people of the corner by day, by night, and close up: /people-sheet.html?arcade=1 (people-shot.ts opens it).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gearOfOutfit, loadPrints, loadStreet, withPaint } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { apron } from "./apron";
import { FULL, type FullPerson } from "./people";

(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;
const HT = 6.5;
const [W, ROWS] = [360, [540, 540, 380]];
const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
await Promise.all([loadAthletes("nba"), loadHero(0), loadInk(), loadStreet(0).then(loadPrints), want("nba-offball")]);

/** Somebody of the corner, standing as they stand there. */
function person(p: FullPerson, night: boolean) {
  const o = night ? p.night : p.day;
  const ap = appearanceOf({ id: p.id, ht: 78, wt: 212, look: p.look });
  const ath = new Athlete(HT * p.size, ap.build, "arcade", true);
  const man = withPaint("all", () => makeHero(ath, { ap, build: ap.build, gear: gearOfOutfit(o), kit, level: 0, seed: 7 }));
  const bits: (() => void)[] = [() => man.dispose()];
  ath.play(p.pose as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
  const d = new Drive();
  for (let i = 0; i < 90; i++) {
    ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i / 60, seed: 0.3 });
    ath.finish(d, 1 / 60, i === 0);
  }
  ath.root.updateMatrixWorld(true);
  if (p.apron) bits.push(apron(ath, man.meshes, p.apron));
  const H = ath.H;
  const place = (x: number, y: number, z: number) => ath.root.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(H));
  const thing = (g: THREE.BufferGeometry, color: string, at: THREE.Vector3) => {
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    m.castShadow = true;
    m.position.copy(at);
    ath.root.add(m);
    return m;
  };
  if (p.holds === "ball") {
    const r = 0.39;
    const at = place(0.2, 0.55, 0.03);
    ath.stretch(0, place(0.27, 0.53, 0.06), 1);
    ath.hug(0, at, r, 1);
    const b = thing(new THREE.SphereGeometry(r, 32, 20), "#c8622b", at);
    for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 48), new THREE.MeshStandardMaterial({ color: "#2a1a14" })); t.rotation.set(x, y, 0); b.add(t); }
  }
  if (p.holds === "spatula" || p.holds === "toolbox") {
    const low = p.holds === "toolbox";
    if (low) ath.stretch(0, place(0.24, 0.43, 0.03), 1);
    else ath.stretch(0, place(0.2, 0.68, 0.22), 1);
    ath.root.updateMatrixWorld(true);
    ath.grip[0] = 1;
    const h = ath.palm(0, new THREE.Vector3());
    if (low) {
      const box = thing(new THREE.BoxGeometry(0.5, 0.55, 1.15), "#a5533c", h.clone().add(new THREE.Vector3(0, -0.5, 0)));
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 1.2), new THREE.MeshStandardMaterial({ color: "#c9cdd2", metalness: 0.4, roughness: 0.4 }));
      lid.position.y = 0.28;
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: "#2b2f36" }));
      bow.rotation.y = Math.PI / 2;
      bow.position.y = 0.3;
      box.add(lid, bow);
    } else {
      const rod = thing(new THREE.CylinderGeometry(0.035, 0.045, 1.0, 10), "#2b2f36", h.clone().add(new THREE.Vector3(0, 0.32, 0.12)));
      rod.rotation.x = 0.35;
      const flat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.03), new THREE.MeshStandardMaterial({ color: "#c9cdd2", metalness: 0.6, roughness: 0.3 }));
      flat.position.y = 0.68;
      rod.add(flat);
    }
  }
  if (p.pack) {
    const seat = thing(new THREE.BoxGeometry(2.6, 0.16, 1.2), "#a5533c", new THREE.Vector3(0, Math.max(0.6, ath.bones[BI.hips]!.getWorldPosition(new THREE.Vector3()).y - 0.62), -0.25));
    for (const x of [-1.1, 1.1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.9), new THREE.MeshStandardMaterial({ color: "#4a4f58" })); leg.position.set(x, -0.8, 0); seat.add(leg); }
  }
  ath.root.updateMatrixWorld(true);
  return { ath, gone: () => bits.forEach((b) => b()) };
}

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
    const m = person(p, night);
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
(window as unknown as { SHEET: string }).SHEET = out.toDataURL("image/jpeg", 0.88);
document.title = "done";
