/**
 * The Card Room (Cards 3.0 preview): the Cards home as a real 3D room, shown
 * like a dollhouse with the ceiling off — the whole room fits on the screen at
 * once, nothing to turn or swipe. Tap anything and the camera moves in on that
 * corner and its panel opens; back pulls out again. Every inch is dressed:
 *
 *   Break table   (front)        today's pack on the felt mat under the lamp → Packs
 *   Trophy case   (back, middle) your best Player Cards on stands, your binder value → Collection
 *   Moment wall   (back, left)   the latest Moment drops, framed → Moments
 *   TV            (back, right)  the binder rankings, your level/points/rank above it → Rankings
 *   Pack shelf    (left wall)    every set's boxes and packs, your team pennants above → Packs store
 *   Desk + binder (right wall)   your Set Card binder open, the trades mailbox on the desk → Set Cards / Trades
 *   Today board   (right wall)   free pack, Moment drop, trades, streak in push-in letters → How it works
 *   Team posters  (right wall)   your favorite teams' posters; empty ones say "pick your team" → Sports preferences
 *
 * Personal: the framed jerseys, pennants, posters and fridge stickers are in
 * your favorite teams' colors (team-identity.ts), with your name on the jerseys.
 *
 * Built with three.js (already in the app for the body map): every object is
 * modelled in code, every surface painted in room-textures.ts, warm lamp light
 * with soft shadows, a lit case, string lights, picture lights, neon with bloom.
 * It only draws while something moves (glides, swipes, the neon and TV), at
 * most 30 frames a second when idle, and stops while the tab is hidden.
 *
 * Framework-free like break-table.ts: room-view.tsx mounts it and draws the
 * buttons over it. debug* hooks let a headless page render any view.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

import type { CardArtSpec, MomentArtSpec, PackArtSpec, SetCardArtSpec } from "@/lib/card-art";
import type { TeamIdentity } from "@/lib/team-identity";
import * as T from "./room-textures";

export type Station = "table" | "case" | "shelf" | "moments" | "tv" | "binder" | "board" | "teams";
export const STATIONS: Station[] = ["table", "case", "shelf", "moments", "tv", "binder", "board", "teams"];

export interface RoomData {
  /** The live set (pack art, mat stitching, rug). */
  set: { design: SetCardArtSpec["design"]; name: string; number: number; color: string };
  /** Other sets for the pack shelf. */
  shelf: Array<{ design: SetCardArtSpec["design"]; name: string; number: number; color: string }>;
  packReady: boolean;
  trades: number;
  liveDrops: number;
  /** Up to three Player Cards for the trophy case. */
  showcase: CardArtSpec[];
  /** Up to three Moments for the wall (live first). */
  moments: Array<{ spec: MomentArtSpec; live: boolean }>;
  /** Top of the binder rankings for the TV. */
  rankings: Array<{ rank: number; name: string; value: number }>;
  /** Nine Set Cards for the open binder page, and which are owned. */
  binder: { specs: SetCardArtSpec[]; owned: boolean[] };
  /** You: for the jerseys, the case plaque, the scoreboard and the board. */
  me: { name: string; level: number; points: number; streak: number; rank: number | null; binderValue: number | null; cards: number };
  /** Your favorite teams (decor). Empty → BB Sports colors and "pick your team" posters. */
  teams: TeamIdentity[];
}

export interface RoomOptions {
  onStation: (s: Station | null) => void;
  onReady?: () => void;
  reduced?: boolean;
}

interface View { pos: THREE.Vector3; look: THREE.Vector3; fov: number }

/** The room's footprint: back wall, side walls, the open front edge. */
const WALL_Z = -2.4, SIDE_X = 1.75, FRONT_Z = 1.15, WALL_H = 2.5;
/** The walls, floor and ceiling run on behind where you stand, so the edges of the screen are always room. */
const SHELL_Z = FRONT_Z + 4.2;
/**
 * What the overview must keep in frame: the neon and the tops of the back-wall frames, the pack
 * shelf (left wall), the desk (right wall), and the front of the table.
 */
const FIT_POINTS = [
  new THREE.Vector3(0, 2.36, WALL_Z), new THREE.Vector3(-1.55, 1.95, WALL_Z), new THREE.Vector3(1.55, 1.95, WALL_Z),
  new THREE.Vector3(-SIDE_X + 0.42, 1.85, -1.2), new THREE.Vector3(-SIDE_X + 0.42, 0.45, -1.2),
  new THREE.Vector3(SIDE_X - 0.62, 0.8, -1.25), new THREE.Vector3(SIDE_X - 0.62, 0.8, -0.65),
  new THREE.Vector3(-0.8, 0.7, 0.32), new THREE.Vector3(0.8, 0.7, 0.32),
];
/** Camera height in the overview: high up at the back of the room, just under the ceiling, looking in. */
const EYE_Y = 2.3;
const VIEWS: Record<Station, View> = {
  table: { pos: new THREE.Vector3(0, 2.05, 1.35), look: new THREE.Vector3(0, 0.78, -0.2), fov: 50 },
  case: { pos: new THREE.Vector3(0, 1.6, -0.35), look: new THREE.Vector3(0, 1.35, -2.3), fov: 50 },
  moments: { pos: new THREE.Vector3(-1.1, 1.65, -0.3), look: new THREE.Vector3(-1.3, 1.5, WALL_Z), fov: 50 },
  tv: { pos: new THREE.Vector3(1.1, 1.65, -0.35), look: new THREE.Vector3(1.3, 1.55, WALL_Z), fov: 50 },
  shelf: { pos: new THREE.Vector3(0.75, 1.45, -1.2), look: new THREE.Vector3(-SIDE_X, 1.0, -1.2), fov: 54 },
  binder: { pos: new THREE.Vector3(0.55, 1.7, -0.25), look: new THREE.Vector3(1.45, 0.82, -1.0), fov: 52 },
  board: { pos: new THREE.Vector3(0.0, 1.45, 0.4), look: new THREE.Vector3(SIDE_X, 1.4, 0.4), fov: 50 },
  teams: { pos: new THREE.Vector3(-0.9, 1.8, -1.2), look: new THREE.Vector3(SIDE_X, 1.85, -1.2), fov: 54 },
};
/** Where the camera sits while a pack is opened on the table: right over the mat. */
const OPENING_VIEW: View = { pos: new THREE.Vector3(0, 1.75, 1.55), look: new THREE.Vector3(0, 0.95, -1.4), fov: 52 };
export const STATION_LABEL: Record<Station, string> = { table: "Break table", case: "Trophy case", shelf: "Pack shelf", moments: "Moment wall", tv: "Rankings", binder: "Desk", board: "Today", teams: "Your teams" };

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

export class RoomHub {
  private root: HTMLElement;
  private opts: RoomOptions;
  private data: RoomData;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private scene = new THREE.Scene();
  private camera!: THREE.PerspectiveCamera;
  private w = 0;
  private h = 0;
  private raf = 0;
  private dead = false;
  private last = 0;
  private lastDraw = 0;
  private clock = 0;
  private station: Station | null = null;
  /** A pack or box is being opened on the table: the room dims and the overlay owns the screen. */
  private opening = false;
  private lights: Array<{ light: THREE.Light; base: number }> = [];
  /** Glowing things (string lights, screens, LED strips) and their normal brightness, so they can go dark. */
  private glows: Array<{ mat: THREE.MeshBasicMaterial; base: THREE.Color }> = [];
  private emissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
  private lightColors = new Map<THREE.Light, THREE.Color>();
  /** A flash of color through the dark room when a good card lands. */
  private flash = { v: 0, color: new THREE.Color(1, 1, 1) };
  /** How lit the neon sign is (it flickers out as the room goes dark). */
  private neonK = 1;
  /** How lit the screens and string lights are (they go first when the room dims). */
  private glowK = 1;
  private mood = { dim: 0, goal: 0, color: new THREE.Color(1, 1, 1), goalColor: new THREE.Color(1, 1, 1) };
  private moodLight: THREE.SpotLight | null = null;
  /** Things on the mat that make way when a pack is opened there. */
  private matProps: THREE.Object3D[] = [];
  private glide: { from: View; to: View; t0: number; d: number; arc: number; done?: (() => void) | undefined } | null = null;
  private viewNow: View = { pos: new THREE.Vector3(0, 3, 6), look: new THREE.Vector3(), fov: 45 };
  private pickables: THREE.Object3D[] = [];
  private anchors: Partial<Record<Station, THREE.Vector3>> = {};
  private labels: Partial<Record<Station, HTMLButtonElement>> = {};
  private textures: THREE.Texture[] = [];
  private animated: Array<(t: number) => void> = [];
  private drag: { id: number; x0: number; y0: number; moved: boolean } | null = null;
  private flag: THREE.Object3D | null = null;
  private packGlow: THREE.Mesh | null = null;
  private tvMat: THREE.MeshBasicMaterial | null = null;
  private boardTex: THREE.CanvasTexture | null = null;
  private scoreTex: THREE.CanvasTexture | null = null;
  private maxAniso = 4;
  private dirty = true;
  private contactTex: THREE.CanvasTexture | null = null;
  private contactWhite: THREE.CanvasTexture | null = null;

