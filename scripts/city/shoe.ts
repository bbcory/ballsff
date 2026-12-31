// THE SHOE WALL from the inside, to try: /shoe.html (night: ?hour=night). Tap a pair and it is on his feet; tap it again and he has his own back.
// A trial for the city; nothing in the app, nothing sold. Fits the window, upright or sideways, and turns with the phone.
import * as THREE from "three";
import { OUT, OUT_CSS } from "./out";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { faces } from "./corner-paint";
import { forgetful, roomCover, roomShaders } from "./room-ready";
import { shadowOf } from "./corner-scene";
import { alive, loadFull } from "./full";
import { FULL } from "./people";
import { BENCH, shoeBench, shoeRoom, shoeSign, shoeWall, type Wall } from "./shoe-room";
import { roomSound } from "@/components/rebuild/gameday/audio/rooms";
import { BOX, COLS, DOES, PAIRS, ROWS, type Stand, WALL_Z, doing, feet, footTurn, hop, standOf, tapped } from "./shoe-wall";
import { cityYou } from "./city-you";
import { didToday } from "@/lib/city/coins";
import { buyAndWear, isOwned } from "./shop-buy";
import { newPair } from "./sole";
import { buyLabel, buyLook } from "./buy-button";
import { purse } from "@/lib/city/coins";

/**
 * The room, opened inside `host` (a page of its own: shoe-page.ts; from the street: corner.ts). `has`: the hour and what he has on.
 * `out(wear)`: he tapped "‹ Street", with what he has on now. The answer closes the room again.
 */
