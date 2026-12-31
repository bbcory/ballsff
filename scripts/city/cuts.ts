/**
 * City · FRESH CUTS inside (city/three-insides.md, job 5): you in the middle chair, the camera looking at your face in the wide mirror with the back
 * of your head near; eight cuts and four beards, one tap, the barber steps in, the cape snaps, a second of clippers, and it is on your head. Drag
 * to spin the chair. A trial page, nothing in the app: bun scripts/city/corner-serve.ts, then /cuts.html. ?still=1: no waiting (for pictures).
 * The mirror is not drawn twice: everything in the room is built a second time behind the glass, turned round.
 */
import { OUT, OUT_CSS } from "./out";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CHIN, CUTS, SAYS } from "./cuts-data";
import { type Outfit, piecesOf } from "@/components/park/clothes/wear";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";
import { keepOutfit, myOutfit } from "@/components/park/clothes/mine";
import { dressRoom, leatherSeat } from "./cuts-room";
import { alive, loadFull, person, wardrobe } from "./full";
import { forgetful, roomCover, roomShaders } from "./room-ready";
import { roomSound } from "@/components/rebuild/gameday/audio/rooms";
import { type FullPerson, wear } from "./people";
import { MORE } from "./crowd-full";
import { CutsTale, soap } from "./cuts-tale";
import { cutsTv } from "./cuts-tv";
import type { TaleShow } from "@/lib/career/tale/engine";

const CSS = `#room{position:absolute;inset:0;overflow:hidden;background:#1b120f;font:600 14px system-ui,sans-serif;color:#fff;touch-action:none}
  canvas{position:absolute;inset:0;width:100%;height:100%}
  #say{position:absolute;left:50%;top:10px;transform:translateX(-50%);max-width:min(90vw,520px);background:#fff8ec;color:#20242c;border-radius:16px;padding:8px 14px;text-align:center;transition:opacity .15s}#say:empty{display:none}
  #bar{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;gap:6px;padding:6px 6px max(6px,env(safe-area-inset-bottom));background:rgba(20,12,10,.72)}
  .row{display:flex;gap:6px;max-width:100%;overflow-x:auto}
  button{font:inherit;color:#20242c;background:#f3e6cc;border:3px solid transparent;border-radius:12px;padding:0;min-width:56px;min-height:48px;cursor:pointer}
  button canvas{position:static;display:block;width:56px;height:56px;border-radius:8px;opacity:.55;transition:opacity .35s}
  button canvas.there{opacity:1}
  button span{display:block;font-size:10px;padding:1px 2px 2px;white-space:nowrap}
  button[aria-pressed="true"]{border-color:#e8735a;background:#fff}
  #beards button{padding:4px 10px;min-height:44px}
  
  @media (orientation:landscape){#say{left:auto;right:10px;transform:none;max-width:240px}button canvas{width:48px;height:48px}button{min-width:48px}}`;
/**
 * The haircut pictures of the last visit: small drawings, and good again as long as he looks and dresses the same. Made anew each time, eight
 * heads were built and thrown away at every visit, the most of all that was left lying in memory.
 */
let shelf: { of: string; made: HTMLCanvasElement[] } | null = null;
/** He stands at the door: what only the chair needs (him at his finest) is asked for now, not once he has tapped. */
export const cutsAhead = (wear: Outfit): void => void loadFull([0], piecesOf(wear)).catch(() => undefined);
/**
 * The room, opened inside `host` (a page of its own: cuts-page.ts; from the street: corner.ts). It lives in a sealed box, so its looks touch
 * nothing outside. `out(me)`: he tapped Out, with what is on his head now, if that was changed. The answer closes the room again.
 * `tale`: a scene of his career that is told first (cuts-tale.ts), and what he answers; `soap`: the word is on the mirror from another day.
 * `own`: his own player, face and clothes; without it a plain one.
 */