  constructor(root: HTMLElement, data: RoomData, opts: RoomOptions) {
    this.root = root; this.data = data; this.opts = opts;
    const r = root.getBoundingClientRect();
    this.w = Math.max(280, r.width); this.h = Math.max(380, r.height);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    renderer.setSize(this.w, this.h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none";
    root.appendChild(renderer.domElement);
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.camera = new THREE.PerspectiveCamera(62, this.w / this.h, 0.05, 30);

    const pm = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.18;
    pm.dispose();
    this.scene.background = new THREE.Color(0x050506);

    const target = new THREE.WebGLRenderTarget(this.w, this.h, { samples: 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    this.composer.setSize(this.w, this.h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(this.w / 2, this.h / 2), 0.26, 0.4, 0.96));
    this.composer.addPass(new OutputPass());

    this.build();
    this.applyView(this.homeView());
    this.buildLabels();
    const el = renderer.domElement;
    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointermove", this.onMove);
    el.addEventListener("pointerup", this.onUp);
    el.addEventListener("pointercancel", this.onUp);
    document.addEventListener("visibilitychange", this.onVis);
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ------------------------------------------------------------ helpers */

  private tex(paint: T.Paint, w: number, h: number, repeat?: [number, number]): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(T.canvasOf(w, h, paint));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.maxAniso;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    this.textures.push(t);
    return t;
  }
  private std(p: THREE.MeshStandardMaterialParameters) { return new THREE.MeshStandardMaterial(p); }
  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = this.scene, shadow: "cast" | "receive" | "both" | "none" = "both") {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow === "cast" || shadow === "both";
    m.receiveShadow = shadow === "receive" || shadow === "both";
    parent.add(m);
    return m;
  }
  /** Tag an object as part of a station so a tap on it walks there. */
  private pick(o: THREE.Object3D, s: Station) {
    o.traverse((c) => { c.userData["station"] = s; });
    this.pickables.push(o);
    // a slightly bigger invisible box around it, so a tap near the thing still counts
    o.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(o);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3()).addScalar(0.08), c = box.getCenter(new THREE.Vector3());
    const hb = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, 0.12), Math.max(size.y, 0.12), Math.max(size.z, 0.12)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    hb.position.copy(c); hb.userData["station"] = s;
    this.scene.add(hb); this.pickables.push(hb);
  }
  private radial(white: boolean) {
    const paint: T.Paint = (g, cw, ch) => { const gr = g.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2); gr.addColorStop(0, white ? "rgba(255,255,255,1)" : "rgba(0,0,0,1)"); gr.addColorStop(1, white ? "rgba(255,255,255,0)" : "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); };
    if (white) return this.contactWhite ?? (this.contactWhite = this.tex(paint, 64, 64));
    return this.contactTex ?? (this.contactTex = this.tex(paint, 64, 64));
  }
  /** A soft dark patch under an object, for contact shadow. */
  private contact(x: number, y: number, z: number, w: number, d: number, rotY = 0, strength = 0.55) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: this.radial(false), transparent: true, opacity: strength, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rotY; m.position.set(x, y + 0.003, z);
    this.scene.add(m);
  }
  /** A group placed against a wall: "back" faces +z, "left" faces +x, "right" faces −x. */
  private onWall(wall: "back" | "left" | "right", along: number, y: number, out = 0): THREE.Group {
    const g = new THREE.Group();
    if (wall === "back") g.position.set(along, y, WALL_Z + out);
    else if (wall === "left") { g.position.set(-SIDE_X + out, y, along); g.rotation.y = Math.PI / 2; }
    else { g.position.set(SIDE_X - out, y, along); g.rotation.y = -Math.PI / 2; }
    this.scene.add(g);
    return g;
  }
  private packSpec(s: RoomData["set"]): PackArtSpec { return { design: s.design, setName: s.name, setNumber: s.number, setColor: s.color, tagline: "", sport: "nfl", kind: "nfl_off" }; }
  private packMesh(spec: PackArtSpec, w: number, res = 300) {
    const foil = this.std({ color: 0xc9ced8, metalness: 0.9, roughness: 0.3 });
    const front = this.std({ map: this.tex(T.packFace(spec), res, Math.round(res * 1.6)), color: 0xbcbcbc, roughness: 0.5, metalness: 0.05 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, w * 1.6, w * 0.06), [foil, foil, foil, foil, front, foil]);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  /** A hobby box with the set's printed faces. */
  private boxMesh(spec: PackArtSpec, w: number, h: number, dpt: number) {
    const fr = this.std({ map: this.tex(T.boxFace(spec, "front"), 500, 320), roughness: 0.5 });
    const bk = this.std({ map: this.tex(T.boxFace(spec, "back"), 500, 320), roughness: 0.5 });
    const sd = this.std({ map: this.tex(T.boxFace(spec, "side"), 350, 320), roughness: 0.5 });
    const lid = this.std({ map: this.tex(T.boxFace(spec, "lid"), 500, 350), roughness: 0.5 });
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dpt), [sd, sd, lid, sd, fr, bk]);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  /** A picture frame with a painted picture and glass. */
  private framed(parent: THREE.Object3D, x: number, y: number, w: number, h: number, picture: THREE.Texture, frameColor = 0x15100b, depth = 0.04) {
    this.mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, depth), this.std({ color: frameColor, roughness: 0.38, metalness: 0.15 }), x, y, depth / 2, parent);
    this.mesh(new THREE.PlaneGeometry(w, h), this.std({ map: picture, roughness: 0.65 }), x, y, depth + 0.001, parent, "receive");
    this.mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.07, roughness: 0.02 }), x, y, depth + 0.004, parent, "none");
  }

  /* -------------------------------------------------------------- scene */

  private build() {
    const d = this.data;
    const S = this.scene;
    const walnutMat = this.std({ map: this.tex(T.walnut, 512, 512), roughness: 0.42 });
    const darkWood = this.std({ map: this.tex(T.walnut, 256, 256), color: 0x8a7a70, roughness: 0.5 });
    const brass = this.std({ color: 0xd9b45a, metalness: 1, roughness: 0.28 });
    const black = this.std({ color: 0x0c0c0e, roughness: 0.35, metalness: 0.2 });

    // The room: a plank floor, a rug, three walls (plaster over walnut wainscot) that run on behind you,
    // and a dark beamed ceiling, so you stand inside it and every edge of the screen is room.
    const depth = SHELL_Z - WALL_Z, cz = (SHELL_Z + WALL_Z) / 2;
    this.mesh(new THREE.BoxGeometry(SIDE_X * 2 + 0.24, 0.18, depth + 0.2), walnutMat, 0, -0.09, cz + 0.05, S, "receive");
    this.mesh(new THREE.BoxGeometry(SIDE_X * 2 + 0.28, 0.03, depth + 0.24), brass, 0, -0.165, cz + 0.05, S, "none");
    const floor = this.mesh(new THREE.PlaneGeometry(SIDE_X * 2, depth), this.std({ map: this.tex(T.planks, 1024, 1024, [1.8, 1.4 * depth / 3.55]), roughness: 0.6 }), 0, 0.001, cz, S, "receive");
    floor.rotation.x = -Math.PI / 2;
    const rug = this.mesh(new THREE.PlaneGeometry(2.3, 1.6), this.std({ map: this.tex(T.rug(d.set.color), 512, 384), roughness: 0.95 }), 0, 0.004, -0.2, S, "receive");
    rug.rotation.x = -Math.PI / 2;
    const plasterMat = this.std({ map: this.tex(T.plaster, 512, 512, [2.2, 1.1]), roughness: 0.92 });
    const wainMat = this.std({ map: this.tex(T.wainscot, 1024, 256, [1.5, 1]), roughness: 0.55 });
    const shellMat = this.std({ color: 0x17171b, roughness: 0.9 });
    const ceilMat = this.std({ color: 0x2a221d, roughness: 0.95 });
    const ceil = this.mesh(new THREE.PlaneGeometry(SIDE_X * 2, depth), ceilMat, 0, WALL_H, cz, S, "none"); ceil.rotation.x = Math.PI / 2;
    for (let z = WALL_Z + 0.9; z < SHELL_Z; z += 1.1) this.mesh(new THREE.BoxGeometry(SIDE_X * 2, 0.1, 0.14), darkWood, 0, WALL_H - 0.05, z, S, "none");
    // the light over the table: a brass-ringed can set into the ceiling
    const ring = this.mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 32), brass, 0, WALL_H - 0.004, -0.18, S, "none"); ring.rotation.x = Math.PI / 2;
    const bulb = this.mesh(new THREE.CircleGeometry(0.09, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.85), toneMapped: false }), 0, WALL_H - 0.006, -0.18, S, "none"); bulb.rotation.x = Math.PI / 2; bulb.userData["own"] = true;
    const capMat = this.std({ color: 0x3b2a1c, roughness: 0.6 });
    const T_W = 0.12;
    // back wall
    this.mesh(new THREE.BoxGeometry(SIDE_X * 2 + T_W * 2, WALL_H, T_W), shellMat, 0, WALL_H / 2, WALL_Z - T_W / 2, S, "receive");
    this.mesh(new THREE.BoxGeometry(SIDE_X * 2 + T_W * 2, 0.02, T_W + 0.02), capMat, 0, WALL_H + 0.01, WALL_Z - T_W / 2, S, "none");
    // side walls
    for (const sx of [-1, 1]) {
      this.mesh(new THREE.BoxGeometry(T_W, WALL_H, depth), shellMat, sx * (SIDE_X + T_W / 2), WALL_H / 2, cz, S, "receive");
      this.mesh(new THREE.BoxGeometry(T_W + 0.02, 0.02, depth), capMat, sx * (SIDE_X + T_W / 2), WALL_H + 0.01, cz, S, "none");
    }
    const faces: Array<[number, number, number, number]> = [[0, WALL_Z, 0, SIDE_X * 2], [-SIDE_X, cz, Math.PI / 2, depth], [SIDE_X, cz, -Math.PI / 2, depth]];
    for (const [x, z, ry, len] of faces) {
      const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.001);
      const up = this.mesh(new THREE.PlaneGeometry(len, WALL_H - 1.0), plasterMat, x + n.x, 1.0 + (WALL_H - 1.0) / 2, z + n.z, S, "receive"); up.rotation.y = ry;
      const lo = this.mesh(new THREE.PlaneGeometry(len, 1.0), wainMat, x + n.x * 2, 0.5, z + n.z * 2, S, "receive"); lo.rotation.y = ry;
      const rail = this.mesh(new THREE.BoxGeometry(len, 0.05, 0.04), walnutMat, x + n.x * 20, 1.0, z + n.z * 20, S, "receive"); rail.rotation.y = ry;
      const base = this.mesh(new THREE.BoxGeometry(len, 0.12, 0.03), darkWood, x + n.x * 15, 0.06, z + n.z * 15, S, "receive"); base.rotation.y = ry;
      const crown = this.mesh(new THREE.BoxGeometry(len, 0.07, 0.05), darkWood, x + n.x * 25, WALL_H - 0.035, z + n.z * 25, S, "none"); crown.rotation.y = ry;
    }

    // Light: a dim fill, the pendant over the table, washes down each wall.
    const hemi = new THREE.HemisphereLight(0x8090b0, 0x2a1a10, 0.55); S.add(hemi);
    const lamp = new THREE.SpotLight(0xffd2a0, 20, 7, 0.5, 0.6, 2);
    lamp.position.set(0, WALL_H - 0.02, -0.18); lamp.target.position.set(0, 0.78, -0.18); lamp.angle = 0.36; lamp.penumbra = 0.55;
    lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; lamp.shadow.radius = 4; lamp.shadow.camera.near = 0.3; lamp.shadow.camera.far = 4;
    S.add(lamp, lamp.target);
    const wash = (x: number, z: number, tx: number, ty: number, tz: number, power: number, angle = 0.7, color = 0xffe2bc) => {
      const s = new THREE.SpotLight(color, power, 5, angle, 0.85, 2);
      s.position.set(x, 2.55, z); s.target.position.set(tx, ty, tz);
      S.add(s, s.target);
    };
    wash(-1.2, -1.5, -1.3, 1.4, WALL_Z, 7, 0.55);
    wash(1.2, -1.5, 1.3, 1.4, WALL_Z, 4, 0.55);
    wash(0, -1.4, 0, 1.7, WALL_Z, 4, 0.7);
    wash(-0.9, -1.2, -SIDE_X, 1.2, -1.2, 9, 0.7);
    wash(0.9, -0.9, SIDE_X, 1.4, -0.8, 11, 0.85);
    wash(0.8, 0.5, SIDE_X, 1.3, 0.45, 6, 0.6);
    // the mood light: off normally; while a pack is opened it pours the finish's color onto the mat
    const mood = new THREE.SpotLight(0xffffff, 0, 6, 0.42, 0.7, 2);
    mood.position.set(0, 2.9, 0.3); mood.target.position.set(0, 0.78, -0.2);
    S.add(mood, mood.target);
    this.moodLight = mood;

    this.buildTable(walnutMat, brass);
    this.buildCase(walnutMat, brass);
    this.buildMoments(brass);
    this.buildTV(black, darkWood);
    this.buildShelf(walnutMat);
    this.buildDesk(walnutMat, brass, black);
    this.buildRightWall(black);
    this.buildDecor(brass, black);
  }

  private buildTable(wood: THREE.Material, brass: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(0, 0, -0.2); this.scene.add(g);
    this.mesh(new RoundedBoxGeometry(1.6, 0.07, 0.96, 4, 0.025), wood, 0, 0.745, 0, g);
    this.mesh(new THREE.BoxGeometry(1.42, 0.1, 0.8), wood, 0, 0.66, 0, g);
    for (const [x, z] of [[-0.69, -0.38], [0.69, -0.38], [-0.69, 0.38], [0.69, 0.38]] as const) this.mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.62, 16), wood, x, 0.31, z, g);
    const mat = this.mesh(new THREE.PlaneGeometry(1.14, 0.72), this.std({ map: this.tex(T.feltMat(d.set.color), 1024, 640), roughness: 0.95 }), 0, 0.782, 0.02, g, "receive");
    mat.rotation.x = -Math.PI / 2;
    // today's pack on the mat, glowing while the free pack is ready
    const spec = this.packSpec(d.set);
    const pack = this.packMesh(spec, 0.13, 500);
    pack.position.set(0.04, 0.789, 0.06); pack.rotation.set(-Math.PI / 2, 0, 0.35); g.add(pack); this.matProps.push(pack);
    this.pick(pack, "table");
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), new THREE.MeshBasicMaterial({ map: this.radial(true), color: new THREE.Color(d.set.color), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.rotation.x = -Math.PI / 2; glow.rotation.z = 0.35; glow.position.set(0.04, 0.784, 0.06); g.add(glow); this.matProps.push(glow);
    this.packGlow = glow; glow.userData["own"] = true;
    this.animated.push((t) => { if (this.packGlow) (this.packGlow.material as THREE.MeshBasicMaterial).opacity = this.data.packReady ? 0.16 + 0.1 * Math.sin(t * 2.4) : 0; });
    // a sealed box, a stack of top loaders, a few cards fanned out and a penny-sleeve pack
    const box = this.boxMesh(spec, 0.24, 0.155, 0.17);
    box.position.set(-0.52, 0.78 + 0.0775, -0.26); box.rotation.y = 0.25; g.add(box);
    this.pick(box, "table");
    const clear = new THREE.MeshPhysicalMaterial({ color: 0xdfefff, roughness: 0.05, transparent: true, opacity: 0.35 });
    for (let k = 0; k < 6; k += 1) { const tl = this.mesh(new THREE.BoxGeometry(0.075, 0.003, 0.1), clear, 0.55 + k * 0.002, 0.786 + k * 0.004, -0.26 + k * 0.003, g); tl.rotation.y = -0.2 + k * 0.05; }
    const fan = d.binder.specs.slice(0, 3);
    fan.forEach((cs, i) => {
      const face = this.std({ map: this.tex(T.binderCard(cs), 200, 280), roughness: 0.45 });
      const back = this.std({ color: 0x1b1d26, roughness: 0.6 });
      const c = this.mesh(new THREE.BoxGeometry(0.063, 0.0012, 0.088), [back, back, face, back, back, back], -0.38 + i * 0.03, 0.784 + i * 0.0013, 0.2 + i * 0.006, g, "receive");
      c.rotation.y = -0.5 + i * 0.25; this.matProps.push(c);
    });
    this.contact(0, 0.0, -0.2, 2.1, 1.4, 0, 0.6);
    // a stool tucked under the far side
    this.mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24), this.std({ map: this.tex(T.leather, 128, 128), roughness: 0.7 }), 0.35, 0.62, -0.85, this.scene);
    this.mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 12), this.std({ color: 0x1a1a1a, metalness: 0.7, roughness: 0.35 }), 0.35, 0.3, -0.85, this.scene);
    this.mesh(new THREE.TorusGeometry(0.13, 0.008, 6, 24), this.std({ color: 0x1a1a1a, metalness: 0.7, roughness: 0.35 }), 0.35, 0.25, -0.85, this.scene).rotation.x = Math.PI / 2;
    this.anchors.table = new THREE.Vector3(0, 0.82, 0.32);
  }

  private buildCase(wood: THREE.Material, brass: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(0, 0, WALL_Z + 0.2); this.scene.add(g);
    const W = 0.92, Hh = 1.2, D = 0.36, y0 = 0.8;
    this.mesh(new RoundedBoxGeometry(W + 0.06, 0.82, D + 0.04, 3, 0.012), wood, 0, 0.41, 0, g);
    const parts: Array<[number, number, number, number, number, number]> = [[-W / 2, y0 + Hh / 2, 0, 0.04, Hh, D], [W / 2, y0 + Hh / 2, 0, 0.04, Hh, D], [0, y0 + Hh + 0.03, 0, W + 0.06, 0.06, D + 0.02], [0, y0 + Hh / 2, -D / 2 + 0.01, W, Hh, 0.02]];
    for (const [x, y, z, bw, bh, bd] of parts) this.mesh(new THREE.BoxGeometry(bw, bh, bd), wood, x, y, z, g);
    // deep green velvet behind, so gold reads warm instead of glaring
    this.mesh(new THREE.PlaneGeometry(W - 0.04, Hh), this.std({ map: this.tex(T.leather, 128, 128), color: 0x2f5a44, roughness: 1 }), 0, y0 + Hh / 2, -D / 2 + 0.022, g, "receive");
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.05, envMapIntensity: 0.6 });
    const shelves = [y0 + 0.02, y0 + 0.43, y0 + 0.84];
    for (const y of shelves) this.mesh(new THREE.BoxGeometry(W - 0.04, 0.012, D - 0.04), glass, 0, y, 0, g, "receive");
    // soft warm strips tucked behind the front rail of each shelf
    const ledMat = this.std({ color: 0x221a10, emissive: 0xffcf8a, emissiveIntensity: 0.55 });
    for (const y of [y0 + 0.41, y0 + 0.82, y0 + Hh - 0.01]) this.mesh(new THREE.BoxGeometry(W - 0.08, 0.008, 0.012), ledMat, 0, y - 0.006, D / 2 - 0.035, g, "none");
    const led = new THREE.PointLight(0xffd9a8, 0.42, 1.3, 2); led.position.set(0, y0 + 0.7, 0.06); g.add(led);
    this.mesh(new THREE.PlaneGeometry(W - 0.02, Hh), glass, 0, y0 + Hh / 2, D / 2, g, "none").renderOrder = 2;
    // two glass doors: walnut stiles, a meeting rail, brass pulls; a crown on top; drawer lines on the base
    for (const x of [-W / 2 + 0.015, 0, W / 2 - 0.015]) this.mesh(new THREE.BoxGeometry(0.03, Hh, 0.02), wood, x, y0 + Hh / 2, D / 2 + 0.01, g);
    for (const y of [y0 + 0.015, y0 + Hh - 0.015]) this.mesh(new THREE.BoxGeometry(W, 0.03, 0.02), wood, 0, y, D / 2 + 0.01, g);
    for (const x of [-0.04, 0.04]) this.mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 8), brass, x, y0 + Hh / 2, D / 2 + 0.03, g, "none");
    this.mesh(new RoundedBoxGeometry(W + 0.12, 0.07, D + 0.1, 2, 0.015), wood, 0, y0 + Hh + 0.08, 0.02, g);
    for (const y of [0.3, 0.58]) this.mesh(new THREE.BoxGeometry(W - 0.06, 0.006, 0.006), this.std({ color: 0x120c07 }), 0, y, D / 2 + 0.022, g, "none");
    for (const x of [-0.22, 0.22]) this.mesh(new THREE.BoxGeometry(0.08, 0.012, 0.012), brass, x, 0.44, D / 2 + 0.03, g, "none");
    const gold = this.std({ color: 0xc9963a, metalness: 1, roughness: 0.38 });
    const silver = this.std({ color: 0xb9bdc6, metalness: 1, roughness: 0.36 });
    this.trophy(g, gold, -0.25, shelves[0]! + 0.006, 0.05, 0.9);
    const bb = this.mesh(new THREE.SphereGeometry(0.075, 32, 24), this.std({ map: this.tex(T.basketball, 512, 256), roughness: 0.75 }), 0.02, shelves[0]! + 0.09, 0.02, g); bb.rotation.set(0.3, 0.6, 0.1);
    this.mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 24), this.std({ color: 0x0a0a0a, roughness: 0.3 }), 0.02, shelves[0]! + 0.016, 0.02, g);
    const fb = this.mesh(new THREE.SphereGeometry(0.06, 32, 24), this.std({ map: this.tex(T.football, 512, 256), roughness: 0.55 }), 0.28, shelves[0]! + 0.075, 0.02, g); fb.scale.set(1.8, 1, 1); fb.rotation.set(0, -0.5, 0.25);
    const cards = d.showcase.slice(0, 3);
    for (let i = 0; i < 3; i += 1) {
      const x = (i - 1) * 0.27;
      const spec = cards[i];
      const face = this.std({ map: spec ? this.tex(T.playerCard(spec), 400, 560) : this.tex(T.emptyStand, 400, 560), roughness: 0.3, metalness: spec ? 0.15 : 0 });
      const edge = this.std({ color: 0xe9e6dd, roughness: 0.6 });
      const card = this.mesh(new THREE.BoxGeometry(0.16, 0.224, 0.004), [edge, edge, edge, edge, face, edge], x, shelves[1]! + 0.13, 0.03, g);
      card.rotation.x = -0.12;
      this.mesh(new THREE.BoxGeometry(0.18, 0.012, 0.06), new THREE.MeshPhysicalMaterial({ color: 0xdfefff, transparent: true, opacity: 0.35, roughness: 0.05 }), x, shelves[1]! + 0.012, 0.035, g, "none");
    }
    this.trophy(g, gold, 0, shelves[2]! + 0.006, 0, 1.3);
    this.trophy(g, silver, -0.28, shelves[2]! + 0.006, 0.02, 0.75);
    this.trophy(g, silver, 0.28, shelves[2]! + 0.006, 0.02, 0.75);
    // the brass plaque on the cabinet: whose collection, and what it's worth
    const plaque = this.tex(T.plaque(`${d.me.name}'s collection`, d.me.binderValue != null ? `Binder value ${d.me.binderValue.toLocaleString()} · ${d.me.cards.toLocaleString()} cards` : `${d.me.cards.toLocaleString()} cards`), 512, 128);
    this.mesh(new THREE.PlaneGeometry(0.56, 0.14), this.std({ map: plaque, metalness: 0.6, roughness: 0.4 }), 0, 0.68, D / 2 + 0.021, g, "none");
    this.pick(g, "case");
    // neon above, and a framed jersey either side in your teams' colors, with your name
    const neon = this.mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshBasicMaterial({ map: this.tex(T.sign("BB SPORTS", "#ff3b6b", true), 1024, 256), transparent: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, 2.24, WALL_Z + 0.03, this.scene, "none");
    neon.userData["own"] = true;
    this.animated.push((t) => {
      const k = this.neonK;
      // a fluorescent buzz while it's going out: it stutters on and off before it dies
      const dying = k > 0.04 && k < 0.96;
      const flick = dying ? (Math.sin(t * 47) + Math.sin(t * 13.3) > 0.4 ? 1 : 0.15) : Math.sin(t * 31) > 0.985 ? 0.6 : 1;
      const c = (neon.material as THREE.MeshBasicMaterial).color;
      c.setScalar(1.5 * flick * k);
      if (this.flash.v > 0.01) c.lerp(this.flash.color.clone().multiplyScalar(2.2), Math.min(1, this.flash.v) * 0.85);
    });
    const pink = new THREE.PointLight(0xff3b6b, 1.0, 2.0, 2); pink.position.set(0, 2.3, WALL_Z + 0.25); this.scene.add(pink);
    const num = String((d.me.name.length * 7 + 3) % 99 || 1);
    for (const side of [-1, 1] as const) {
      const team = d.teams[side < 0 ? 0 : 1] ?? d.teams[0] ?? null;
      const fg = this.onWall("back", side * 0.72, 1.6);
      this.framed(fg, 0, 0, 0.38, 0.5, this.tex(T.teamJersey(team, d.me.name, num), 256, 340), 0x050505, 0.05);
      this.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 12), brass, 0, 0.36, 0.1, fg, "none").rotation.z = Math.PI / 2;
      this.mesh(new THREE.BoxGeometry(0.01, 0.01, 0.08), brass, 0, 0.36, 0.05, fg, "none");
      const glowSpot = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), new THREE.MeshBasicMaterial({ map: this.radial(true), color: 0xffd8a8, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
      glowSpot.position.set(0, 0.18, 0.056); fg.add(glowSpot);
      this.pick(fg, "teams");
    }
    this.contact(0, 0, WALL_Z + 0.2, 1.4, 0.7);
    this.anchors.case = new THREE.Vector3(0, 0.55, WALL_Z + 0.42);
  }

  private trophy(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, s: number) {
    const pts = [[0.0, 0], [0.06, 0], [0.06, 0.03], [0.045, 0.035], [0.045, 0.05], [0.02, 0.06], [0.012, 0.1], [0.012, 0.14], [0.03, 0.155], [0.035, 0.16], [0.05, 0.19], [0.07, 0.25], [0.078, 0.28], [0.072, 0.282], [0.064, 0.25], [0.045, 0.2], [0.0, 0.18]].map(([a, b]) => new THREE.Vector2(a! * s, b! * s));
    this.mesh(new THREE.BoxGeometry(0.12 * s, 0.03 * s, 0.12 * s), this.std({ color: 0x15100c, roughness: 0.35 }), x, y + 0.015 * s, z, parent);
    const cup = this.mesh(new THREE.LatheGeometry(pts, 40), mat, x, y + 0.03 * s, z, parent);
    for (const side of [-1, 1]) { const h = this.mesh(new THREE.TorusGeometry(0.03 * s, 0.006 * s, 8, 20, Math.PI * 1.2), mat, x + side * 0.075 * s, y + 0.27 * s, z, parent); h.rotation.z = side > 0 ? -Math.PI * 0.6 : Math.PI * 1.6; }
    return cup;
  }

  private buildMoments(brass: THREE.Material) {
    const d = this.data;
    const g = this.onWall("back", -1.3, 0);
    const frames: Array<[number, number, number]> = [[0, 1.42, 0.46], [-0.13, 1.92, 0.22], [0.13, 1.92, 0.22]];
    frames.forEach(([x, y, fw], i) => {
      const m = d.moments[i] ?? null;
      const fh = fw * 0.8;
      this.framed(g, x, y, fw, fh, this.tex(T.momentInFrame(m?.spec ?? null, m?.live ?? false), 700, 560), 0x1a120b);
      this.mesh(new THREE.BoxGeometry(fw * 0.42, 0.028, 0.006), brass, x, y - fh / 2 - 0.06, 0.003, g, "none");
    });
    // a small sign over the wall
    this.mesh(new THREE.PlaneGeometry(0.46, 0.08), this.std({ map: this.tex(T.sign("MOMENTS", "#e3b341"), 512, 90), roughness: 0.5 }), 0, 2.22, 0.01, g, "none");
    this.pick(g, "moments");
    this.anchors.moments = new THREE.Vector3(-1.3, 1.08, WALL_Z + 0.1);
  }

  private buildTV(black: THREE.Material, wood: THREE.Material) {
    const d = this.data;
    const g = this.onWall("back", 1.3, 0);
    this.mesh(new RoundedBoxGeometry(0.74, 0.44, 0.045, 3, 0.01), black, 0, 1.5, 0.06, g);
    const scr = new THREE.MeshBasicMaterial({ map: this.tex(T.tvScreen(d.rankings, d.set.color, "TOP BINDERS", d.me.name), 1024, 576), toneMapped: false, color: new THREE.Color(0.85, 0.85, 0.85) });
    this.tvMat = scr;
    this.mesh(new THREE.PlaneGeometry(0.7, 0.394), scr, 0, 1.5, 0.084, g, "none");
    const tvLight = new THREE.PointLight(0x7aa0ff, 0.7, 2.2, 2); tvLight.position.set(0, 1.48, 0.5); g.add(tvLight); tvLight.userData["own"] = true;
    this.animated.push((t) => { tvLight.intensity = (0.6 + 0.15 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 11)) * this.glowK; });
    // the scoreboard over it: your level, points and rank
    this.scoreTex = this.tex(T.scoreboard(this.scoreCells(), d.set.color), 768, 192);
    this.mesh(new RoundedBoxGeometry(0.66, 0.17, 0.05, 2, 0.01), black, 0, 1.97, 0.04, g);
    this.mesh(new THREE.PlaneGeometry(0.63, 0.15), new THREE.MeshBasicMaterial({ map: this.scoreTex, toneMapped: false }), 0, 1.97, 0.066, g, "none");
    // console, game box, controller, two speakers
    this.mesh(new RoundedBoxGeometry(0.8, 0.46, 0.4, 3, 0.015), wood, 0, 0.23, 0.2, g);
    this.mesh(new THREE.BoxGeometry(0.26, 0.05, 0.2), black, -0.2, 0.485, 0.2, g);
    const pad = this.mesh(new RoundedBoxGeometry(0.14, 0.03, 0.08, 2, 0.012), black, 0.18, 0.475, 0.27, g); pad.rotation.y = 0.3;
    for (const x of [-0.3, 0.3]) { this.mesh(new RoundedBoxGeometry(0.1, 0.18, 0.1, 2, 0.01), black, x + (x < 0 ? -0.0 : 0), 0.55, 0.15, g); this.mesh(new THREE.CircleGeometry(0.03, 20), this.std({ color: 0x2a2a30, roughness: 0.8 }), x, 0.57, 0.201, g, "none"); }
    this.pick(g, "tv");
    this.contact(1.3, 0, WALL_Z + 0.22, 1.1, 0.6);
    this.anchors.tv = new THREE.Vector3(1.3, 1.18, WALL_Z + 0.12);
  }

  private scoreCells() { const m = this.data.me; return [{ label: "LEVEL", value: String(m.level) }, { label: "POINTS", value: m.points >= 100000 ? `${Math.round(m.points / 1000)}K` : m.points.toLocaleString() }, { label: "RANK", value: m.rank ? `#${m.rank}` : "--" }]; }

  private buildShelf(wood: THREE.Material) {
    const d = this.data;
    const g = this.onWall("left", -1.2, 0, 0.18);
    const W = 1.3, Hh = 1.9, D = 0.34;
    for (const x of [-W / 2, W / 2]) this.mesh(new THREE.BoxGeometry(0.04, Hh, D), wood, x, Hh / 2, 0, g);
    this.mesh(new THREE.BoxGeometry(W, Hh, 0.02), this.std({ color: 0x1b1612, roughness: 0.9 }), 0, Hh / 2, -D / 2, g);
    const levels = [0.08, 0.53, 0.98, 1.43, 1.88];
    for (const y of levels) this.mesh(new THREE.BoxGeometry(W, 0.03, D), wood, 0, y, 0, g);
    const sets = [d.set, ...d.shelf.filter((s) => s.design !== d.set.design)].slice(0, 6);
    sets.forEach((s, i) => {
      const box = this.boxMesh(this.packSpec(s), 0.4, 0.26, 0.29);
      box.position.set(i % 2 ? 0.3 : -0.3, levels[Math.floor(i / 2)]! + 0.015 + 0.135, 0.01);
      box.rotation.y = i % 2 ? -0.05 : 0.06;
      g.add(box);
    });
    sets.forEach((s, i) => {
      const p = this.packMesh(this.packSpec(s), 0.15);
      p.position.set(-0.52 + i * 0.208, levels[3]! + 0.015 + 0.12, 0.02); p.rotation.set(-0.08, (i - 2.5) * 0.04, i % 2 ? 0.03 : -0.03);
      g.add(p);
    });
    this.mesh(new THREE.PlaneGeometry(0.9, 0.2), this.std({ map: this.tex(T.sign("PACKS & BOXES", d.set.color), 512, 112), roughness: 0.5 }), 0, levels[4]! + 0.14, 0.0, g, "none");
    this.pick(g, "shelf");
    this.contact(-SIDE_X + 0.2, 0, -1.2, 0.6, 1.5);
    this.anchors.shelf = new THREE.Vector3(-SIDE_X + 0.45, 1.1, -1.2);
  }

  private buildDesk(wood: THREE.Material, brass: THREE.Material, black: THREE.Material) {
    const d = this.data;
    const g = this.onWall("right", -1.2, 0, 0.31);
    this.mesh(new RoundedBoxGeometry(1.3, 0.05, 0.62, 3, 0.012), wood, 0, 0.765, 0, g);
    for (const x of [-0.58, 0.58]) this.mesh(new THREE.BoxGeometry(0.06, 0.74, 0.56), wood, x, 0.37, 0, g);
    this.mesh(new THREE.BoxGeometry(1.1, 0.12, 0.02), wood, 0, 0.68, -0.27, g);
    // the binder, open
    const cover = this.std({ map: this.tex(T.leather, 256, 256), roughness: 0.7 });
    const bg = new THREE.Group(); bg.position.set(-0.05, 0.79, 0.06); bg.rotation.y = 0.1; g.add(bg);
    this.mesh(new RoundedBoxGeometry(0.31, 0.02, 0.4, 2, 0.008), cover, -0.165, 0, 0, bg);
    this.mesh(new RoundedBoxGeometry(0.31, 0.02, 0.4, 2, 0.008), cover, 0.165, 0, 0, bg);
    const page = this.std({ map: this.tex(T.binderPage(d.binder.specs, d.binder.owned), 560, 720), roughness: 0.35, metalness: 0.05 });
    for (const x of [-0.165, 0.165]) { const p = this.mesh(new THREE.PlaneGeometry(0.28, 0.37), page, x, 0.0115, 0, bg, "receive"); p.rotation.x = -Math.PI / 2; }
    for (const z of [-0.12, 0, 0.12]) { const ring = this.mesh(new THREE.TorusGeometry(0.018, 0.003, 8, 20, Math.PI), this.std({ color: 0xd8dde4, metalness: 1, roughness: 0.2 }), 0, 0.012, z, bg, "none"); ring.rotation.y = Math.PI / 2; }
    this.pick(bg, "binder");
    // desk lamp
    const lg = new THREE.Group(); lg.position.set(-0.52, 0.79, -0.18); g.add(lg);
    this.mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 24), brass, 0, 0.01, 0, lg);
    const arm = this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 8), brass, 0, 0.2, 0, lg); arm.rotation.z = -0.25;
    const head = this.mesh(new THREE.ConeGeometry(0.07, 0.11, 24, 1, true), this.std({ color: 0x15301f, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }), 0.08, 0.38, 0.04, lg, "none"); head.rotation.z = 0.9;
    const dl = new THREE.SpotLight(0xffd6a0, 1.1, 1.6, 0.8, 0.6, 2); dl.position.set(0.1, 0.36, 0.04); dl.target.position.set(0.45, 0, 0.22); lg.add(dl, dl.target);
    // the trades mailbox on the desk end; the flag is up when a trade is waiting
    const mb = new THREE.Group(); mb.position.set(0.5, 0.79, -0.05); g.add(mb);
    const body = this.std({ color: 0x23324f, metalness: 0.6, roughness: 0.35 });
    this.mesh(new THREE.BoxGeometry(0.24, 0.13, 0.16), body, 0, 0.065, 0, mb);
    const top = this.mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 24, 1, false, 0, Math.PI), body, 0, 0.13, 0, mb); top.rotation.z = Math.PI / 2; top.rotation.y = Math.PI / 2;
    this.mesh(new THREE.PlaneGeometry(0.15, 0.045), this.std({ map: this.tex(T.sign("TRADES", "#e3b341"), 256, 76), roughness: 0.5 }), 0, 0.07, 0.081, mb, "none");
    const flag = new THREE.Group(); flag.position.set(0.125, 0.06, 0); mb.add(flag);
    this.mesh(new THREE.BoxGeometry(0.008, 0.15, 0.015), brass, 0, 0.075, 0, flag, "none");
    this.mesh(new THREE.BoxGeometry(0.008, 0.045, 0.06), this.std({ color: 0xe5262e, roughness: 0.4, emissive: 0x400000 }), 0, 0.14, 0.03, flag, "none");
    this.flag = flag;
    this.setFlag(d.trades > 0);
    this.pick(mb, "binder");
    // a stack of team bags and a coffee mug
    for (let k = 0; k < 3; k += 1) { const p = this.mesh(new THREE.BoxGeometry(0.1, 0.006, 0.16), this.std({ color: (d.teams[k % Math.max(1, d.teams.length)]?.primary ?? ["#d04a1c", "#1f3f8f", "#2b2b30"][k]!), roughness: 0.4, metalness: 0.3 }), 0.25, 0.794 + k * 0.007, -0.16, g); p.rotation.y = 0.1 * k; }
    this.mesh(new THREE.CylinderGeometry(0.035, 0.032, 0.09, 20), this.std({ color: 0xf2efe6, roughness: 0.4 }), -0.3, 0.835, -0.14, g);
    // chair
    const chair = new THREE.Group(); chair.position.set(0.0, 0, 0.58); g.add(chair);
    this.mesh(new RoundedBoxGeometry(0.46, 0.08, 0.44, 2, 0.03), cover, 0, 0.48, 0, chair);
    this.mesh(new RoundedBoxGeometry(0.46, 0.52, 0.07, 2, 0.03), cover, 0, 0.77, 0.21, chair);
    this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12), black, 0, 0.23, 0, chair);
    this.mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 5), black, 0, 0.03, 0, chair);
    this.contact(SIDE_X - 0.31, 0, -1.2, 0.9, 1.5);
    this.anchors.binder = new THREE.Vector3(SIDE_X - 0.35, 0.86, -1.1);
  }

  /** Right wall: your team posters over the desk, the Today board, the mini fridge. */
  private buildRightWall(black: THREE.Material) {
    const d = this.data;
    const posters = this.onWall("right", -1.2, 1.88, 0.005);
    [-0.4, 0.4].forEach((x, i) => {
      const team = d.teams[i] ?? null;
      const t = this.tex(T.teamPoster(team, d.me.name), 400, 576);
      const p = this.mesh(new THREE.PlaneGeometry(0.46, 0.66), this.std({ map: t, roughness: 0.75 }), x, 0, 0.004, posters, "receive");
      p.rotation.z = i ? 0.02 : -0.015;
      // tape corners
      for (const [cx, cy] of [[-0.21, 0.31], [0.21, 0.31]] as const) { const tp = this.mesh(new THREE.PlaneGeometry(0.06, 0.02), this.std({ color: 0xe8e0c8, roughness: 0.8, transparent: true, opacity: 0.85 }), x + cx, cy, 0.006, posters, "none"); tp.rotation.z = cx < 0 ? 0.6 : -0.6; }
    });
    this.pick(posters, "teams");
    this.anchors.teams = new THREE.Vector3(SIDE_X - 0.05, 2.28, -1.2);
    // Today board
    const bg = this.onWall("right", 0.45, 1.45, 0.005);
    this.boardTex = this.tex(T.letterboard("Today", this.boardLines()), 512, 640);
    this.framed(bg, 0, 0, 0.52, 0.65, this.boardTex, 0x2a1d12, 0.03);
    this.pick(bg, "board");
    this.anchors.board = new THREE.Vector3(SIDE_X - 0.05, 1.08, 0.45);
    // mini fridge in the near corner, team magnets on the door
    const fr = this.onWall("right", 0.85, 0, 0.27);
    const shell = this.std({ color: 0x202227, metalness: 0.5, roughness: 0.4 });
    this.mesh(new RoundedBoxGeometry(0.5, 0.82, 0.5, 3, 0.03), shell, 0, 0.41, 0, fr);
    this.mesh(new THREE.PlaneGeometry(0.46, 0.76), this.std({ map: this.tex(T.fridgeDoor(d.teams), 300, 500), metalness: 0.3, roughness: 0.45 }), 0, 0.42, 0.252, fr, "none");
    // two cans on top
    for (const x of [-0.08, 0.06]) this.mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 20), this.std({ color: x < 0 ? 0xc8202a : d.set.color, metalness: 0.7, roughness: 0.3 }), x, 0.88, 0.02, fr);
    this.contact(SIDE_X - 0.27, 0, 0.85, 0.7, 0.7);
    void black;
  }

  /** The fun stuff: pennants, string lights, a ball bin, a floor lamp, a plant. */
  private buildDecor(brass: THREE.Material, black: THREE.Material) {
    const d = this.data;
    // pennants over the shelf on the left wall, one per favorite team (BB Sports when none)
    const pg = this.onWall("left", -1.2, 2.24, 0.01);
    const teams = d.teams.length ? d.teams.slice(0, 4) : [null, null];
    const n = teams.length;
    teams.forEach((team, i) => {
      const geo = new THREE.BufferGeometry();
      const L = 0.62, Hh = 0.24;
      geo.setAttribute("position", new THREE.Float32BufferAttribute([0, Hh / 2, 0, 0, -Hh / 2, 0, L, 0, 0], 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0.5], 2));
      geo.computeVertexNormals();
      const m = this.mesh(geo, this.std({ map: this.tex(T.pennant(team), 512, 200), roughness: 0.9, side: THREE.DoubleSide }), n === 1 ? -0.3 : -0.68 + i * (1.0 / (n - 1)), -(i % 2) * 0.05, 0.01, pg, "none");
      m.rotation.z = -0.12 - (i % 2) * 0.05;
    });
    this.pick(pg, "teams");
    // string lights along the top of the back wall
    const bulbs = new THREE.Group(); this.scene.add(bulbs);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i += 1) { const u = i / 40; const x = -1.65 + u * 3.3; const sag = Math.sin(u * Math.PI * 3) ** 2 * 0.09; pts.push(new THREE.Vector3(x, WALL_H - 0.12 - sag, WALL_Z + 0.06)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    this.mesh(new THREE.TubeGeometry(curve, 120, 0.003, 4, false), this.std({ color: 0x111111 }), 0, 0, 0, bulbs, "none");
    const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.9), toneMapped: false });
    for (let i = 1; i < 40; i += 2) { const p = curve.getPoint(i / 40); this.mesh(new THREE.SphereGeometry(0.014, 10, 8), bulbMat, p.x, p.y - 0.02, p.z + 0.005, bulbs, "none"); }
    // a ball bin on the left by the shelf
    const bin = new THREE.Group(); bin.position.set(-1.35, 0, 0.55); this.scene.add(bin);
    this.mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 24, 1, true), this.std({ color: 0x2b2b30, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide, wireframe: false }), 0, 0.21, 0, bin);
    const bTex = this.tex(T.basketball, 256, 128), fTex = this.tex(T.football, 256, 128);
    [[-0.08, 0.42, 0.04, "b"], [0.09, 0.44, -0.02, "f"], [0.0, 0.5, 0.08, "b"], [-0.05, 0.47, -0.1, "f"]].forEach(([x, y, z, k]) => {
      const ball = this.mesh(new THREE.SphereGeometry(k === "b" ? 0.11 : 0.085, 24, 18), this.std({ map: k === "b" ? bTex : fTex, roughness: 0.7 }), x as number, y as number, z as number, bin);
      if (k === "f") ball.scale.set(1.7, 1, 1);
      ball.rotation.set(Math.random(), Math.random(), Math.random());
    });
    this.contact(-1.35, 0, 0.55, 0.6, 0.6);
    // floor lamp in the front-left corner
    const fl = new THREE.Group(); fl.position.set(-1.5, 0, 0.98); this.scene.add(fl);
    this.mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.03, 24), black, 0, 0.015, 0, fl);
    this.mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 10), brass, 0, 0.76, 0, fl);
    this.mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.26, 24, 1, true), this.std({ color: 0xe8dcc0, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x6a4a20, emissiveIntensity: 0.6 }), 0, 1.58, 0, fl, "none");
    const flp = new THREE.PointLight(0xffd2a0, 1.6, 3, 2); flp.position.set(0, 1.55, 0); fl.add(flp);
    this.contact(-1.5, 0, 0.98, 0.5, 0.5);
    // a plant in the back-left corner
    const pl = new THREE.Group(); pl.position.set(-1.52, 0, -2.15); this.scene.add(pl);
    this.mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.32, 20), this.std({ color: 0xd9cfbd, roughness: 0.8 }), 0, 0.16, 0, pl);
    const leaf = this.std({ color: 0x2e5a34, roughness: 0.6, side: THREE.DoubleSide });
    for (let k = 0; k < 9; k += 1) { const a = (k / 9) * Math.PI * 2; const lf = this.mesh(new THREE.SphereGeometry(0.16, 10, 8), leaf, Math.cos(a) * 0.1, 0.55 + (k % 3) * 0.12, Math.sin(a) * 0.1, pl); lf.scale.set(0.35, 1, 0.12); lf.rotation.set(Math.cos(a) * 0.5, -a, Math.sin(a) * 0.5); }
    this.contact(-1.52, 0, -2.15, 0.5, 0.5);
  }

  private setFlag(up: boolean) { if (this.flag) this.flag.rotation.x = up ? 0 : -Math.PI / 2; }

  private boardLines(): string[] {
    const d = this.data;
    return [
      d.packReady ? "Free pack: ready" : "Free pack: opened",
      d.liveDrops ? `Moment drop: live (${d.liveDrops})` : "Moment drop: soon",
      d.trades ? `Trades: ${d.trades} waiting` : "Trades: none waiting",
      d.me.streak ? `Streak: ${d.me.streak} days` : "Streak: start today",
      d.me.rank ? `Binder rank: #${d.me.rank}` : "Binder rank: unranked",
    ];
  }