export async function shoeWallRoom(host: HTMLElement, out: (wear: Outfit) => void, has: { night?: boolean; own?: Partial<Outfit> } = {}): Promise<() => void> {
const shell = document.createElement("div");
shell.style.cssText = "position:fixed;inset:0;z-index:30;background:#141c2e;overflow:hidden;touch-action:manipulation";
host.append(shell);
const cover = roomCover(shell, "THE SHOE WALL");
const off = new AbortController();

const q = new URLSearchParams(location.search), night = has.night ?? q.get("hour") === "night";
const own: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low", ...has.own };
const started = performance.now(), stats: Record<string, number | string> = {};
if (!(window as { STATS?: unknown }).STATS) Object.assign(window, { STATS: stats });
const r = new THREE.WebGLRenderer({ canvas: shell.appendChild(Object.assign(document.createElement("canvas"), { style: "display:block" })) as HTMLCanvasElement, antialias: true, alpha: true, preserveDrawingBuffer: q.has("keep") });
r.debug.checkShaderErrors = false;
const forget = forgetful(r);
r.toneMapping = THREE.ACESFilmicToneMapping;
// (The maker of the surroundings is thrown away once they are made, as the street's is: it kept a second sheet as large, 6 MB on the graphics card.)
const maker = new THREE.PMREMGenerator(r);
const env = maker.fromScene(new RoomEnvironment(), 0.04).texture;
maker.dispose();
const lou = FULL.find((p) => p.id === "city-lou")!, amos = FULL.find((p) => p.id === "city-amos")!;
const { pack: _p, reach: _r, serves: _s, holds: _h, walrus: _w, ...plain } = { ...amos, serves: false } as typeof amos & { pack?: unknown };
const fit: Outfit = { ...lou.day, top: "ltee", topA: "#f3e6cc", topB: "#27324f", topX: "none", hat: "none", low: "longs", lowA: "#4a4f58" };
await Promise.all([faces(), loadAthletes("nba"), loadHero(1), loadInk(), want("nba-offball"), loadStreet(1, [...new Set([own, ...PAIRS.map((_, i) => feet(own, i))].flatMap(piecesOf))]).then(loadPrints), loadFull([1], FULL.filter((p) => p.id === "city-lou").flatMap((p) => piecesOf(p.day))), loadStreet(1, piecesOf(fit)).then(loadPrints)]);

const ap = appearanceOf({ id: "city-you", ht: 78, wt: 212 } as Parameters<typeof appearanceOf>[0]);
const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: (await cityYou()).num, name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
type Man = ReturnType<typeof makeHero>;
const d = new Drive();
const make = (wear: Outfit): [Athlete, Man] => {
  const a = new Athlete(6.5, ap.build, "arcade", true);
  return [a, withPaint([own, ...PAIRS.map((_, i) => feet(own, i))], () => makeHero(a, { ap, build: ap.build, gear: gearOfOutfit(wear), kit: { ...kit, shoe: wear.shoe, accent: wear.shoeB, sole: wear.sole }, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]))];
};
const lights = (s: THREE.Scene, dim: boolean) => {
  const key = new THREE.DirectionalLight(dim ? "#ffc58a" : "#fff0d6", dim ? 1.7 : 2.7);
  key.position.set(4, 9, 9);
  const back = new THREE.DirectionalLight(dim ? "#ffb35c" : "#ffffff", dim ? 1.8 : 1);
  back.position.set(-3, 9, -8);
  s.environment = env;
  s.environmentIntensity = dim ? 0.14 : 0.3;
  s.add(key, back, new THREE.HemisphereLight(dim ? "#8f8fd0" : "#eaf6ff", dim ? "#4a2f30" : "#c98f6e", dim ? 0.6 : 0.75));
};

/** The twelve pairs as they hang: each one worn, and taken a picture of from the ankle down. Done once, with ?bake=1, and kept as shoe-wall.webp;
 *  again whenever PAIRS or the shapes of the shoes change. */
const CELL = [324, 303] as const;
function pictures(): HTMLCanvasElement {
  const art = document.createElement("canvas");
  [art.width, art.height] = [CELL[0] * COLS, CELL[1] * ROWS];
  const c = art.getContext("2d")!;
  const s = new THREE.Scene();
  lights(s, false);
  const cam = new THREE.PerspectiveCamera(20, CELL[0] / CELL[1], 0.1, 50);
  r.setPixelRatio(1);
  r.setSize(CELL[0], CELL[1], false);
  r.setClearColor(0, 0);
  const at = new THREE.Vector3();
  PAIRS.forEach((p, i) => {
    const [a, m] = make({ ...feet(own, i), low: "shorts" });
    a.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    for (let k = 0; k < 40; k++) {
      a.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: k === 0, clock: k / 60, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      a.finish(d, 1 / 60, k === 0);
    }
    // (His feet side by side, as a pair stands in a box.)
    const out = new THREE.Vector3(0, 0, 1);
    a.root.updateMatrixWorld(true);
    for (const [t, f, n] of [[BI.thighp, BI.footp, 1], [BI.thighn, BI.footn, -1]] as const) (a.bones[t]!.rotateOnWorldAxis(out, -n * 0.1), a.root.updateMatrixWorld(true), a.bones[f]!.rotateOnWorldAxis(out, n * 0.1));
    a.root.updateMatrixWorld(true);
    s.add(a.root);
    for (const o of m.meshes) (o.material as THREE.Material).side = THREE.DoubleSide;
    const [f, g] = [a.bones[BI.footp]!.getWorldPosition(new THREE.Vector3()), a.bones[BI.footn]!.getWorldPosition(new THREE.Vector3())];
    at.addVectors(f, g).multiplyScalar(0.5);
    const top = p.set.shoes === "hightop" || p.set.shoes === "boots" ? 0.8 : 0.46;
    // (Shoes that end lower hang a little nearer.)
    const near = top > 0.5 ? 1 : 0.92;
    r.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), top)];
    cam.position.set(at.x + 4.5 * near, 1.75, at.z + 3.6 * near);
    cam.lookAt(at.x, top > 0.5 ? 0.34 : 0.27, at.z + 0.2);
    r.render(s, cam);
    const [x, y] = [(i % COLS) * CELL[0], Math.floor(i / COLS) * CELL[1]];
    const glow = c.createRadialGradient(x + CELL[0] / 2, y + CELL[1] * 0.35, 20, x + CELL[0] / 2, y + CELL[1] * 0.5, CELL[0] * 0.75);
    glow.addColorStop(0, "#fff6df");
    glow.addColorStop(1, "#e2bd84");
    c.fillStyle = glow;
    c.fillRect(x, y, ...CELL);
    c.fillStyle = "#cda468";
    c.fillRect(x, y + CELL[1] * 0.8, CELL[0], CELL[1] * 0.2);
    c.drawImage(r.domElement, x, y);
    s.remove(a.root);
    m.dispose();
  });
  r.clippingPlanes = [];
  return art;
}
stats["loaded"] = Math.round(performance.now() - started);
const art = q.has("bake") ? pictures() : await picture(new URL("./shoe-wall.webp", import.meta.url).href);
if (q.has("bake")) Object.assign(window, { BAKED: art.toDataURL("image/webp", 0.86) });
stats["pictures"] = Math.round(performance.now() - started);

