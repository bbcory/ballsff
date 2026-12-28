// The skateboard, to look at: a street with a line every five feet, him on a straight, a wide curve, a brake. /board.html?arcade=1&view=all (walk, side,
// front, feet, all four, or two: walk,side). window.GO(seconds) goes on by so much and draws; without `still=1` it runs by itself. Nothing of the app.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { edgesDrawn } from "./board-edges";
import { BoardBody, DOWN, type Doing, LASTS, type Ride } from "./board-body";
import { makeBoard } from "./board";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { finish } from "./people-finish";
import { Body } from "./you-body";
import { camOf } from "./you-walk";

const q = new URLSearchParams(location.search), num = (k: string, v: number) => Number(q.get(k) ?? v);
const canvas = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(num("pr", Math.min(2, devicePixelRatio || 1)));
r.setSize(innerWidth, innerHeight, false);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
const s = new THREE.Scene();
s.background = new THREE.Color("#a9cfe0");
s.fog = new THREE.Fog("#a9cfe0", 90, 260);
s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
s.environmentIntensity = 0.35;
const sun = new THREE.DirectionalLight("#fff0d6", 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.normalBias = 0.02;
s.add(sun, sun.target, new THREE.HemisphereLight("#eaf6ff", "#8d7a68", 0.8));
// The road, a line every five feet: a foot that stands stays by its line.
const road = document.createElement("canvas");
[road.width, road.height] = [512, 512];
const x = road.getContext("2d")!;
x.fillStyle = "#5b5a60";
x.fillRect(0, 0, 512, 512);
for (let i = 0; i < 9000; i++) (x.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},.05)`), x.fillRect((i * 97.3) % 512, (i * 57.7) % 512, 2, 2);
x.fillStyle = "rgba(255,255,255,.35)";
x.fillRect(0, 0, 512, 5), x.fillRect(0, 0, 5, 512);
const tile = new THREE.CanvasTexture(road);
tile.colorSpace = THREE.SRGBColorSpace;
tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
tile.repeat.set(120, 120);
tile.anisotropy = 8;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.95 }));
ground.receiveShadow = true;
s.add(ground);

const WEAR = { top: "tee", topA: "#2f62e8", topB: "#f3e6cc", topP: "plain", low: q.get("low") ?? "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0" } as Outfit;
await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(WEAR)).then(loadPrints)]);
const ap = appearanceOf({ id: "city-you", ht: 78, wt: 212 } as Parameters<typeof appearanceOf>[0]);
const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "7", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
const ath = new Athlete(6.5, ap.build, "arcade", true);
withPaint("all", () => makeHero(ath, { ap, build: ap.build, gear: gearOfOutfit(WEAR), kit, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
finish(ath.root);
ath.root.traverse((o) => void (o.castShadow = true));
const body = new Body(ath), board = makeBoard((o) => o);
s.add(ath.root, board.root);
const on = new BoardBody(ath, board);

// ── a ride, said beforehand: what he does and for how long, and how the curve goes ──
type Leg = [Doing, number, number?, Ride["trick"]?];
const RIDES: Record<string, Leg[]> = {
  all: [["walk", 1.6], ["on", 1], ["push", 0.8], ["push", 0.8], ["glide", 1.2], ["glide", 1.9, 0.5], ["glide", 0.4], ["glide", 1.7, -0.55], ["glide", 0.4], ["brake", 0.85], ["leave", 1], ["walk", 2]],
  straight: [["glide", 9]],
  // Getting on from ten different places of his step (walk=17: at a run).
  ons: Array.from({ length: 10 }, (_, k): Leg[] => [["walk", 1.3 + k * 0.055], ["on", 1], ["glide", 0.5], ["brake", 0.9], ["leave", 1]]).flat(),
  grind: [["glide", 0.6], ["hop", 0.752], ["grind", 0.7], ["drop", 0.27], ["glide", 1.5]],
  tricks: [["glide", 0.8], ["hop", 1.3, 0, "ollie"], ["glide", 0.9], ["hop", 1.3, 0, "kickflip"], ["glide", 1]],
  wall: [["push", 0.8], ["glide", 1], ["leave", 1], ["walk", 2]],
  ride: [["glide", 0.6], ["push", 0.8], ["push", 0.8], ["push", 0.8], ["glide", 1.3], ["glide", 2.2, 0.55], ["glide", 0.5], ["glide", 2.2, -0.6], ["glide", 0.5], ["push", 0.8], ["glide", 0.9], ["brake", 1.5], ["stand", 1.2], ["push", 0.8], ["push", 0.8], ["glide", 1.2]],
};
const legs = RIDES[q.get("ride") ?? "ride"]!, wall = q.get("ride") === "wall";
/** kerb=1: a pavement across the way, six feet wide every thirty. */
const KERB = 0.42, high = (x: number, z: number) => (q.get("kerb") === "1" && ((z % 30) + 30) % 30 > 22 ? KERB + 0 * x : 0);
if (q.get("kerb") === "1") for (let k = 0; k < 12; k++) {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(60, KERB, 8), new THREE.MeshStandardMaterial({ color: "#c9b29a", roughness: 0.9 }));
  slab.position.set(0, KERB / 2, k * 30 + 26), (slab.receiveShadow = true), s.add(slab);
}
let [i, t, v, turn, foot, px, pz, h, all] = [0, 0, num("v", 7), 0, 0, 0, 0, 0, 0];
const said = (): Ride => ({ state: legs[i]![0], t, speed: v, lean: Math.max(-0.42, Math.min(0.42, Math.atan((v * turn) / 32.2))), touch: touching(), foot, ...(legs[i]![3] ? { trick: legs[i]![3] } : {}), ...(over() === undefined ? {} : { high: over() }), hit: wall, ground: high });
/** On an edge, and falling off its end. */
const over = () => (legs[i]![0] === "grind" ? 1.2 : legs[i]![0] === "drop" ? Math.max(0, 1.2 - 16 * t * t) : undefined);
if (q.get("ride") === "grind") {
  const e = edgesDrawn();
  e.position.set(8, 0, num("v", 7) * 2.05 - 12), s.add(e);
}
/** When the pushing foot is down: from 0.2 s on, for as much ground as his leg reaches. */
const touching = () => legs[i]![0] === "push" && t >= DOWN && foot < Math.min(3.4, Math.max(1.6, v * 0.24)) && t < 0.6;
function step(dt: number) {
  t += dt, all += dt;
  if (t >= legs[i]![1]) (t -= legs[i]![1]), (i = (i + 1) % legs.length), (foot = 0);
  const [what, , bend = 0] = legs[i]!;
  if (touching()) (v += (26 - v) * 2.2 * dt), (foot += v * dt);
  else if (what === "brake") v = Math.max(legs[(i + 1) % legs.length]![0] === "leave" ? 4 : 0, v - 19 * dt * Math.min(1, t / 0.25));
  else if (what === "stand") v = 0;
  else if (what === "leave") v += ((wall ? 0 : 4.6) - v) * (1 - Math.exp(-4 * dt));
  else if (what === "walk" || what === "on") v += (num("walk", 6) - v) * (1 - Math.exp(-4 * dt));
  else v = Math.max(0, v - 0.7 * dt);
  turn += (bend - turn) * (1 - Math.exp(-3.5 * dt));
  h += turn * dt, (px += Math.sin(h) * v * dt), (pz += Math.cos(h) * v * dt);
  if (wall && what === "leave" && t < 0.1) v = Math.min(v, 2);
  ath.root.position.set(px, high(px, pz), pz), (ath.root.rotation.y = h);
  // (The walk goes on under it while he comes on and goes off; on the board it only stands by.)
  body.step(dt, what === "walk" || what === "on" || what === "leave" ? v : 0);
  on.step(dt, said());
}
if (legs[0]![0] !== "walk") on.put(said());
else v = 6;

const cams: Record<string, () => THREE.PerspectiveCamera> = {
  walk: () => {
    const c = camOf(px, 0, pz, yaw, 0, num("back", 19), { hold: (cx, cz) => [cx, cz], tall: () => false, posts: [] }), cam = new THREE.PerspectiveCamera(38, 1, 0.3, 700);
    cam.position.set(...c.from), cam.lookAt(...c.to);
    return cam;
  },
  side: () => look([Math.cos(h) * -14, 3.8, Math.sin(h) * 14], 34, 3.1),
  front: () => look([Math.sin(h) * 14 + Math.cos(h) * -4, 4.2, Math.cos(h) * 14 + Math.sin(h) * 4], 34, 3.1),
  feet: () => look([Math.cos(h) * -5 - Math.sin(h) * 1.5, 1.5, Math.sin(h) * 5 - Math.cos(h) * 1.5], 40, 0.9),
};
let yaw = 0;
const look = (from: number[], deg: number, y: number) => {
  const cam = new THREE.PerspectiveCamera(deg, 1, 0.1, 700);
  cam.position.set(px + from[0]!, from[1]!, pz + from[2]!), cam.lookAt(px, y, pz);
  return cam;
};
function draw() {
  const [W, H] = [innerWidth, innerHeight], views = q.get("view") === "all" ? ["walk", "side", "front", "feet"] : (q.get("view") ?? "walk").split(",");
  // (Behind him, and round with him softly, as in the street.)
  yaw += Math.atan2(Math.sin(h - yaw), Math.cos(h - yaw)) * 0.06;
  sun.position.set(px + 7, 14, pz + 5), sun.target.position.set(px, 0, pz);
  r.setScissorTest(true);
  views.forEach((n, k) => {
    const cols = views.length > 2 ? 2 : 1, [w, e] = [W / cols, H / (views.length > 1 ? 2 : 1)], cam = cams[n]!();
    cam.aspect = w / e, cam.updateProjectionMatrix();
    const [at, up] = [(k % cols) * w, H - e - Math.floor(k / cols) * e];
    r.setViewport(at, up, w, e), r.setScissor(at, up, w, e);
    r.render(s, cam);
  });
}
Object.assign(window, {
  GO: (secs: number) => {
    for (let n = 0; n < Math.round(secs * 60); n++) (step(1 / 60), (yaw += Math.atan2(Math.sin(h - yaw), Math.cos(h - yaw)) * 0.05));
    draw();
    return `${all.toFixed(2)} ${legs[i]![0]} ${t.toFixed(2)} v ${v.toFixed(1)}`;
  },
  /** Every joint, picture by picture, against him: where one changes its speed too much from one to the next; and whether his feet stand. */
  CHECK: (secs: number) => {
    const names = Object.entries(BI), v = new THREE.Vector3(), was = names.map(() => [] as THREE.Vector3[]), bad: [number, string, number, string][] = [], stood = { street: 0, grip: 0 };
    for (let n = 0; n < secs * 60; n++) {
      step(1 / 60);
      ath.root.updateMatrixWorld(true);
      names.forEach(([name, b], k) => {
        const p = ath.root.worldToLocal(ath.bones[b]!.getWorldPosition(v)).clone(), w = was[k]!;
        w.push(p);
        if (w.length < 4) return;
        const [a, b1, c, d] = w as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
        // (How much its speed changed in one picture, feet a second.)
        const jump = d.clone().sub(c).sub(b1.clone().sub(a)).length() * 30;
        if (jump > 7) bad.push([+all.toFixed(2), name, +jump.toFixed(1), `${legs[i]![0]} ${t.toFixed(2)}`]);
        w.shift();
      });
      for (const f of on.standing()) if (f.on === "street" || f.on === "grip") stood[f.on] = Math.max(stood[f.on], f.off);
    }
    // (The worst of each moment.)
    const top = new Map<string, [number, string, number, string]>();
    for (const b of bad) if (!top.has(b[3]) || top.get(b[3])![2] < b[2]) top.set(b[3], b);
    return JSON.stringify({ stood, top: [...top.values()].sort((a, b) => b[2] - a[2]).slice(0, 26) });
  },
  LASTS, READY: true,
});
draw();
if (q.get("still") !== "1") {
  let last = performance.now();
  r.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt), draw();
  });
}