export async function freshCuts(host: HTMLElement, out: (me?: { hair: string; beard: string }) => void, has: { hair?: string; beard?: string } = {}, more: { tale?: { show: TaleShow; said(pick: string): void } | null; soap?: boolean; own?: { look?: LookPatch | undefined; wear: Outfit } | undefined } = {}): Promise<() => void> {
const shell = document.createElement("div");
shell.style.cssText = "position:fixed;inset:0;z-index:30;background:#1b120f;font:600 14px system-ui,sans-serif;color:#fff;touch-action:none";
const sh = shell.attachShadow({ mode: "open" });
sh.innerHTML = `<style>${CSS}</style><div id="room"><canvas></canvas><div id="say" role="status"></div><button id="out" style="${OUT_CSS}">${OUT}</button><button id="putback" style="${OUT_CSS};left:calc(env(safe-area-inset-left) + 120px);display:none">Put it back</button><div id="bar"><div class="row" id="cuts" role="group" aria-label="Cuts"></div><div class="row" id="beards" role="group" aria-label="Beards"></div></div></div>`;
host.append(shell);
const cover = roomCover(sh.getElementById("room")!);
const off = new AbortController();
let left = false;

const still = new URLSearchParams(location.search).has("still");
const stillWas = (globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL;
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;

const [CORAL, CREAM, TEAL, INK, WHITE, WOOD, NAVY] = ["#e8735a", "#f3e6cc", "#1f8f95", "#20242c", "#f4f4f0", "#8a5a3c", "#27324f"];
const me = { hair: "curls", beard: "none", ...has };
/** Something was cut in here: until then he has the head he came with. */
let cut = !!has.hair;
const his = more.own?.look?.hero;
/** `as`: with that cut instead, for its picture. */
const you = (as?: string): FullPerson => {
  const plain = plainYou(as), hero = plain.look.hero!, cut_ = cut || !!as;
  if (!more.own || !his) return plain;
  const bare = { ...more.own.wear, hat: "none" as const };
  return { ...plain, look: { ...more.own.look, hero: { ...his, hair: cut_ ? { ...hero.hair, color: his.hair?.color ?? "#1d1512" } : his.hair, beard: cut_ ? { ...hero.beard, color: his.hair?.color ?? "#1d1512" } : his.beard } } as FullPerson["look"], day: bare, night: bare };
};
const plainYou = (as = me.hair): FullPerson => ({
  id: "cuts-you", name: "You", age: 20, doing: "In the chair", story: "", size: 0.95,
  look: { skin: "#8d5a3c", hero: { head: "g", face: {}, frame: "natural", hair: { style: CUTS.find((c) => c.id === as)!.style, color: "#1d1512" }, beard: { style: CHIN.find((c) => c.id === me.beard)!.style, color: "#1d1512" }, brow: { style: 11, color: "#1d1512" }, eye: "#2a1509" } },
  // (What you walk the street in, not a shirt of the room's own.)
  // (The cap comes off in the chair, or nobody sees the haircut.)
  day: { ...myOutfit(), hat: "none" }, night: { ...myOutfit(), hat: "none" },
  pose: "b_sit", pack: "nba-offball", holds: null,
});
const others = (id: string, size: number, skin: string, head: string, hair: [string, string], beard: [string, string], face: Record<string, number>, top: string, low: string, pose: string, big = 1): FullPerson => {
  const day = wear(["polo", top, CREAM], ["track", low, CREAM], ["runner", WHITE, TEAL, WHITE], ["none", top, CREAM]);
  return { id, name: id, age: 40, doing: "", story: "", size, look: { skin, hero: { head, face, frame: "soft", hair: { style: hair[0], color: hair[1] }, beard: { style: beard[0], color: beard[1] } } }, day, night: day, pose, ...(pose === "b_sit" ? { pack: "nba-offball" as const } : {}), holds: null, head: big };
};
// The barber, and the two regulars: the same men one sees from the street through the window (crowd-full.ts). Chair two is always
// for him, chair three never is.
const seen = (id: string, as: string): FullPerson => {
  // (Not the way they are posed for the window: in here they move.)
  const { reach: _r, tilt: _t, ...p } = MORE.find((m) => m.id === id)!;
  return { ...p, id: as };
};
const [BARBER, TWO, OLD] = [seen("city-barber", "barber"), seen("city-chair1", "two"), seen("city-chair3", "three")];
const tale = more.tale ?? null;
const KID = others("kid", 0.62, "#a87450", "q", ["sponge", "#241812"], ["none", "#241812"], { eyes: 0.4, brow: -0.6 }, "#f0b84a", TEAL, "b_sit", 1.22);
// (Only what these four have on, and only the build they are drawn in: a phone asks for a twentieth of everything.)
const wears = [you(), BARBER, OLD, TWO, KID].map((p) => p.day);
const loading = loadFull([1], [...new Set(wears.flatMap(piecesOf))]);
// (He himself at his finest is four megabytes: he sits there as the others do until they have come, and is swapped then.)
let fine = false;
const finest = loadFull([0], piecesOf(wears[0]!)).then(() => void (fine = true));
finest.catch(() => undefined);
/** Their paint has only what these five wear in it, not everything there is: ready in a part of the time. */
const made = <T>(f: () => T): T => {
  const was = wardrobe.who;
  wardrobe.who = wears;
  try {
    return f();
  } finally {
    wardrobe.who = was;
  }
};

const mat = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...more });
const box = (to: THREE.Object3D, size: [number, number, number], at: [number, number, number], color: string, more?: THREE.MeshStandardMaterialParameters) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat(color, more));
  m.position.set(...at);
  m.castShadow = m.receiveShadow = true;
  to.add(m);
  return m;
};
const rod = (to: THREE.Object3D, r: number, h: number, at: [number, number, number], color: string, more?: THREE.MeshStandardMaterialParameters) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), mat(color, more));
  m.position.set(...at);
  m.castShadow = true;
  to.add(m);
  return m;
};
const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const Z = 2.3;
/** Everything that is in the room. Called twice: the room, and the room in the glass. */
function room() {
  const g = new THREE.Group();
  // Checkered floor.
  const tiles = paint(128, 128, (x) => { x.fillStyle = CREAM; x.fillRect(0, 0, 128, 128); x.fillStyle = "#3a2a26"; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(11, 5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 6;
  floor.receiveShadow = true;
  g.add(floor);
  // The wall across from the mirror (seen in it): a window on the street, the pole turning in it, the door.
  box(g, [26, 12, 0.3], [0, 6, 12], "#c9785c");
  const street = paint(512, 256, (x) => {
    const sky = x.createLinearGradient(0, 0, 0, 150); sky.addColorStop(0, "#8fd0cc"); sky.addColorStop(1, "#f6e2c0"); x.fillStyle = sky; x.fillRect(0, 0, 512, 256);
    for (const [px, w, h, c] of [[20, 90, 120, "#e8735a"], [120, 70, 90, "#f3e6cc"], [200, 110, 140, "#a5533c"], [330, 80, 100, "#1f8f95"], [420, 80, 130, "#d8c39a"]] as const) { x.fillStyle = c; x.fillRect(px, 190 - h, w, h); x.fillStyle = "#20242c55"; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) x.fillRect(px + 12 + i * (w / 3.4), 200 - h + j * 26, 10, 14); }
    x.fillStyle = "#6d6a66"; x.fillRect(0, 190, 512, 66); x.fillStyle = "#d8d2c4"; x.fillRect(0, 190, 512, 8);
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial({ map: street }));
  win.position.set(-3, 5.6, 11.8);
  win.rotation.y = Math.PI;
  g.add(win);
  for (const dx of [-4, -1.3, 1.3, 4]) box(g, [0.16, 4.3, 0.2], [-3 + dx, 5.6, 11.75], WOOD);
  for (const dy of [-2, 2]) box(g, [8.2, 0.18, 0.2], [-3, 5.6 + dy, 11.75], WOOD);
  box(g, [3, 7.4, 0.2], [5.5, 3.7, 11.8], TEAL);
  box(g, [2.4, 3.4, 0.1], [5.5, 5.2, 11.68], "#cfe8ea");
  const stripes = paint(64, 128, (x) => { x.fillStyle = WHITE; x.fillRect(0, 0, 64, 128); for (let i = -2; i < 6; i++) { x.fillStyle = i % 2 ? "#c0392b" : "#24508f"; x.beginPath(); x.moveTo(0, i * 32); x.lineTo(64, i * 32 + 32); x.lineTo(64, i * 32 + 48); x.lineTo(0, i * 32 + 16); x.fill(); } });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.4, 20), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.4 }));
  pole.position.set(1.8, 5.6, 11.4);
  g.add(pole);
  for (const y of [4.3, 6.9]) rod(g, 0.42, 0.2, [1.8, y, 11.4], "#c9c6c0", { metalness: 0.6, roughness: 0.3 });
  // A radio on a shelf, and his posters.
  box(g, [2.2, 0.15, 0.7], [-9, 4.2, 11.5], WOOD);
  box(g, [1.5, 0.8, 0.5], [-9, 4.7, 11.5], NAVY);
  for (const x of [-0.35, 0.35]) rod(g, 0.22, 0.05, [-9 + x, 4.7, 11.22], CREAM).rotation.x = Math.PI / 2;
  // Three chairs; yours is the middle one and turns.
  const chair = (x: number) => {
    const c = new THREE.Group();
    c.position.set(x, 0, Z);
    rod(c, 0.75, 0.16, [0, 0.08, 0], "#9aa0a8", { metalness: 0.7, roughness: 0.3 });
    rod(c, 0.2, 1.5, [0, 0.8, 0], "#9aa0a8", { metalness: 0.7, roughness: 0.3 });
    g.add(c);
    return c;
  };
  const seats = [chair(-5.2), chair(0), chair(5.2)];
  // The waiting bench, by the wall.
  box(g, [4.2, 0.3, 1.2], [8.6, 1.5, 9.6], WOOD);
  for (const x of [6.8, 10.4]) box(g, [0.2, 1.5, 1], [x, 0.75, 9.6], INK);
  return { g, pole, seats };
}
// (One thing at a time, a picture between two: all in one go held the game 0.25 s at the door.)
const breathe = () => new Promise((ok) => setTimeout(ok, 0));
await breathe();
const r = new THREE.WebGLRenderer({ canvas: sh.querySelector("canvas") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: still });
r.debug.checkShaderErrors = false;
const forget = forgetful(r);
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
const scene = new THREE.Scene();
scene.background = new THREE.Color("#7a4438");
// (The maker of the surroundings is thrown away once they are made, as the street's is: it kept a second sheet as large, 6 MB on the graphics card.)
const maker = new THREE.PMREMGenerator(r);
scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture;
maker.dispose();
scene.environmentIntensity = 0.35;
await breathe();
const sun = new THREE.DirectionalLight("#fff0d6", 2.2);
sun.position.set(5, 12, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -6 });
sun.shadow.normalBias = 0.03;
scene.add(new THREE.HemisphereLight("#fff4e4", "#8a5a4a", 1.1), sun);
const real = room(), glass = room();
await breathe();
glass.g.scale.z = -1;
scene.add(real.g, glass.g);
// The mirrors' counter, the jar of blue water and its combs; the wall round them and what hangs on it: cuts-room.ts. In the room only
// (`front`: the story scene's camera looks past it from behind).
const front = new THREE.Group();
scene.add(front);
front.add(cutsTv());
box(front, [20, 0.25, 1], [0, 2.3, 0.5], "#eee7da", { roughness: 0.3 });
rod(front, 0.22, 0.8, [-1.9, 2.85, 0.5], "#3aa6d0", { transparent: true, opacity: 0.75, roughness: 0.15 });
for (const [x, t] of [[-1.98, 0.15], [-1.84, -0.2], [-1.9, 0.02]] as const) box(front, [0.06, 0.9, 0.02], [x, 3.3, 0.5], INK).rotation.z = t;
rod(front, 0.14, 0.5, [1.7, 2.68, 0.5], WHITE);
rod(front, 0.12, 0.42, [2.05, 2.64, 0.45], CORAL);
const pane = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), new THREE.MeshBasicMaterial({ color: "#cfe8ea", transparent: true, opacity: 0.07, depthWrite: false }));
pane.position.set(0, 5.55, 0.01);
front.add(pane);