/** That file, as a picture to draw with. */
async function picture(url: string): Promise<HTMLCanvasElement> {
  const i = new Image();
  i.src = url;
  await i.decode();
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [i.width, i.height];
  cv.getContext("2d")!.drawImage(i, 0, 0);
  return cv;
}

// ── the room
const scene = new THREE.Scene();
// (Only the foot mirror ever sees past the room: the shop's front, warm and out of focus.)
scene.background = new THREE.Color(night ? "#3a2a22" : "#a88f6c");
lights(scene, night);
const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 90);
const TURN = 0.62;
let stand: Stand, wall: Wall, things: { dispose(): void }[] = [], place = new THREE.Group();
let on: number | null = null, was: number | null = null;
// (The foot mirror draws the room a second time, with shaders of its own: a plain plate stands there until they are made.)
let mirror: { glass: THREE.Object3D; plate: THREE.Object3D } | null = null, mirrorReady = false;
const showMirror = () => mirror && ((mirror.glass.visible = mirrorReady), (mirror.plate.visible = !mirrorReady));
let [ath, man] = make(own);
const shade = shadowOf(0, 0, night, (o) => o);
scene.add(ath.root, shade);
const keeper = alive({ ...plain, id: "city-wall", name: "", size: 0.92, look: { ...amos.look, skin: "#c58f63" }, day: fit, night: fit, pose: "i_tall", holds: null, apron: "#e8735a", bow: 0.06, tilt: [-0.2, 0, 0] } as typeof lou, night, 1, -42);
scene.add(keeper.ath.root);

function build() {
  for (const t of things) t.dispose();
  scene.remove(place);
  things = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (things.push(o), o);
  place = new THREE.Group();
  const [w, h] = [innerWidth, innerHeight];
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  r.setSize(w, h);
  stand = standOf(w / h);
  cam.fov = stand.fov;
  cam.aspect = w / h;
  cam.position.set(...stand.from);
  cam.lookAt(...stand.to);
  cam.updateProjectionMatrix();
  wall = shoeWall(night, stand, art, keep);
  wall.light(on, 1);
  const bench = shoeBench(night, keep);
  // (His seat is 0.23 of his height behind his feet: how the sitting moves are made.)
  bench.position.set(stand.youX - Math.sin(TURN) * 0.25 * ath.H, 0, -Math.cos(TURN) * 0.25 * ath.H);
  bench.rotation.y = TURN;
  place.add(shoeRoom(night, stand, keep), wall.group, bench);
  // The sign: over the boxes upright, over the keeper sideways.
  const over = stand.wallY + ROWS * BOX.stepY;
  place.add(w > h ? shoeSign([stand.keeperX + 1.6, 8.1, WALL_Z - 0.8], 3.7, keep) : shoeSign([0, over + 1.0, WALL_Z - 0.8], 5.2, keep));
  // The foot mirror: leans on the floor behind his feet and shows their other side.
  const glass = keep(new Reflector(keep(new THREE.PlaneGeometry(1.9, 1.15)), { textureWidth: Math.round(w * 1.2), textureHeight: Math.round(h * 1.2), color: 0xb8c4c8 }));
  const foot = new THREE.Group();
  const frame = new THREE.Mesh(keep(new THREE.BoxGeometry(2.1, 1.35, 0.08)), keep(new THREE.MeshBasicMaterial({ color: night ? "#7a5a2c" : "#f0b84a", toneMapped: false })));
  frame.position.z = -0.06;
  const plate = new THREE.Mesh(glass.geometry, keep(new THREE.MeshBasicMaterial({ color: "#b8c4c8", toneMapped: false })));
  foot.add(frame, glass, plate);
  mirror = { glass, plate };
  showMirror();
  foot.position.set(stand.youX + 2.3, 0.66, -0.7);
  foot.rotation.set(-0.3, -0.5, 0, "YXZ");
  place.add(foot);
  scene.add(place);
  keeper.ath.root.position.set(stand.keeperX, 0, WALL_Z + 1.4);
  keeper.ath.root.rotation.y = -0.35;
  ath.root.position.set(stand.youX, 0, 0);
  ath.root.rotation.y = TURN;
  shade.position.set(stand.youX, 0.07, 0);
  // What he has on is said where nothing is behind it: under the boxes and left of his face upright, in the corner by the keeper sideways.
  const low = (0.5 - new THREE.Vector3(0, stand.wallY, WALL_Z).project(cam).y / 2) * h;
  Object.assign(word.style, w > h ? { left: "", right: "max(12px,env(safe-area-inset-right))", bottom: "max(12px,env(safe-area-inset-bottom))", top: "", width: "" } : { left: "12px", right: "", bottom: "", top: `${Math.round(low + 10)}px`, width: "max(27vw,116px)" });
}
const word = document.createElement("div"), leave = document.createElement("button");

