// Ten of Coral Street in one row, as close as a neighbour: /folk.html?arcade=1 (&night=1). For before-and-after pictures.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MORE } from "./crowd-full";
import { loadFull, person } from "./full";
import { fullOf } from "./near-far";
import { FIGURES, type FullPerson, NEAR } from "./people";

(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;
await loadFull();
const night = new URLSearchParams(location.search).has("night");
const by = new Map<string, FullPerson>([...NEAR, ...MORE].map((p) => [p.id, p]));
const WHO: FullPerson[] = [...["city-pell", "city-moe", "city-leaner", "city-renata", "city-kid", "city-chair1", "city-shopper", "city-busker", "city-dee"].map((id) => by.get(id)!), fullOf(FIGURES.find((f) => f.id === "grandpa")!, night, false)];

const [W, H] = [2200, 700];
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
const s = new THREE.Scene();
s.background = new THREE.Color(night ? "#1d2b44" : "#bfe0de");
s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
s.environmentIntensity = night ? 0.14 : 0.3;
s.add(new THREE.HemisphereLight(night ? "#6f8fd0" : "#eaf6ff", night ? "#3a2430" : "#c98f6e", 0.7));
const key = new THREE.DirectionalLight(night ? "#ffc58a" : "#fff0d6", night ? 2.2 : 2.7);
key.position.set(8, 16, 14);
key.castShadow = true;
key.shadow.mapSize.set(4096, 2048);
Object.assign(key.shadow.camera, { left: -18, right: 18, top: 12, bottom: -4 });
key.shadow.normalBias = 0.03;
const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: night ? "#4a3a44" : "#e6cdb0", roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
s.add(key, floor);
WHO.forEach((p, i) => {
  const m = person({ ...p, pose: p.pack ? "i_tall" : p.pose, pack: undefined }, night, false, 0);
  m.ath.root.position.set((i - 4.5) * 2.75, 0, 0);
  m.ath.root.rotation.y = 0.3;
  s.add(m.ath.root);
});
const cam = new THREE.PerspectiveCamera(22, W / H, 0.1, 200);
cam.position.set(0, 5.4, 23);
cam.lookAt(0, 3.55, 0);
r.render(s, cam);
(window as { folkDraws?: number[] }).folkDraws = [r.info.render.calls, r.info.render.triangles];
document.title = "done";