/** Somebody in the room and in the glass at once. */
function both(p: FullPerson, x: number, z: number, turn: number, y = 0, lives = false) {
  // (The one in the chair is looked at from arm's length: built the finest, curls and all.)
  const level = p.name === you().name && fine ? 0 : 1;
  const two = [real, glass].map((room) => {
    const o = made(() => (lives && room === real ? alive({ ...p, id: `cuts-${p.id}` }, false, level) : person(p, false, false, level)));
    o.ath.root.position.set(x, y, z);
    o.ath.root.rotation.y = turn;
    room.g.add(o.ath.root);
    return o;
  });
  return { two, seat: two[0]!.seat, gone: () => two.forEach((o) => (o.ath.root.removeFromParent(), o.gone())), at: (nx: number, nz: number, t: number) => two.forEach((o) => (o.ath.root.position.set(nx, y, nz), (o.ath.root.rotation.y = t))) };
}
// (The street's window has shown him the room: what is in it stands before those who sit in it are loaded.)
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
/** The pictures of the cuts: empty at first, drawn one by one once the door is open. Each is on its button and on the walls. */
const SIDE = 112;
const looks = JSON.stringify([more.own?.look ?? null, wears[0], me.beard]), kept = shelf?.of === looks ? shelf.made : null;
const pictures = CUTS.map((_, i) => {
  if (kept) {
    const t = new THREE.CanvasTexture(kept[i]!);
    t.colorSpace = THREE.SRGBColorSpace;
    return { c: kept[i]!, t };
  }
  const c = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE }), x = c.getContext("2d")!;
  x.fillStyle = CREAM;
  x.fillRect(0, 0, SIDE, SIDE);
  x.filter = "blur(5px)";
  x.fillStyle = "#d9c4a0";
  for (const [cy, rx, ry] of [[50, 24, 30], [118, 48, 32]] as const) (x.beginPath(), x.ellipse(SIDE / 2, cy, rx, ry, 0, 0, 7), x.fill());
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { c, t };
});
dressRoom(front, [real.g, glass.g], pictures.map((p) => p.t));
/** Every shader of what stands here by now: asked for while the next is being made, and waited for only at the end. */
const ask = () => void r.compile(scene, camera);
await breathe();
ask();
await loading;
// (A scene of his career looks at him up close from its first word on, and holds on to who sits there.)
if (tale || still) await Promise.race([finest.catch(() => undefined), new Promise((ok) => setTimeout(ok, 6000))]);
let spin = 0, want = 0;
const coarse = !fine;
let self = both({ ...you(), ...(tale ? { id: "you" } : {}) }, 0, Z, Math.PI, 0, !!tale);
const seatY = self.seat ?? 2.1;
for (const room of [real, glass]) (leatherSeat(room.seats[0]!, seatY), leatherSeat(room.seats[1]!, seatY), leatherSeat(room.seats[2]!, seatY), (room.seats[0]!.rotation.y = room.seats[2]!.rotation.y = Math.PI));
ask();
await breathe();
const barber = both(BARBER, -2.3, Z + 0.1, Math.PI * 0.75, 0, !!tale);
await breathe();
const old = both(OLD, -5.2, Z, Math.PI, 0, !!tale);
await breathe();
const two = both(TWO, 5.2, Z, Math.PI, 0, !!tale);
await breathe();
both(KID, 8.4, 9.6, Math.PI * 1.15, -0.1);
// The cape, his clippers, and what falls on the floor.
const cloth = () => {
  // Close at the neck, over the shoulders, and out over his knees.
  const g = new THREE.LatheGeometry(([[0.4, 1.42], [0.62, 1.3], [1.14, 0.96], [1.42, 0.4], [1.56, -0.3], [1.7, -1.2]] as const).map(([x, y]) => new THREE.Vector2(x, y)), 36);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [y, a] = [p.getY(i), Math.atan2(p.getX(i), p.getZ(i))], low = Math.min(1, Math.max(0, (1.2 - y) / 1.4));
    p.setZ(i, p.getZ(i) * (1.1 + 0.5 * low) - 0.05 - 0.6 * low + Math.cos(a * 9) * 0.05 * low);
    p.setX(i, p.getX(i) * (1 + 0.03 * low * Math.sin(a * 9)));
  }
  g.computeVertexNormals();
  return g;
};
const CAPE = seatY + 0.68;
const capes = [real, glass].map((room) => {
  const c = new THREE.Mesh(cloth(), mat(CREAM, { side: THREE.DoubleSide, roughness: 0.55 }));
  c.position.set(0, CAPE, Z);
  c.visible = false;
  room.g.add(c);
  return c;
});
const tools = [real, glass].map((room) => {
  const t = box(room.g, [0.16, 0.42, 0.14], [1, 5, Z], INK, { roughness: 0.3 });
  t.visible = false;
  return t;
});
const flecks: THREE.Mesh[] = [];
const sweep = () => {
  for (let i = 0; i < 26; i++) {
    const [a, d] = [Math.random() * 6.28, 0.7 + Math.random() * 1.1];
    for (const room of [real, glass]) flecks.push(box(room.g, [0.12, 0.02, 0.05], [Math.cos(a) * d, 0.02, Z + Math.sin(a) * d], "#1d1512"));
  }
  while (flecks.length > 104) flecks.shift()!.removeFromParent();
};