// ── him
let [clock, since, standing, last, said] = [0, 99, false, "sit", "sit" as string];
const Y = new THREE.Vector3(0, 1, 0);
/** One picture of him, `dt` on. */
function step(dt: number, snap = false) {
  clock += dt;
  since += dt;
  const does = doing(since, standing);
  if (does !== last || snap) {
    if (does === "sit" || does === "turn") ath.play("b_sit" as never, 6, { from: 0.1, to: 0.9, hold: true, in: snap ? 0 : last === "stand" ? 0.45 : 0.15 });
    else if (does === "up") ath.play("b_up" as never, DOES.up, { in: 0.15, out: 0.25 });
    else if (does === "stand" && last !== "bounce") ath.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0.2 });
    else if (does === "bounce") ath.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0.2 });
    last = does;
  }
  ath.move({ dt, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap, clock, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
  ath.finish(d, dt, snap);
  const start = standing ? 0 : DOES.turn + DOES.up;
  ath.root.position.y = does === "bounce" ? hop((since - start) / DOES.bounce) : 0;
  if (does === "turn") {
    const k = footTurn(since / DOES.turn);
    ath.root.updateMatrixWorld(true);
    ath.bones[BI.thighp]!.rotateOnWorldAxis(new THREE.Vector3(Math.cos(TURN), 0, -Math.sin(TURN)), -0.16 * k);
    ath.bones[BI.footp]!.rotateOnWorldAxis(Y, 0.75 * k);
  }
  ath.root.updateMatrixWorld(true);
  keeper.step(dt, 0);
}
/** A pair on, or his own back. Made anew where he sits, all in this one picture. */
function putOn(next: number | null) {
  roomSound("shoeOn");
  const t = performance.now();
  const up = !standing ? since > DOES.turn + DOES.up && doing(since, false) !== "sit" : doing(since, true) !== "sit";
  was = on;
  on = next;
  if (next !== null) didToday("tried:shoes-on");
  const [a, m] = make(feet(own, on));
  a.root.position.copy(ath.root.position);
  a.root.rotation.y = TURN;
  scene.remove(ath.root);
  man.dispose();
  [ath, man] = [a, m];
  scene.add(a.root);
  [since, standing] = [0, up];
  last = "";
  step(0, true);
  stats["tap"] = Math.round(performance.now() - t);
  label();
}
word.style.cssText = "position:fixed;z-index:3;box-sizing:border-box;padding:8px 10px;border-radius:12px;background:rgba(14,34,54,.86);color:#fff;font:700 15px system-ui,sans-serif;line-height:1.3;pointer-events:none";
leave.style.cssText = OUT_CSS;
leave.textContent = OUT;
leave.onclick = () => (dispatchEvent(new CustomEvent("shoe-wall-out", { detail: feet(own, on) })), out(on === null && has.own ? (has.own as Outfit) : feet(own, on)));
shell.append(word, leave);
build();
addEventListener("resize", build, { signal: off.signal });
function label() {
  word.replaceChildren();
  const small = (t: string, c: string) => { const e = document.createElement("div"); e.textContent = t; e.style.cssText = `font-weight:600;font-size:12px;color:${c}`; return e; };
  if (on === null) word.append("Tap a pair", small("Free to try. Your coins live on this phone", "#cdd6e4"));
  else {
    const p = PAIRS[on]!, mine = isOwned(`shoe:${p.name}`);
    word.append(p.name, small(mine ? "Yours" : `${p.coins} coins`, "#f0b84a"), small("Tap again for your own", "#cdd6e4"));
    const b = document.createElement("button");
    const { say, can } = mine ? { say: "Wear them", can: true } : buyLabel(p.coins, purse().coins);
    b.style.cssText = `display:block;margin-top:6px;padding:8px 6px;width:100%;border:0;border-radius:10px;${buyLook(can)};font:800 13px system-ui,sans-serif;pointer-events:auto`;
    b.textContent = say;
    b.disabled = !can;
    b.onclick = async () => {
      const got = await buyAndWear({ id: `shoe:${p.name}`, name: p.name, set: p.set }, p.coins, (o) => newPair(o, p.set));
      if (got === "short") label();
      else if (got === "not kept") b.textContent = "This phone isn't keeping anything just now.";
      else if (mine) b.textContent = "On your feet";
      else label();
    };
    word.append(b);
  }
}
label();
const ray = new THREE.Raycaster(), at = new THREE.Vector2();
r.domElement.addEventListener("pointerdown", (e) => {
  at.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(at, cam);
  const hit = ray.intersectObjects(wall.hits)[0];
  if (hit) putOn(tapped(on, hit.object.userData["box"] as number));
});
step(0, true);
for (let i = 0; i < 60; i++) step(1 / 60);
await roomShaders(r, scene, cam, false);
cover.gone();
const mirroring = roomShaders(r, scene, cam, true).then(() => {
  mirrorReady = true;
  showMirror();
});
let before = performance.now();
/** For looks without a hand: `n` pictures on, then drawn once. */
const draw = () => {
  wall.light(on, was === on ? 1 : Math.min(1, since / 0.25));
  r.render(scene, cam);
  said = `${r.info.render.calls} draws ${r.info.render.triangles}`;
};
Object.assign(window, { SHOE: { tap: putOn, on: () => on, does: () => last, draws: () => said, go: (secs: number) => { for (let i = 0; i < secs * 60; i++) step(1 / 60); draw(); } } });
stats["ready"] = Math.round(performance.now() - started);
if (!q.has("keep")) r.setAnimationLoop(() => {
  const now = performance.now();
  step(Math.min(0.05, (now - before) / 1000));
  before = now;
  draw();
});
else draw();

return () => {
  off.abort();
  r.setAnimationLoop(null);
  shell.remove();
  // (What holds the room after he has left goes first: the test handle, and the full-size pictures, kept alive by it.)
  delete (window as { SHOE?: unknown }).SHOE;
  // (Not before the mirror's shaders are in: thrown away under them, the asking breaks.)
  void mirroring.finally(() => {
    for (const t of things) t.dispose();
    things = [];
    man.dispose();
    keeper.gone();
    env.dispose();
    r.dispose();
    r.forceContextLoss();
    forget();
    // (A lost picture's canvas and the pairs' pictures keep their full size for as long as anything points at them.)
    for (const c of [r.domElement, art]) c.width = c.height = 1;
  });
};
}