/* ------------------------------------------------------------- labels */

  private buildLabels() {
    for (const s of STATIONS) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", `Go to ${STATION_LABEL[s]}`);
      b.style.cssText = "position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:none;align-items:center;gap:6px;height:28px;padding:0 11px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:rgba(10,10,14,0.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;font:800 10.5px/1 var(--font-sans,system-ui);letter-spacing:0.07em;text-transform:uppercase;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.5);-webkit-tap-highlight-color:transparent;transition:opacity 180ms";
      const dot = document.createElement("span"); dot.style.cssText = "width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,0.5)";
      const text = document.createElement("span"); text.textContent = STATION_LABEL[s];
      b.append(dot, text);
      b.addEventListener("click", (e) => { e.stopPropagation(); this.go(s); });
      b.addEventListener("pointerdown", (e) => e.stopPropagation());
      this.root.appendChild(b);
      this.labels[s] = b;
    }
    this.refreshLabels();
  }

  private refreshLabels() {
    const d = this.data;
    const flagOn: Partial<Record<Station, string>> = {};
    if (d.packReady) flagOn.table = "Free pack ready";
    if (d.trades > 0) flagOn.binder = `Desk · ${d.trades} trade${d.trades === 1 ? "" : "s"}`;
    if (d.liveDrops > 0) flagOn.moments = "Moment live";
    if (!d.teams.length) flagOn.teams = "Pick your teams";
    for (const s of STATIONS) {
      const b = this.labels[s];
      if (!b) continue;
      const hot = flagOn[s];
      const [dot, text] = [b.children[0] as HTMLElement, b.children[1] as HTMLElement];
      text.textContent = hot ?? STATION_LABEL[s];
      dot.style.background = hot ? d.set.color : "rgba(255,255,255,0.5)";
      dot.className = hot ? "bb-pulse" : "";
      b.style.borderColor = hot ? d.set.color : "rgba(255,255,255,0.25)";
    }
    this.setFlag(d.trades > 0);
  }

  /** Labels sit on their objects in the overview; ones that would overlap are nudged apart. */
  private placeLabels() {
    const home = this.station === null && !this.glide && !this.opening;
    const v = new THREE.Vector3();
    const placed: Array<{ x: number; y: number; w: number }> = [];
    for (const s of STATIONS) {
      const b = this.labels[s];
      const a = this.anchors[s];
      if (!b || !a) continue;
      if (!home) { b.style.display = "none"; continue; }
      v.copy(a).project(this.camera);
      if (v.z >= 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.95) { b.style.display = "none"; continue; }
      b.style.display = "flex";
      const w = b.offsetWidth || 90;
      let x = ((v.x + 1) / 2) * this.w, y = ((1 - v.y) / 2) * this.h;
      x = Math.max(w / 2 + 6, Math.min(this.w - w / 2 - 6, x));
      for (let k = 0; k < 6; k += 1) {
        const hit = placed.find((p) => Math.abs(p.y - y) < 30 && Math.abs(p.x - x) < (p.w + w) / 2 + 4);
        if (!hit) break;
        y = hit.y + (y >= hit.y ? 32 : -32);
      }
      placed.push({ x, y, w });
      b.style.left = `${x}px`;
      b.style.top = `${y}px`;
    }
  }

  /* -------------------------------------------------------------- views */

  /**
   * The overview: standing at the back of the room at eye height, looking in — the back wall, the
   * case and the table all on screen, the side walls in perspective. Steps back (then widens the
   * lens) until it all fits, so it works on any phone shape.
   */
  private homeView(): View {
    const aspect = this.w / this.h;
    const cam = new THREE.PerspectiveCamera(58, aspect, 0.05, 40);
    const look = new THREE.Vector3();
    // aim so the things that must show are centered top to bottom, then step back until they all fit
    const aim = (z: number) => {
      let lo = Infinity, hi = -Infinity;
      for (const p of FIT_POINTS) { const a = Math.atan2(p.y - EYE_Y, z - p.z); lo = Math.min(lo, a); hi = Math.max(hi, a); }
      const pitch = (lo + hi) / 2;
      look.set(0, EYE_Y + Math.tan(pitch) * (z - WALL_Z), WALL_Z);
    };
    const fits = () => FIT_POINTS.every((c) => { const p = c.clone().project(cam); return Math.abs(p.x) <= 0.95 && Math.abs(p.y) <= 0.9 && p.z < 1; });
    let z = 1.6, fov = 58;
    for (let k = 0; k < 80; k += 1) {
      aim(z); cam.fov = fov; cam.position.set(0, EYE_Y, z); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      if (fits()) break;
      if (z < SHELL_Z - 0.5) z += 0.08; else fov += 1;
    }
    return { pos: new THREE.Vector3(0, EYE_Y, z), look: look.clone(), fov };
  }

  private applyView(v: View) {
    this.viewNow = { pos: v.pos.clone(), look: v.look.clone(), fov: v.fov };
    this.camera.position.copy(v.pos);
    // narrow phones get a wider lens on a station so the thing you walked to still fits
    this.camera.fov = v.fov * (this.station && this.w / this.h < 0.7 ? 1.12 : 1);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(v.look);
  }

  /** Move in on a station (or back out to the whole room with null). */
  go(s: Station | null) {
    if (this.dead || this.opening) return;
    if (s === this.station && !this.glide) { if (s) this.opts.onStation(s); return; }
    this.station = s;
    this.opts.onStation(null);
    this.moveTo(s ? VIEWS[s] : this.homeView(), () => { if (s) this.opts.onStation(s); });
  }

  back() { this.go(null); }

  private moveTo(to: View, done?: () => void) {
    const from: View = { pos: this.viewNow.pos.clone(), look: this.viewNow.look.clone(), fov: this.viewNow.fov };
    if (this.opts.reduced) { this.applyView(to); this.dirty = true; done?.(); return; }
    const dist = from.pos.distanceTo(to.pos);
    this.glide = { from, to: { pos: to.pos.clone(), look: to.look.clone(), fov: to.fov }, t0: this.clock, d: Math.min(1.0, 0.55 + dist * 0.1), arc: 0, done };
    this.dirty = true;
  }

  /**
   * A pack or box is about to be opened on the table: the camera comes down over the mat and the
   * room's lights go down, leaving the lamp on the mat. `on: false` brings everything back.
   */
  setOpening(on: boolean) {
    if (on === this.opening) return;
    this.opening = on;
    this.station = on ? "table" : null;
    for (const o of this.matProps) o.visible = !on;
    this.mood.goal = on ? 0.8 : 0;
    this.mood.goalColor.set(0xffffff);
    this.moveTo(on ? OPENING_VIEW : this.homeView());
    this.dirty = true;
  }

  /** How dark the room is (0 normal … 1 black except the mat) and the color the mat light takes. Driven by the opening. */
  setMood(dim: number, color?: string) {
    this.mood.goal = Math.max(0, Math.min(1, dim));
    if (color) this.mood.goalColor.set(color);
    this.dirty = true;
  }

  /** New data (badges, rankings) without rebuilding the room. */
  update(data: Partial<RoomData>) {
    Object.assign(this.data, data);
    const redraw = (t: THREE.Texture | null | undefined, paint: T.Paint) => { if (!t) return; const c = t.image as HTMLCanvasElement; const g = c.getContext("2d"); if (g) { g.clearRect(0, 0, c.width, c.height); paint(g, c.width, c.height); t.needsUpdate = true; } };
    if (data.rankings) redraw(this.tvMat?.map, T.tvScreen(this.data.rankings, this.data.set.color, "TOP BINDERS", this.data.me.name));
    redraw(this.boardTex, T.letterboard("Today", this.boardLines()));
    if (data.me) redraw(this.scoreTex, T.scoreboard(this.scoreCells(), this.data.set.color));
    this.refreshLabels();
    this.dirty = true;
  }

  /* -------------------------------------------------------------- clock */

  private frame = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    this.clock += dt;
    const moodMoving = Math.abs(this.mood.goal - this.mood.dim) > 0.002 || this.flash.v > 0.01;
    const moving = !!this.glide || moodMoving;
    // idle: 30 fps is plenty for the neon and the TV
    if (!moving && !this.dirty && now - this.lastDraw < 33) return;
    this.lastDraw = now;
    this.step(dt);
  };

  private step(dt: number) {
    const t = this.clock;
    if (this.glide) {
      const g = this.glide;
      const u = Math.min(1, (t - g.t0) / g.d), e = ease(u);
      const pos = g.from.pos.clone().lerp(g.to.pos, e);
      const look = g.from.look.clone().lerp(g.to.look, e);
      this.applyView({ pos, look, fov: g.from.fov + (g.to.fov - g.from.fov) * e });
      if (u >= 1) { this.glide = null; g.done?.(); }
    }
    this.applyMood(dt);
    for (const a of this.animated) a(t);
    this.composer.render(dt);
    this.placeLabels();
    this.dirty = false;
  }

  /**
   * Lights follow the mood, in stages, like someone walking round the room switching things off:
   * the string lights and screens go first, then the wall lights, then the neon stutters out, and
   * the lamp over the mat stays. Near full dark the mood light pours the card's color onto the mat,
   * and a good card landing sends a flash of its color through the whole room.
   */
  private applyMood(dt: number) {
    const m = this.mood;
    // going dark is slow enough to see each stage; coming back up is quicker
    const k = 1 - Math.pow(m.goal > m.dim ? 0.12 : 0.02, dt);
    m.dim += (m.goal - m.dim) * k;
    m.color.lerp(m.goalColor, 1 - Math.pow(0.01, dt));
    this.flash.v *= Math.pow(0.15, dt);
    if (this.flash.v < 0.005) this.flash.v = 0;
    if (!this.lights.length) this.collectGlows();
    const d = m.dim, h = Math.min(1, this.flash.v);
    const sm = (a: number, b: number) => { const u = Math.max(0, Math.min(1, (d - a) / (b - a))); return u * u * (3 - 2 * u); };
    const strings = 1 - sm(0.05, 0.42) * 0.9;
    const walls = 1 - sm(0.22, 0.68) * 0.985;
    this.neonK = 1 - sm(0.42, 0.78);
    this.glowK = strings;
    for (const { light, base } of this.lights) {
      const isLamp = (light as THREE.SpotLight).isSpotLight && light.castShadow;
      light.intensity = isLamp ? base * (1 - d * 0.3) : base * (walls + h * 0.9);
      const c0 = this.lightColors.get(light);
      if (c0) light.color.copy(c0).lerp(this.flash.color, h * 0.75);
    }
    for (const { mat, base } of this.glows) mat.color.copy(base).multiplyScalar(strings).lerp(this.flash.color.clone().multiplyScalar(1.8), h * 0.6);
    for (const { mat, base } of this.emissives) mat.emissiveIntensity = base * strings;
    this.scene.environmentIntensity = 0.18 * (0.02 + 0.98 * walls);
    if (this.moodLight) {
      this.moodLight.intensity = 150 * Math.max(0, d - 0.84) + 22 * h;
      this.moodLight.color.copy(m.color).lerp(this.flash.color, h);
    }
    this.renderer.toneMappingExposure = 1.05 - d * 0.2 + h * 0.15;
  }

  private collectGlows() {
    this.scene.traverse((o) => {
      const l = o as THREE.Light;
      if (l.isLight && l !== this.moodLight && !l.userData["own"]) { this.lights.push({ light: l, base: l.intensity }); this.lightColors.set(l, l.color.clone()); }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData["own"]) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        const b = mat as THREE.MeshBasicMaterial;
        // every unlit surface (screens, bulbs, picture-light glows) goes dark with the room
        if (b.isMeshBasicMaterial && !this.glows.some((g) => g.mat === b)) this.glows.push({ mat: b, base: b.color.clone() });
        const st = mat as THREE.MeshStandardMaterial;
        if (st.isMeshStandardMaterial && st.emissiveIntensity > 0 && st.emissive.getHex() !== 0 && !this.emissives.some((e) => e.mat === st)) this.emissives.push({ mat: st, base: st.emissiveIntensity });
      }
    });
  }

  /** A good card just landed: a flash of its color through the dark room (strength 1–3). */
  pulse(color: string, strength: number) {
    this.flash.color.set(color);
    this.flash.v = Math.min(1.2, 0.45 + strength * 0.25);
    this.dirty = true;
  }

  /* ------------------------------------------------------------ pointer */

  private onDown = (e: PointerEvent) => {
    if (this.opening) return;
    try { this.renderer.domElement.setPointerCapture(e.pointerId); } catch { /* ok */ }
    this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
  };
  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 10) d.moved = true;
  };
  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.moved) {
      // swipe down or sideways while zoomed in: back out to the room
      if (this.station && !this.glide) this.go(null);
      return;
    }
    const s = this.hit(e.clientX, e.clientY);
    if (s) this.go(s);
    else if (this.station) this.go(null);
  };

  private hit(cx: number, cy: number): Station | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.pickables, true);
    for (const h of hits) { const s = h.object.userData["station"] as Station | undefined; if (s) return s; }
    return null;
  }

  private onVis = () => { this.last = 0; this.dirty = true; };

  /** Fit to a new size. */
  resize() {
    const r = this.root.getBoundingClientRect();
    this.w = Math.max(280, r.width); this.h = Math.max(380, r.height);
    this.renderer.setSize(this.w, this.h); this.composer.setSize(this.w, this.h);
    this.camera.aspect = this.w / this.h;
    if (this.opening) this.applyView(OPENING_VIEW); else if (this.station === null) this.applyView(this.homeView()); else this.applyView(VIEWS[this.station]);
    this.dirty = true;
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown);
    el.removeEventListener("pointermove", this.onMove);
    el.removeEventListener("pointerup", this.onUp);
    el.removeEventListener("pointercancel", this.onUp);
    document.removeEventListener("visibilitychange", this.onVis);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    this.textures.forEach((t) => t.dispose());
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.root.textContent = "";
  }

  /* -------------------------------------------------------------- tests */

  /** Render one frame now at a given view (headless checks). */
  debugView(s: Station | null, opening = false, dim = 0, color?: string, hit = 0) {
    cancelAnimationFrame(this.raf); this.dead = true;
    this.station = s; this.glide = null; this.opening = opening;
    for (const o of this.matProps) o.visible = !opening;
    this.applyView(opening ? OPENING_VIEW : s ? VIEWS[s] : this.homeView());
    this.mood.goal = this.mood.dim = dim; if (color) { this.mood.goalColor.set(color); this.mood.color.set(color); this.flash.color.set(color); }
    this.flash.v = hit;
    this.applyMood(0);
    for (const a of this.animated) a(1.3);
    this.composer.render(0.016);
    this.placeLabels();
  }
}