const head = new THREE.Vector3();
const framed = () => {
  const [w, h] = [innerWidth, innerHeight];
  camera.aspect = w / h;
  self.two[0]!.ath.root.updateMatrixWorld(true);
  self.two[0]!.ath.headAnchor.getWorldPosition(head);
  const wide = w > h;
  camera.fov = wide ? 24 : 40;
  camera.position.set(wide ? 3.3 : 2.6, head.y + 1.3, Z + (wide ? 6.6 : 7.4));
  camera.lookAt(wide ? 0.1 : 0.2, head.y - (wide ? 0.55 : 1.5), -Z);
  camera.updateProjectionMatrix();
};
const size = () => (r.setSize(innerWidth, innerHeight, false), framed());

const say = sh.getElementById("say")!;
const speak = (t: string) => { say.textContent = t; say.style.opacity = t ? "1" : "0"; };
if (!tale) speak(SAYS.sit[Math.floor(Math.random() * SAYS.sit.length)]!);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, still ? 0 : ms));
let busy = false, said = 0, cutting = -1;
const walked = { x: -2.3 };
const stand = (to: number) => new Promise<void>((ok) => {
  const from = walked.x, t0 = performance.now(), for_ = still ? 1 : 260;
  const go = () => {
    const u = Math.min(1, (performance.now() - t0) / for_);
    walked.x = from + (to - from) * u * u * (3 - 2 * u);
    barber.at(walked.x, Z + 0.1, Math.PI * (walked.x > -1.6 ? 0.6 : 0.75));
    u < 1 ? requestAnimationFrame(go) : ok();
  };
  go();
});
/** He has sat for a cut on this visit: from then he leaves by "Keep it" or "Put it back". */
let fresh = false;
async function put(kind: "hair" | "beard", id: string) {
  if (busy || me[kind] === id) return;
  busy = true;
  me[kind] = id;
  cut = fresh = true;
  choose();
  press();
  speak("");
  await stand(-1.3);
  for (const c of capes) c.visible = true;
  roomSound("cape");
  cutting = performance.now();
  roomSound("clippers");
  await wait(1000);
  cutting = -1;
  self.gone();
  self = both(you(), 0, Z, Math.PI + spin);
  if (kind === "hair") (sweep(), roomSound("snips"));
  await wait(150);
  for (const c of capes) c.visible = false;
  await stand(-2.3);
  speak(SAYS.done[said++ % SAYS.done.length]!);
  busy = false;
}

/**
 * The poster: a head for each cut, taken once from the man himself, one at a time while he already sits there. In a corner of the picture,
 * before the room is drawn over it, so nobody sees it and the picture's size never changes. The lamp has a shadow of no strength: with it
 * they are painted by the very shaders the room has, and none is made for them.
 */
const poster = async () => {
  if (kept) return;
  // (From his finest, if that comes soon: at this size one hardly sees which. A slow line never leaves the buttons empty.)
  await Promise.race([finest.catch(() => undefined), wait(3000)]);
  if (left) return;
  const shot = new THREE.Scene();
  shot.background = new THREE.Color(CREAM);
  shot.environment = scene.environment;
  shot.environmentIntensity = scene.environmentIntensity; // (The room's own light, or his skin is paler in the pictures than on him.)
  const lamp = new THREE.DirectionalLight("#fff0d6", 2.2);
  lamp.position.set(5, 12, 7);
  lamp.castShadow = true;
  lamp.shadow.intensity = 0;
  lamp.shadow.mapSize.set(16, 16);
  shot.add(new THREE.HemisphereLight("#fff4e4", "#8a5a4a", 1.1), lamp);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
  for (const [i, c] of CUTS.entries()) {
    // (Never while he is being cut: that is a moment to look at.)
    do await wait(still ? 0 : 120);
    while (busy && !left);
    if (left) return;
    const o = made(() => person(you(c.id), false, false, fine ? 0 : 1));
    shot.add(o.ath.root);
    o.ath.root.updateMatrixWorld(true);
    const at = o.ath.headAnchor.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.75, 0));
    cam.position.set(at.x + 0.85, at.y + 0.15, at.z + 3.1);
    cam.lookAt(at);
    const k = SIDE / r.getPixelRatio();
    r.setScissorTest(true);
    r.setScissor(0, 0, k, k);
    r.setViewport(0, 0, k, k);
    r.render(shot, cam);
    const { c: to, t } = pictures[i]!, x = to.getContext("2d")!;
    x.filter = "none";
    x.drawImage(r.domElement, 0, r.domElement.height - SIDE, SIDE, SIDE, 0, 0, SIDE, SIDE);
    r.setScissorTest(false);
    r.setViewport(0, 0, innerWidth, innerHeight);
    r.render(scene, camera);
    to.className = "there";
    t.needsUpdate = true;
    shot.remove(o.ath.root);
    o.gone();
  }
  if (fine) shelf = { of: looks, made: pictures.map((p) => p.c) };
};
const row = (id: string, list: typeof CUTS, kind: "hair" | "beard", art?: readonly HTMLCanvasElement[]) => {
  const el = sh.getElementById(id)!;
  for (const [i, c] of list.entries()) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset["kind"] = kind;
    b.dataset["id"] = c.id;
    if (art) b.append(art[i]!, Object.assign(document.createElement("span"), { textContent: c.name }));
    else b.textContent = c.name;
    b.addEventListener("click", () => void put(kind, c.id));
    el.append(b);
  }
};
const press = () => sh.querySelectorAll<HTMLButtonElement>("#bar button").forEach((b) => b.setAttribute("aria-pressed", String((cut || !his) && me[b.dataset["kind"] as "hair" | "beard"] === b.dataset["id"])));
row("cuts", CUTS, "hair", pictures.map((p) => p.c));
row("beards", CHIN, "beard");
press();
/** After a cut: keep it, or leave with the head he sat down with. */
function choose(): void {
  sh.getElementById("out")!.textContent = "Keep it";
  sh.getElementById("putback")!.style.display = "";
}
let going = false;
sh.getElementById("putback")!.addEventListener("click", () => {
  if (going) return;
  going = true;
  out(undefined);
});
sh.getElementById("out")!.addEventListener("click", () => {
  if (going) return;
  // (Said only after a cut: anything said has him dressed anew on the street, which holds the game.)
  const leave = () => out(cut ? me : undefined);
  // After a cut the cap stays off, or nobody sees it: until he puts one on again himself.
  const worn = more.own?.wear ?? myOutfit();
  if (!fresh || worn.hat === "none") return leave();
  going = true;
  // (The street's own outfit, changed where it lies, and the one kept on the phone.)
  worn.hat = "none";
  keepOutfit({ ...myOutfit(), hat: "none" });
  speak("Cap's in your bag.");
  setTimeout(leave, 1200);
});

let drag: number | null = null;
r.domElement.addEventListener("pointerdown", (e) => (drag = e.clientX), { signal: off.signal });
addEventListener("pointerup", () => (drag = null), { signal: off.signal });
addEventListener("pointermove", (e) => { if (drag !== null) (want += ((e.clientX - drag) / innerWidth) * 6), (drag = e.clientX); }, { signal: off.signal });
addEventListener("resize", size, { signal: off.signal });
size();
if (more.soap) {
  const w = soap();
  w.to(1);
  front.add(w.mesh);
}
await roomShaders(r, scene, camera, false);
// (Everything goes up to the graphics chip under the cover, one of them after the other: all in the first picture, it stood still half a second.)
{
  // (Somebody is one step; of the room's own things a handful is.)
  const all = [...front.children, ...real.g.children, ...glass.g.children].filter((o) => o.visible), steps: THREE.Object3D[][] = [[]];
  for (const o of all) (o.children.length > 3 || steps.at(-1)!.length > 9 ? steps.push([o]) : steps.at(-1)!.push(o));
  for (const o of all) o.visible = false;
  r.setScissorTest(true);
  r.setScissor(0, 0, 2, 2);
  for (const some of steps) {
    for (const o of some) o.visible = true;
    r.render(scene, camera);
    await breathe();
    if (left) break;
  }
  for (const o of all) o.visible = true;
  r.setScissorTest(false);
}
// A scene of his career first: the room's own buttons come when it is over.
const own = [sh.getElementById("bar")!, sh.getElementById("out")!, sh.getElementById("putback")!];
const show = (on: boolean) => own.forEach((e) => ((e.style.opacity = on ? "1" : "0"), (e.style.pointerEvents = on ? "auto" : "none"), (e.style.visibility = on ? "" : "hidden"), (e.style.transition = on ? "opacity .4s" : "none")));
if (tale) show(false);
const told = tale ? new CutsTale({
  over: sh.getElementById("room")!, scene, camera, front: [front, glass.g], people: { you: self.two[0]!, barber: barber.two[0]!, two: two.two[0]!, three: old.two[0]! },
  barber: (x, z, turn) => (barber.at(x, z, turn), (walked.x = x)), clippers: tools[0]!, cape: (up) => capes.forEach((c) => ((c.visible = up > 0.02), c.scale.set(1, Math.max(0.02, up), 1), (c.position.y = 0.1 + (CAPE - 0.1) * up))), waits: () => void stand(-2.3), sound: roomSound, home: framed,
}, tale.show, tale.said) : null;
// (In the glass they do what they do in the room.)
const inGlass = told ? [self, barber, old, two].map((p) => () => p.two[0]!.ath.bones.forEach((b, i) => { const g = p.two[1]!.ath.bones[i]!; g.quaternion.copy(b.quaternion); g.position.copy(b.position); })) : [];
let mine = !told;
cover.gone();
/** Him at his finest, once that is there: made and got ready out of sight, then in his place. */
const finer = async () => {
  if (!coarse || tale) return;
  await finest;
  while (busy && !left) await wait(100);
  if (left) return;
  busy = true;
  const next = both(you(), 0, Z, Math.PI + spin), roots = next.two.map((o) => o.ath.root);
  for (const o of roots) o.visible = false;
  await r.compileAsync(scene, camera);
  for (const o of roots) o.visible = true;
  self.gone();
  self = next;
  busy = false;
};
if (still) await poster();
else {
  void finer().catch(() => (busy = false));
  void poster().catch(() => undefined);
}
let last = performance.now();
const frame = (now: number) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  spin += (want - spin) * Math.min(1, dt * 10);
  if (told && !mine) {
    told.step(dt);
    if (glass.g.visible) inGlass.forEach((f) => f());
    if (!told.on) ((mine = true), (want = spin = 0), show(true));
    r.render(scene, camera);
    if (!still && !left) requestAnimationFrame(frame);
    return;
  }
  self.at(0, Z, Math.PI + spin);
  for (const room of [real, glass]) (room.pole.rotation.y += dt * 1.6, (room.seats[1]!.rotation.y = Math.PI + spin));
  for (const c of capes) c.rotation.y = spin;
  for (const t of tools) {
    t.visible = cutting >= 0;
    if (cutting >= 0) t.position.set(-0.55 + Math.sin(now / 90) * 0.18, head.y + 0.25 + Math.sin(now / 37) * 0.04 + Math.sin(now / 210) * 0.25, Z + Math.cos(now / 160) * 0.2);
  }
  r.render(scene, camera);
  if (!still && !left) requestAnimationFrame(frame);
};
frame(last);
// (For pictures: put something on him, spin him, and draw.)
const hands = { put: async (k: "hair" | "beard", id: string) => (await put(k, id), size(), frame(performance.now())), spin: (a: number) => ((want = spin = a), frame(performance.now())) };
Object.assign(window, { cuts: hands, READY: true });

return () => {
  left = true;
  off.abort();
  // (They reach everything in here: left on the window, the closed room stayed in memory, some 70 MB, until the next visit.)
  const w = window as { cuts?: unknown };
  if (w.cuts === hands) delete w.cuts;
  (globalThis as { ARCADE_STILL?: boolean | undefined }).ARCADE_STILL = stillWas;
  r.dispose();
  r.forceContextLoss();
  forget();
  // (Whoever still holds one of these drawings, the graphics chip or the shelf, would hold every button beside it and with it the room.)
  r.domElement.remove();
  for (const p of pictures) (p.c.remove(), p.t.dispose());
  shell.remove();
};
}
