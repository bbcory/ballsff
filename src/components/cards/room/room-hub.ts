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
import { OPEN_FOV, OPEN_LOOK, OPEN_POS, type OpeningHost } from "./room-opening";

export type Station = "table" | "case" | "shelf" | "moments" | "tv" | "binder" | "laptop" | "teams";
export const STATIONS: Station[] = ["table", "case", "shelf", "moments", "tv", "binder", "laptop", "teams"];
/** Stations with no label in the overview (you tap the thing itself). */
const QUIET: Station[] = ["laptop", "teams"];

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
  /** The laptop on the desk: your fantasy matchup, or live scores. */
  laptop: T.LaptopInfo;
}

export interface RoomOptions {
  onStation: (s: Station | null) => void;
  onReady?: (() => void) | undefined;
  reduced?: boolean | undefined;
  /** Build in steps across frames so the screen never freezes (default). False builds in one go (headless renders). */
  staged?: boolean | undefined;
}

/** A slower phone: fewer pixels, less multisampling, smaller shadows. */
function lowEnd(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & { deviceMemory?: number };
  return (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 3;
}

interface View { pos: THREE.Vector3; look: THREE.Vector3; fov: number }

/** The room's footprint: back wall, side walls, ceiling height. The walls run on behind you to SHELL_Z. */
const WALL_Z = -2.4, SIDE_X = 2.4, WALL_H = 3.0, SHELL_Z = 4.4;
/** The break table, close in front of you, and where you sit at it. */
const TABLE_Z = 1.5;
const SEAT = new THREE.Vector3(0, 1.42, 2.95);
/** The two corner pieces, angled to face you: the pack shelf (back left) and the desk (back right). */
const SHELF_C = new THREE.Vector3(-1.78, 0, -1.78), DESK_C = new THREE.Vector3(1.75, 0, -1.75);
/** From the chair, these must be on screen left to right: the shelf, the Moments, the TV, the desk. */
const FIT_X = [new THREE.Vector3(-1.62, 1.0, -1.62), new THREE.Vector3(1.5, 0.85, -1.5), new THREE.Vector3(-1.45, 1.9, WALL_Z), new THREE.Vector3(1.68, 1.9, WALL_Z)];
/** …and the rafter banners must clear the top. */
const TOP_Y = WALL_H - 0.04;
const VIEWS: Record<Station, View> = {
  table: { pos: new THREE.Vector3(0, 1.9, 3.0), look: new THREE.Vector3(0, 0.45, -0.4), fov: 52 },
  case: { pos: new THREE.Vector3(0, 1.45, -0.5), look: new THREE.Vector3(0, 1.4, WALL_Z), fov: 50 },
  moments: { pos: new THREE.Vector3(-1.15, 1.62, -0.6), look: new THREE.Vector3(-1.25, 1.62, WALL_Z), fov: 50 },
  tv: { pos: new THREE.Vector3(1.3, 1.72, -0.6), look: new THREE.Vector3(1.32, 1.7, WALL_Z), fov: 50 },
  shelf: { pos: new THREE.Vector3(-0.2, 1.5, -0.2), look: new THREE.Vector3(-1.78, 1.12, -1.78), fov: 58 },
  binder: { pos: new THREE.Vector3(0.62, 1.78, -0.62), look: new THREE.Vector3(1.75, 0.85, -1.75), fov: 52 },
  laptop: { pos: new THREE.Vector3(1.38, 1.3, -1.1), look: new THREE.Vector3(1.92, 0.95, -1.64), fov: 44 },
  teams: { pos: new THREE.Vector3(1.4, 1.95, -0.9), look: new THREE.Vector3(1.95, 2.0, WALL_Z), fov: 50 },
};
/** Where the camera sits while a pack is opened on the table: leaning in over the mat (room-opening.ts owns it). */
const OPENING_VIEW: View = { pos: OPEN_POS.clone(), look: OPEN_LOOK.clone(), fov: OPEN_FOV };
export const STATION_LABEL: Record<Station, string> = { table: "Break table", case: "Trophy case", shelf: "Pack shelf", moments: "Moment wall", tv: "Rankings", binder: "Desk", laptop: "Your team", teams: "Your teams" };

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
  /** The 3D opening's per-frame step, while one runs. */
  private hooks = new Set<(dt: number) => void>();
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
  private laptopTex: THREE.CanvasTexture | null = null;
  /** The bobblehead on the desk nods when you come over. */
  private bob = { v: 0.4, head: null as THREE.Object3D | null };
  private scoreTex: THREE.CanvasTexture | null = null;
  private maxAniso = 4;
  private dirty = true;
  private built = false;
  private paused = false;
  private whenBuilt: Array<() => void> = [];
  /** The room fades in on its first drawn frame instead of popping in half-built. */
  private shown = false;
  private contactTex: THREE.CanvasTexture | null = null;
  private contactWhite: THREE.CanvasTexture | null = null;

  constructor(root: HTMLElement, data: RoomData, opts: RoomOptions) {
    this.root = root; this.data = data; this.opts = opts;
    const r = root.getBoundingClientRect();
    this.w = Math.max(280, r.width); this.h = Math.max(380, r.height);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer = renderer;
    const low = lowEnd();
    const pr = Math.min(low ? 1.4 : 1.75, window.devicePixelRatio || 1);
    renderer.setPixelRatio(pr);
    renderer.setSize(this.w, this.h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;opacity:0;transition:opacity 600ms ease";
    root.appendChild(renderer.domElement);
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.camera = new THREE.PerspectiveCamera(62, this.w / this.h, 0.05, 30);

    const pm = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.18;
    pm.dispose();
    this.scene.background = new THREE.Color(0x050506);

    const target = new THREE.WebGLRenderTarget(this.w, this.h, { samples: low ? 2 : 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(this.w, this.h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(this.w / 2, this.h / 2), 0.26, 0.4, 0.96));
    this.composer.addPass(new OutputPass());

    const steps = this.build();
    const finish = () => {
      if (this.dead) return;
      this.built = true;
      this.applyView(this.opening ? OPENING_VIEW : this.homeView());
      this.buildLabels();
      const el = renderer.domElement;
      el.addEventListener("pointerdown", this.onDown);
      el.addEventListener("pointermove", this.onMove);
      el.addEventListener("pointerup", this.onUp);
      el.addEventListener("pointercancel", this.onUp);
      document.addEventListener("visibilitychange", this.onVis);
      if (!this.paused) this.raf = requestAnimationFrame(this.frame);
      for (const fn of this.whenBuilt.splice(0)) fn();
    };
    if (opts.staged === false) { for (const st of steps) st(); finish(); }
    else {
      // one piece of the room per frame, so the screen keeps moving while it's built
      const next = (i: number) => {
        if (this.dead) return;
        const t0 = performance.now();
        while (i < steps.length && performance.now() - t0 < 12) { steps[i]!(); i += 1; }
        if (i < steps.length) requestAnimationFrame(() => next(i)); else finish();
      };
      requestAnimationFrame(() => next(0));
    }
  }

  /** Run once the room is fully built (now, if it already is). */
  onBuilt(fn: () => void) { if (this.built) fn(); else this.whenBuilt.push(fn); }

  /** Move the room into another element (the room is kept between screens; see room-cache.ts). */
  attach(root: HTMLElement, opts: RoomOptions) {
    this.root = root; this.opts = opts;
    root.appendChild(this.renderer.domElement);
    for (const b of Object.values(this.labels)) if (b) root.appendChild(b);
    this.paused = false;
    this.opening = false; this.station = null; this.glide = null;
    for (const o of this.matProps) o.visible = true;
    this.mood.goal = 0;
    this.resize();
    if (this.built) { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.frame); }
    if (this.shown) opts.onReady?.();
  }

  /** Take the room out of the page and stop drawing (it stays built, ready to attach again). */
  detach() {
    this.paused = true;
    cancelAnimationFrame(this.raf);
    this.renderer.domElement.remove();
    for (const b of Object.values(this.labels)) b?.remove();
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

  private build(): Array<() => void> {
    const d = this.data;
    const S = this.scene;
    const walnutMat = this.std({ map: this.tex(T.walnut, 512, 512), roughness: 0.42 });
    const darkWood = this.std({ map: this.tex(T.walnut, 256, 256), color: 0x8a7a70, roughness: 0.5 });
    const brass = this.std({ color: 0xd9b45a, metalness: 1, roughness: 0.28 });
    const black = this.std({ color: 0x0c0c0e, roughness: 0.35, metalness: 0.2 });

    const shell = () => {
    // The room: plank floor, a rug under the table, three walls (plaster over walnut wainscot) that run
    // on behind you, and a dark beamed ceiling. You sit at the break table looking in.
    const depth = SHELL_Z - WALL_Z, cz = (SHELL_Z + WALL_Z) / 2;
    const floor = this.mesh(new THREE.PlaneGeometry(SIDE_X * 2, depth), this.std({ map: this.tex(T.planks, 1024, 1024, [2.4, 2.4 * depth / 4.8]), roughness: 0.6 }), 0, 0.001, cz, S, "receive");
    floor.rotation.x = -Math.PI / 2;
    const rug = this.mesh(new THREE.PlaneGeometry(3.0, 2.1), this.std({ map: this.tex(T.rug(d.set.color), 512, 384), roughness: 0.95 }), 0, 0.004, TABLE_Z - 0.1, S, "receive");
    rug.rotation.x = -Math.PI / 2;
    const plasterMat = this.std({ map: this.tex(T.plaster, 512, 512, [3, 1.4]), roughness: 0.92 });
    const wainMat = this.std({ map: this.tex(T.wainscot, 1024, 256, [2, 1]), roughness: 0.55 });
    const ceilMat = this.std({ color: 0x2a221d, roughness: 0.95 });
    const ceil = this.mesh(new THREE.PlaneGeometry(SIDE_X * 2, depth), ceilMat, 0, WALL_H, cz, S, "none"); ceil.rotation.x = Math.PI / 2;
    for (let z = WALL_Z + 0.9; z < SHELL_Z; z += 1.1) this.mesh(new THREE.BoxGeometry(SIDE_X * 2, 0.12, 0.16), darkWood, 0, WALL_H - 0.06, z, S, "none");
    // the light over the table: a brass-ringed can set into the ceiling
    const ring = this.mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 32), brass, 0, WALL_H - 0.004, TABLE_Z, S, "none"); ring.rotation.x = Math.PI / 2;
    const bulb = this.mesh(new THREE.CircleGeometry(0.09, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.85), toneMapped: false }), 0, WALL_H - 0.006, TABLE_Z, S, "none"); bulb.rotation.x = Math.PI / 2; bulb.userData["own"] = true;
    const faces: Array<[number, number, number, number]> = [[0, WALL_Z, 0, SIDE_X * 2], [-SIDE_X, cz, Math.PI / 2, depth], [SIDE_X, cz, -Math.PI / 2, depth]];
    for (const [x, z, ry, len] of faces) {
      const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.001);
      const up = this.mesh(new THREE.PlaneGeometry(len, WALL_H - 1.0), plasterMat, x + n.x, 1.0 + (WALL_H - 1.0) / 2, z + n.z, S, "receive"); up.rotation.y = ry;
      const lo = this.mesh(new THREE.PlaneGeometry(len, 1.0), wainMat, x + n.x * 2, 0.5, z + n.z * 2, S, "receive"); lo.rotation.y = ry;
      const rail = this.mesh(new THREE.BoxGeometry(len, 0.05, 0.04), walnutMat, x + n.x * 20, 1.0, z + n.z * 20, S, "receive"); rail.rotation.y = ry;
      const base = this.mesh(new THREE.BoxGeometry(len, 0.12, 0.03), darkWood, x + n.x * 15, 0.06, z + n.z * 15, S, "receive"); base.rotation.y = ry;
      const crown = this.mesh(new THREE.BoxGeometry(len, 0.07, 0.05), darkWood, x + n.x * 25, WALL_H - 0.035, z + n.z * 25, S, "none"); crown.rotation.y = ry;
    }

    // Light: a dim fill, the can light over the table, washes on the back wall and the two corners.
    const hemi = new THREE.HemisphereLight(0x8090b0, 0x2a1a10, 0.55); S.add(hemi);
    const lamp = new THREE.SpotLight(0xffd2a0, 30, 7, 0.4, 0.55, 2);
    lamp.position.set(0, WALL_H - 0.02, TABLE_Z); lamp.target.position.set(0, 0.78, TABLE_Z);
    lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; lamp.shadow.radius = 4; lamp.shadow.camera.near = 0.5; lamp.shadow.camera.far = 4;
    S.add(lamp, lamp.target);
    const wash = (x: number, z: number, tx: number, ty: number, tz: number, power: number, angle = 0.7, color = 0xffe2bc) => {
      const s = new THREE.SpotLight(color, power, 6, angle, 0.85, 2);
      s.position.set(x, WALL_H - 0.1, z); s.target.position.set(tx, ty, tz);
      S.add(s, s.target);
    };
    wash(-1.2, -1.3, -1.25, 1.6, WALL_Z, 8, 0.5);
    wash(1.5, -1.3, 1.7, 1.7, WALL_Z, 7, 0.6);
    wash(0, -1.2, 0, 1.7, WALL_Z, 6, 0.6);
    wash(0, -0.3, 0, 2.65, WALL_Z, 7, 0.95);
    wash(-0.7, -0.7, SHELF_C.x, 1.1, SHELF_C.z, 12, 0.6);
    wash(0.7, -0.7, DESK_C.x, 0.9, DESK_C.z, 10, 0.6);
    wash(0, 0.6, 0, 0.4, -0.6, 5, 1.0);
    // the mood light: off normally; while a pack is opened it pours the finish's color onto the mat
    const mood = new THREE.SpotLight(0xffffff, 0, 6, 0.42, 0.7, 2);
    mood.position.set(0, WALL_H - 0.1, TABLE_Z + 0.5); mood.target.position.set(0, 0.78, TABLE_Z);
    S.add(mood, mood.target);
    this.moodLight = mood;

    };
    return [
      shell,
      () => this.buildTable(walnutMat, brass),
      () => this.buildCase(walnutMat, brass),
      () => this.buildMoments(brass),
      () => this.buildTV(black, darkWood),
      () => this.buildShelf(walnutMat),
      () => this.buildDesk(walnutMat, brass, black),
      () => this.buildPosters(),
      () => this.buildDecor(brass, black),
    ];
  }

  private buildTable(wood: THREE.Material, brass: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(0, 0, TABLE_Z); this.scene.add(g);
    this.mesh(new RoundedBoxGeometry(2.0, 0.07, 1.0, 4, 0.025), wood, 0, 0.745, 0, g);
    this.mesh(new THREE.BoxGeometry(1.84, 0.1, 0.86), wood, 0, 0.66, 0, g);
    for (const [x, z] of [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]] as const) this.mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.62, 16), wood, x, 0.31, z, g);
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
    // a few cards fanned on the mat
    const fan = d.binder.specs.slice(0, 3);
    const backMat = this.std({ color: 0x1b1d26, roughness: 0.6 });
    const cardFace = (cs: SetCardArtSpec) => this.std({ map: this.tex(T.binderCard(cs), 200, 280), roughness: 0.45 });
    fan.forEach((cs, i) => {
      const face = cardFace(cs);
      const c = this.mesh(new THREE.BoxGeometry(0.063, 0.0012, 0.088), [backMat, backMat, face, backMat, backMat, backMat], -0.38 + i * 0.03, 0.784 + i * 0.0013, 0.2 + i * 0.006, g, "receive");
      c.rotation.y = -0.5 + i * 0.25; this.matProps.push(c);
    });
    const clear = new THREE.MeshPhysicalMaterial({ color: 0xdfefff, roughness: 0.05, transparent: true, opacity: 0.35 });

    // left of the mat: a sealed box, a sorting tray full of cards, a bowl of chips
    const box = this.boxMesh(spec, 0.24, 0.155, 0.17);
    box.position.set(-0.56, 0.78 + 0.0775, -0.4); box.rotation.y = 0.35; g.add(box);
    this.pick(box, "table");
    const tray = new THREE.Group(); tray.position.set(-0.68, 0.78, 0.0); tray.rotation.y = 0.1; g.add(tray);
    const cardboard = this.std({ color: 0xd8cdb5, roughness: 0.9 });
    this.mesh(new THREE.BoxGeometry(0.13, 0.005, 0.34), cardboard, 0, 0.0025, 0, tray);
    for (const x of [-0.065, 0.065]) this.mesh(new THREE.BoxGeometry(0.004, 0.07, 0.34), cardboard, x, 0.035, 0, tray);
    for (const z of [-0.17, 0.17]) this.mesh(new THREE.BoxGeometry(0.13, 0.07, 0.004), cardboard, 0, 0.035, z, tray);
    const tops = [d.set.color, "#2b6fd6", "#d23b3b", "#e3b341", "#f2f2f2", "#3aa65a"];
    for (let k = 0; k < 26; k += 1) {
      const z = -0.155 + k * 0.012;
      const top = this.std({ color: tops[k % tops.length]!, roughness: 0.5 });
      const cd = this.mesh(new THREE.BoxGeometry(0.115, 0.082, 0.0015), [backMat, backMat, top, backMat, backMat, backMat], 0, 0.046 + (k % 3) * 0.002, z, tray, "none");
      cd.rotation.x = -0.08;
    }
    for (const z of [-0.06, 0.07]) this.mesh(new THREE.BoxGeometry(0.12, 0.095, 0.003), this.std({ color: d.set.color, roughness: 0.6 }), 0, 0.05, z, tray, "none");
    const bowl = new THREE.Group(); bowl.position.set(-0.5, 0.78, 0.38); g.add(bowl);
    const bowlPts: THREE.Vector2[] = []; for (let k = 0; k <= 10; k += 1) { const a = (k / 10) * (Math.PI / 2); bowlPts.push(new THREE.Vector2(0.03 + Math.sin(a) * 0.08, 0.055 - Math.cos(a) * 0.055)); }
    this.mesh(new THREE.LatheGeometry(bowlPts, 32), this.std({ color: 0x1d1d22, roughness: 0.35, side: THREE.DoubleSide }), 0, 0, 0, bowl);
    const chip = this.std({ color: 0xe0a83c, roughness: 0.55 });
    for (let k = 0; k < 16; k += 1) { const a = k * 2.39, r = 0.02 + (k % 4) * 0.014; const c = this.mesh(new THREE.SphereGeometry(0.022, 10, 6), chip, Math.cos(a) * r, 0.05 + (k % 3) * 0.008, Math.sin(a) * r, bowl, "none"); c.scale.set(1, 0.18, 0.8); c.rotation.set(k * 0.7, k, k * 0.3); }

    // right of the mat: top loaders, a graded slab on a stand, a one-touch, a can on a coaster, a controller
    for (let k = 0; k < 6; k += 1) { const tl = this.mesh(new THREE.BoxGeometry(0.075, 0.003, 0.1), clear, 0.42 + k * 0.002, 0.786 + k * 0.004, -0.42 + k * 0.003, g); tl.rotation.y = -0.2 + k * 0.05; }
    const sleeves = this.mesh(new THREE.BoxGeometry(0.07, 0.03, 0.095), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.55 }), 0.3, 0.795, -0.43, g); sleeves.rotation.y = 0.4;
    const top0 = d.binder.specs[0], top1 = d.binder.specs[1] ?? top0;
    if (top0) {
      const slab = new THREE.Group(); slab.position.set(0.62, 0.78, -0.3); slab.rotation.y = -0.35; g.add(slab);
      this.mesh(new THREE.BoxGeometry(0.06, 0.012, 0.03), this.std({ color: 0x111114, roughness: 0.4 }), 0, 0.006, 0, slab);
      const sb = new THREE.Group(); sb.position.set(0, 0.012, 0); sb.rotation.x = -0.18; slab.add(sb);
      this.mesh(new THREE.BoxGeometry(0.082, 0.135, 0.009), clear, 0, 0.0675, 0, sb, "cast");
      this.mesh(new THREE.PlaneGeometry(0.063, 0.088), cardFace(top0), 0, 0.055, 0.0046, sb, "none");
      this.mesh(new THREE.PlaneGeometry(0.072, 0.026), this.std({ map: this.tex(T.slabLabel(top0.name.split(" ").slice(-1)[0] ?? top0.name, "10"), 256, 92), roughness: 0.5 }), 0, 0.117, 0.0046, sb, "none");
    }
    if (top1) {
      const ot = this.mesh(new THREE.BoxGeometry(0.085, 0.012, 0.115), [clear, clear, cardFace(top1), clear, clear, clear], 0.68, 0.787, 0.02, g);
      ot.rotation.y = 0.35;
    }
    this.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 24), this.std({ color: 0x2a1c12, roughness: 0.8 }), 0.66, 0.783, 0.24, g);
    this.mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 24), this.std({ color: d.teams[0]?.primary ?? d.set.color, metalness: 0.75, roughness: 0.28 }), 0.66, 0.846, 0.24, g);
    this.mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.008, 24), this.std({ color: 0xc8ccd2, metalness: 1, roughness: 0.3 }), 0.66, 0.91, 0.24, g, "none");
    const pad = new THREE.Group(); pad.position.set(0.36, 0.79, 0.4); pad.rotation.y = -0.4; g.add(pad);
    const padMat = this.std({ color: 0x15161a, roughness: 0.45 });
    this.mesh(new RoundedBoxGeometry(0.15, 0.03, 0.07, 3, 0.012), padMat, 0, 0.012, 0, pad);
    for (const x of [-0.06, 0.06]) this.mesh(new THREE.SphereGeometry(0.03, 12, 10), padMat, x, 0.008, 0.03, pad).scale.set(1, 0.6, 1.3);
    for (const [x, z, c] of [[0.035, 0.012, 0x3aa65a], [0.05, 0, 0xd23b3b], [0.02, 0, 0x2b6fd6], [0.035, -0.012, 0xe3b341]] as const) this.mesh(new THREE.SphereGeometry(0.006, 8, 6), this.std({ color: c, roughness: 0.3 }), x, 0.03, z, pad, "none");
    void brass;
    this.contact(0, 0.0, TABLE_Z, 2.5, 1.5, 0, 0.6);
    this.anchors.table = new THREE.Vector3(0, 0.82, TABLE_Z - 0.2);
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
    const g = this.onWall("back", -1.25, 0);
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
    this.anchors.moments = new THREE.Vector3(-1.25, 1.12, WALL_Z + 0.1);
  }

  private buildTV(black: THREE.Material, wood: THREE.Material) {
    const d = this.data;
    // wall-mounted over the desk corner, the scoreboard above it
    const g = this.onWall("back", 1.32, 0);
    this.mesh(new RoundedBoxGeometry(0.74, 0.44, 0.045, 3, 0.01), black, 0, 1.6, 0.06, g);
    this.mesh(new THREE.BoxGeometry(0.2, 0.12, 0.04), black, 0, 1.6, 0.02, g, "none");
    const scr = new THREE.MeshBasicMaterial({ map: this.tex(T.tvScreen(d.rankings, d.set.color, "TOP BINDERS", d.me.name), 1024, 576), toneMapped: false, color: new THREE.Color(0.85, 0.85, 0.85) });
    this.tvMat = scr;
    this.mesh(new THREE.PlaneGeometry(0.7, 0.394), scr, 0, 1.6, 0.084, g, "none");
    const tvLight = new THREE.PointLight(0x7aa0ff, 0.7, 2.2, 2); tvLight.position.set(0, 1.58, 0.5); g.add(tvLight); tvLight.userData["own"] = true;
    this.animated.push((t) => { tvLight.intensity = (0.6 + 0.15 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 11)) * this.glowK; });
    this.scoreTex = this.tex(T.scoreboard(this.scoreCells(), d.set.color), 768, 192);
    this.mesh(new RoundedBoxGeometry(0.66, 0.17, 0.05, 2, 0.01), black, 0, 2.06, 0.04, g);
    this.mesh(new THREE.PlaneGeometry(0.63, 0.15), new THREE.MeshBasicMaterial({ map: this.scoreTex, toneMapped: false }), 0, 2.06, 0.066, g, "none");
    // a little soundbar under it
    this.mesh(new RoundedBoxGeometry(0.6, 0.05, 0.07, 2, 0.015), black, 0, 1.33, 0.06, g);
    void wood;
    this.pick(g, "tv");
    this.anchors.tv = new THREE.Vector3(1.32, 1.22, WALL_Z + 0.12);
  }

  private scoreCells() { const m = this.data.me; return [{ label: "LEVEL", value: String(m.level) }, { label: "POINTS", value: m.points >= 100000 ? `${Math.round(m.points / 1000)}K` : m.points.toLocaleString() }, { label: "RANK", value: m.rank ? `#${m.rank}` : "--" }]; }

  /** A group standing in a back corner, angled 45° to face into the room (local +z = out into the room). */
  private corner(c: THREE.Vector3, side: -1 | 1): THREE.Group {
    const g = new THREE.Group(); g.position.copy(c); g.rotation.y = side < 0 ? Math.PI / 4 : -Math.PI / 4;
    this.scene.add(g);
    return g;
  }

  private buildShelf(wood: THREE.Material) {
    const d = this.data;
    const g = this.corner(SHELF_C, -1);
    const W = 1.1, Hh = 1.9, D = 0.34;
    for (const x of [-W / 2, W / 2]) this.mesh(new THREE.BoxGeometry(0.04, Hh, D), wood, x, Hh / 2, 0, g);
    this.mesh(new THREE.BoxGeometry(W, Hh, 0.02), this.std({ color: 0x1b1612, roughness: 0.9 }), 0, Hh / 2, -D / 2, g);
    const levels = [0.08, 0.53, 0.98, 1.43, 1.88];
    for (const y of levels) this.mesh(new THREE.BoxGeometry(W, 0.03, D), wood, 0, y, 0, g);
    const sets = [d.set, ...d.shelf.filter((s) => s.design !== d.set.design)].slice(0, 6);
    sets.forEach((s, i) => {
      const box = this.boxMesh(this.packSpec(s), 0.38, 0.25, 0.28);
      box.position.set(i % 2 ? 0.26 : -0.26, levels[Math.floor(i / 2)]! + 0.015 + 0.13, 0.01);
      box.rotation.y = i % 2 ? -0.05 : 0.06;
      g.add(box);
    });
    sets.slice(0, 5).forEach((s, i) => {
      const p = this.packMesh(this.packSpec(s), 0.15);
      p.position.set(-0.4 + i * 0.2, levels[3]! + 0.015 + 0.12, 0.02); p.rotation.set(-0.08, (i - 2) * 0.04, i % 2 ? 0.03 : -0.03);
      g.add(p);
    });
    this.mesh(new THREE.PlaneGeometry(0.58, 0.14), this.std({ map: this.tex(T.sign("PACKS & BOXES", d.set.color), 512, 124), roughness: 0.5 }), -0.08, levels[4]! + 0.1, 0.0, g, "none");
    // on top: a helmet in your team's colors and a foam finger
    const team = d.teams[0] ?? null;
    const hel = new THREE.Group(); hel.position.set(0.38, levels[4]! + 0.015, 0.02); hel.rotation.y = -0.5; g.add(hel);
    this.mesh(new THREE.SphereGeometry(0.11, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), this.std({ color: team?.primary ?? d.set.color, metalness: 0.35, roughness: 0.22 }), 0, 0.06, 0, hel);
    this.mesh(new THREE.BoxGeometry(0.02, 0.11, 0.2), this.std({ color: team?.secondary ?? "#ffffff", roughness: 0.4 }), 0, 0.12, 0, hel, "none");
    for (const y of [0.03, 0.065]) { const fm = this.mesh(new THREE.TorusGeometry(0.085, 0.006, 6, 20, Math.PI * 0.9), this.std({ color: 0xd0d3d8, metalness: 0.8, roughness: 0.3 }), 0, y, 0.0, hel, "none"); fm.rotation.set(Math.PI / 2, 0, Math.PI * 0.05); }
    const finger = new THREE.Group(); finger.position.set(-0.42, levels[4]! + 0.015, 0.03); finger.rotation.z = 0.12; g.add(finger);
    const foam = this.std({ color: team?.primary ?? d.set.color, roughness: 0.95 });
    this.mesh(new RoundedBoxGeometry(0.13, 0.13, 0.05, 3, 0.02), foam, 0, 0.065, 0, finger);
    this.mesh(new RoundedBoxGeometry(0.045, 0.16, 0.04, 3, 0.018), foam, -0.035, 0.2, 0, finger);
    this.pick(g, "shelf");
    this.contact(SHELF_C.x + 0.12, 0, SHELF_C.z + 0.12, 1.3, 0.6, -Math.PI / 4);
    this.anchors.shelf = new THREE.Vector3(SHELF_C.x + 0.25, 1.05, SHELF_C.z + 0.25);
  }

  private buildDesk(wood: THREE.Material, brass: THREE.Material, black: THREE.Material) {
    const d = this.data;
    const g = this.corner(DESK_C, 1);
    const Y = 0.79;
    this.mesh(new RoundedBoxGeometry(1.2, 0.05, 0.62, 3, 0.012), wood, 0, 0.765, 0, g);
    for (const x of [-0.56, 0.56]) this.mesh(new THREE.BoxGeometry(0.06, 0.74, 0.56), wood, x, 0.37, 0, g);
    this.mesh(new THREE.BoxGeometry(1.0, 0.12, 0.02), wood, 0, 0.68, -0.27, g);
    const desk = new THREE.Group(); g.add(desk);
    // the binder, open, on the left
    const cover = this.std({ map: this.tex(T.leather, 256, 256), roughness: 0.7 });
    const bg = new THREE.Group(); bg.position.set(-0.24, Y, 0.1); bg.rotation.y = 0.12; bg.scale.setScalar(0.82); desk.add(bg);
    this.mesh(new RoundedBoxGeometry(0.31, 0.02, 0.4, 2, 0.008), cover, -0.165, 0, 0, bg);
    this.mesh(new RoundedBoxGeometry(0.31, 0.02, 0.4, 2, 0.008), cover, 0.165, 0, 0, bg);
    const page = this.std({ map: this.tex(T.binderPage(d.binder.specs, d.binder.owned), 560, 720), roughness: 0.35, metalness: 0.05 });
    for (const x of [-0.165, 0.165]) { const p = this.mesh(new THREE.PlaneGeometry(0.28, 0.37), page, x, 0.0115, 0, bg, "receive"); p.rotation.x = -Math.PI / 2; }
    for (const z of [-0.12, 0, 0.12]) { const ring = this.mesh(new THREE.TorusGeometry(0.018, 0.003, 8, 20, Math.PI), this.std({ color: 0xd8dde4, metalness: 1, roughness: 0.2 }), 0, 0.012, z, bg, "none"); ring.rotation.y = Math.PI / 2; }
    this.pick(bg, "binder");
    // desk lamp, back left
    const lg = new THREE.Group(); lg.position.set(-0.5, Y, -0.2); desk.add(lg);
    this.mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 24), brass, 0, 0.01, 0, lg);
    const arm = this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 8), brass, 0, 0.2, 0, lg); arm.rotation.z = -0.25;
    const head = this.mesh(new THREE.ConeGeometry(0.07, 0.11, 24, 1, true), this.std({ color: 0x15301f, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }), 0.08, 0.38, 0.04, lg, "none"); head.rotation.z = 0.9;
    const dl = new THREE.SpotLight(0xffd6a0, 1.4, 1.6, 0.8, 0.6, 2); dl.position.set(0.1, 0.36, 0.04); dl.target.position.set(0.4, 0, 0.25); lg.add(dl, dl.target);
    // the laptop, centre back: BB Sports open on your fantasy team (or live scores)
    const lap = new THREE.Group(); lap.position.set(0.17, Y, -0.08); lap.rotation.y = -0.08; desk.add(lap);
    const alu = this.std({ color: 0x9da3ab, metalness: 0.85, roughness: 0.35 });
    this.mesh(new RoundedBoxGeometry(0.34, 0.014, 0.23, 2, 0.005), alu, 0, 0.007, 0, lap);
    this.mesh(new THREE.PlaneGeometry(0.3, 0.12), this.std({ color: 0x1a1b1f, roughness: 0.7 }), 0, 0.0145, -0.02, lap, "none").rotation.x = -Math.PI / 2;
    const lid = new THREE.Group(); lid.position.set(0, 0.014, -0.112); lid.rotation.x = -0.32; lap.add(lid);
    this.mesh(new RoundedBoxGeometry(0.34, 0.22, 0.008, 2, 0.004), alu, 0, 0.11, -0.004, lid);
    this.laptopTex = this.tex(T.laptopScreen(d.laptop, d.set.color), 640, 400);
    this.mesh(new THREE.PlaneGeometry(0.31, 0.194), new THREE.MeshBasicMaterial({ map: this.laptopTex, toneMapped: false }), 0, 0.112, 0.0005, lid, "none");
    const glowL = new THREE.PointLight(0x9ab4ff, 0.25, 0.8, 2); glowL.position.set(0, 0.12, 0.15); lid.add(glowL);
    this.pick(lap, "laptop");
    // the trades mailbox, back right; the flag is up when a trade is waiting
    const mb = new THREE.Group(); mb.position.set(0.48, Y, -0.16); mb.rotation.y = -0.2; mb.scale.setScalar(0.85); desk.add(mb);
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
    // front right: the bobblehead, a championship ring in its box, a glass on a coaster
    const team = d.teams[0] ?? null;
    const bob = new THREE.Group(); bob.position.set(0.47, Y, 0.17); bob.rotation.y = -0.35; desk.add(bob);
    this.mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.022, 24), black, 0, 0.011, 0, bob);
    const jersey = this.std({ color: team?.primary ?? d.set.color, roughness: 0.5 });
    this.mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.07, 16), jersey, 0, 0.057, 0, bob);
    for (const x of [-0.03, 0.03]) { const a = this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), jersey, x, 0.07, 0, bob); a.rotation.z = x < 0 ? 0.5 : -0.5; }
    const headG = new THREE.Group(); headG.position.set(0, 0.095, 0); bob.add(headG);
    this.mesh(new THREE.SphereGeometry(0.036, 20, 16), this.std({ color: 0xc98f62, roughness: 0.6 }), 0, 0.035, 0.002, headG);
    this.mesh(new THREE.SphereGeometry(0.041, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), this.std({ color: team?.primary ?? d.set.color, metalness: 0.3, roughness: 0.25 }), 0, 0.04, -0.004, headG);
    const fm = this.mesh(new THREE.TorusGeometry(0.03, 0.003, 6, 16, Math.PI), this.std({ color: team?.secondary ?? "#d0d3d8", roughness: 0.4 }), 0, 0.022, 0.025, headG, "none"); fm.rotation.set(Math.PI / 2 + 0.3, 0, 0);
    for (const x of [-0.012, 0.012]) this.mesh(new THREE.SphereGeometry(0.004, 8, 6), black, x, 0.04, 0.034, headG, "none");
    this.bob.head = headG;
    this.animated.push((t) => {
      const h = this.bob.head; if (!h) return;
      this.bob.v *= 0.985;
      const amp = 0.04 + this.bob.v * 0.35;
      h.rotation.z = Math.sin(t * 7.5) * amp; h.rotation.x = Math.sin(t * 6.1 + 1) * amp * 0.6;
    });
    this.pick(bob, "binder");
    const rb = new THREE.Group(); rb.position.set(0.25, Y, 0.2); rb.rotation.y = -0.5; desk.add(rb);
    const boxMat = this.std({ color: 0x101012, roughness: 0.3 });
    this.mesh(new RoundedBoxGeometry(0.075, 0.04, 0.075, 2, 0.008), boxMat, 0, 0.02, 0, rb);
    this.mesh(new THREE.PlaneGeometry(0.064, 0.064), this.std({ color: 0x0f1a3a, roughness: 0.95 }), 0, 0.0405, 0, rb, "none").rotation.x = -Math.PI / 2;
    const lidB = new THREE.Group(); lidB.position.set(0, 0.04, -0.0375); lidB.rotation.x = -1.95; rb.add(lidB);
    this.mesh(new RoundedBoxGeometry(0.075, 0.015, 0.075, 2, 0.006), boxMat, 0, -0.0075, 0.0375, lidB);
    const gold = this.std({ color: 0xe0b04a, metalness: 1, roughness: 0.22 });
    const ringG = new THREE.Group(); ringG.position.set(0, 0.06, 0.006); rb.add(ringG);
    this.mesh(new THREE.TorusGeometry(0.017, 0.0055, 10, 28), gold, 0, 0, 0, ringG, "none");
    this.mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.012, 20), gold, 0, 0.02, 0, ringG, "none");
    const stone = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.05, emissive: 0x333333 });
    for (let k = 0; k < 7; k += 1) { const a = (k / 7) * Math.PI * 2; this.mesh(new THREE.SphereGeometry(0.0028, 8, 6), stone, Math.cos(a) * 0.008, 0.027, Math.sin(a) * 0.008, ringG, "none"); }
    this.mesh(new THREE.SphereGeometry(0.004, 10, 8), this.std({ color: team?.primary ?? d.set.color, metalness: 0.4, roughness: 0.1 }), 0, 0.028, 0, ringG, "none");
    const gl = new THREE.Group(); gl.position.set(-0.02, Y, 0.22); desk.add(gl);
    this.mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.005, 24), this.std({ map: this.tex(T.leather, 64, 64), color: 0x5a3a22, roughness: 0.8 }), 0, 0.0025, 0, gl);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
    this.mesh(new THREE.CylinderGeometry(0.036, 0.033, 0.085, 24, 1, true), glass, 0, 0.048, 0, gl, "none").renderOrder = 2;
    this.mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.008, 24), glass, 0, 0.009, 0, gl, "none");
    this.mesh(new THREE.CylinderGeometry(0.032, 0.031, 0.034, 24), new THREE.MeshPhysicalMaterial({ color: 0xb8661c, roughness: 0.1, transparent: true, opacity: 0.8 }), 0, 0.03, 0, gl, "none");
    for (const [x, z, r] of [[-0.01, 0.006, 0.4], [0.012, -0.008, 1.1]] as const) { const c = this.mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), new THREE.MeshPhysicalMaterial({ color: 0xf2f8ff, roughness: 0.15, transparent: true, opacity: 0.55 }), x, 0.048, z, gl, "none"); c.rotation.set(r, r * 0.7, 0.2); }
    // a notepad and pen by the lamp
    const pad = this.mesh(new THREE.PlaneGeometry(0.1, 0.14), this.std({ color: 0xf1e7b8, roughness: 0.9 }), -0.5, Y + 0.002, 0.16, desk, "receive"); pad.rotation.set(-Math.PI / 2, 0, 0.2);
    const pen = this.mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.13, 8), black, -0.42, Y + 0.006, 0.17, desk, "none"); pen.rotation.set(Math.PI / 2, 0, 0.5);
    // chair
    const chair = new THREE.Group(); chair.position.set(0.0, 0, 0.62); g.add(chair);
    this.mesh(new RoundedBoxGeometry(0.46, 0.08, 0.44, 2, 0.03), cover, 0, 0.48, 0, chair);
    this.mesh(new RoundedBoxGeometry(0.46, 0.52, 0.07, 2, 0.03), cover, 0, 0.77, 0.21, chair);
    this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12), black, 0, 0.23, 0, chair);
    this.mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 5), black, 0, 0.03, 0, chair);
    this.contact(DESK_C.x - 0.1, 0, DESK_C.z + 0.1, 1.4, 1.0, Math.PI / 4);
    this.anchors.binder = new THREE.Vector3(DESK_C.x - 0.3, 0.95, DESK_C.z + 0.3);
  }

  /** Your team posters on the back wall over the desk corner. */
  private buildPosters() {
    const d = this.data;
    const posters = this.onWall("back", 2.06, 2.08, 0.005);
    [-0.17, 0.17].forEach((x, i) => {
      const team = d.teams[i] ?? d.teams[0] ?? null;
      const t = this.tex(T.teamPoster(team, d.me.name), 400, 576);
      const p = this.mesh(new THREE.PlaneGeometry(0.3, 0.43), this.std({ map: t, roughness: 0.75 }), x, 0, 0.004, posters, "receive");
      p.rotation.z = i ? 0.02 : -0.015;
      for (const [cx, cy] of [[-0.135, 0.2], [0.135, 0.2]] as const) { const tp = this.mesh(new THREE.PlaneGeometry(0.05, 0.016), this.std({ color: 0xe8e0c8, roughness: 0.8, transparent: true, opacity: 0.85 }), x + cx, cy, 0.006, posters, "none"); tp.rotation.z = cx < 0 ? 0.6 : -0.6; }
    });
    this.pick(posters, "teams");
    this.anchors.teams = new THREE.Vector3(2.06, 2.3, WALL_Z + 0.05);
  }

  /** The fun stuff: rafter banners, pennants, string lights, a ball bin, a plant. */
  private buildDecor(brass: THREE.Material, black: THREE.Material) {
    const d = this.data;
    // rafter banners along the top of the back wall, arena style
    const teams = d.teams.slice(0, 2);
    const t0 = teams[0] ?? null, t1 = teams[1] ?? null;
    const num = String((d.me.name.length * 7 + 3) % 99 || 1);
    const banners: Array<[string, string, string, string, string]> = [
      [t0 ? t0.nick : "BB SPORTS", t0 ? t0.city : "Card Room", "Forever", t0?.primary ?? d.set.color, t0?.secondary ?? "#ffffff"],
      [`Level ${d.me.level}`, "BB Points", `${d.me.points.toLocaleString()} pts`, "#1b1d26", d.set.color],
      [`Set ${String(d.set.number).padStart(2, "0")}`, "Collector", d.set.name, d.set.color, "#ffffff"],
      [num, d.me.name, "Retired", "#0f0f12", "#e3b341"],
      [d.me.rank ? `#${d.me.rank}` : "Binder", "Top binders", d.me.rank ? "This season" : "Get ranked", "#14304f", "#e3b341"],
      [t1 ? t1.nick : t0 ? t0.nick : "Champions", t1 ? t1.city : t0 ? t0.city : "League", t1 ? "Forever" : "Back to back", t1?.primary ?? t0?.secondary ?? "#7a1d1d", t1?.secondary ?? "#ffffff"],
    ];
    const railY = WALL_H - 0.07;
    this.mesh(new THREE.CylinderGeometry(0.012, 0.012, SIDE_X * 2 - 0.3, 10), brass, 0, railY, WALL_Z + 0.16, this.scene, "none").rotation.z = Math.PI / 2;
    banners.forEach(([big, top, sub, color, accent], i) => {
      const x = -1.95 + i * 0.78;
      const bn = this.mesh(new THREE.PlaneGeometry(0.46, 0.5), this.std({ map: this.tex(T.banner(big, top, sub, color, accent), 300, 326), transparent: true, alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide }), x, railY - 0.27, WALL_Z + 0.17, this.scene, "cast");
      bn.rotation.y = (i % 2 ? 0.04 : -0.04);
      this.animated.push((t) => { bn.rotation.y = (i % 2 ? 0.04 : -0.04) + Math.sin(t * 0.7 + i) * 0.02; });
    });
    // pennants on the back wall over the shelf corner
    const pg = this.onWall("back", -1.95, 2.3, 0.01);
    const pts = d.teams.length ? d.teams.slice(0, 2) : [null];
    pts.forEach((team, i) => {
      const geo = new THREE.BufferGeometry();
      const L = 0.5, Hh = 0.19;
      geo.setAttribute("position", new THREE.Float32BufferAttribute([0, Hh / 2, 0, 0, -Hh / 2, 0, L, 0, 0], 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0.5], 2));
      geo.computeVertexNormals();
      const m = this.mesh(geo, this.std({ map: this.tex(T.pennant(team), 512, 200), roughness: 0.9, side: THREE.DoubleSide }), -0.3 + i * 0.05, -i * 0.2, 0.01, pg, "none");
      m.rotation.z = -0.1 - i * 0.05;
    });
    this.pick(pg, "teams");
    // string lights across the back wall, under the banners
    const bulbs = new THREE.Group(); this.scene.add(bulbs);
    const sp: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i += 1) { const u = i / 48; const x = -SIDE_X + 0.15 + u * (SIDE_X * 2 - 0.3); const sag = Math.sin(u * Math.PI * 4) ** 2 * 0.05; sp.push(new THREE.Vector3(x, 2.47 - sag, WALL_Z + 0.07)); }
    const curve = new THREE.CatmullRomCurve3(sp);
    this.mesh(new THREE.TubeGeometry(curve, 160, 0.003, 4, false), this.std({ color: 0x111111 }), 0, 0, 0, bulbs, "none");
    const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.9), toneMapped: false });
    for (let i = 1; i < 48; i += 2) { const p = curve.getPoint(i / 48); this.mesh(new THREE.SphereGeometry(0.014, 10, 8), bulbMat, p.x, p.y - 0.02, p.z + 0.005, bulbs, "none"); }
    // a ball bin under the right jersey
    const bin = new THREE.Group(); bin.position.set(0.8, 0, -2.08); this.scene.add(bin);
    this.mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.4, 24, 1, true), this.std({ color: 0x2b2b30, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }), 0, 0.2, 0, bin);
    const bTex = this.tex(T.basketball, 256, 128), fTex = this.tex(T.football, 256, 128);
    [[-0.07, 0.4, 0.04, "b"], [0.08, 0.42, -0.02, "f"], [0.0, 0.48, 0.07, "b"], [-0.05, 0.45, -0.09, "f"]].forEach(([x, y, z, k]) => {
      const ball = this.mesh(new THREE.SphereGeometry(k === "b" ? 0.1 : 0.08, 24, 18), this.std({ map: k === "b" ? bTex : fTex, roughness: 0.7 }), x as number, y as number, z as number, bin);
      if (k === "f") ball.scale.set(1.7, 1, 1);
      ball.rotation.set(0.4 + (x as number) * 9, 1.1 + (z as number) * 7, 0.3);
    });
    this.contact(0.8, 0, -2.08, 0.55, 0.55);
    // a plant under the left jersey
    const pl = new THREE.Group(); pl.position.set(-0.78, 0, -2.12); this.scene.add(pl);
    this.mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.32, 20), this.std({ color: 0xd9cfbd, roughness: 0.8 }), 0, 0.16, 0, pl);
    const leaf = this.std({ color: 0x2e5a34, roughness: 0.6, side: THREE.DoubleSide });
    for (let k = 0; k < 9; k += 1) { const a = (k / 9) * Math.PI * 2; const lf = this.mesh(new THREE.SphereGeometry(0.16, 10, 8), leaf, Math.cos(a) * 0.1, 0.55 + (k % 3) * 0.12, Math.sin(a) * 0.1, pl); lf.scale.set(0.35, 1, 0.12); lf.rotation.set(Math.cos(a) * 0.5, -a, Math.sin(a) * 0.5); }
    this.contact(-0.78, 0, -2.12, 0.5, 0.5);
    void black;
  }

  private setFlag(up: boolean) { if (this.flag) this.flag.rotation.x = up ? 0 : -Math.PI / 2; }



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
      b.style.opacity = "0";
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
      b.dataset["quiet"] = QUIET.includes(s) && !hot ? "1" : "";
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
      if (!home || b.dataset["quiet"]) { b.style.display = "none"; continue; }
      v.copy(a).project(this.camera);
      if (v.z >= 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.95) { b.style.display = "none"; continue; }
      b.style.display = "flex";
      if (this.shown && b.style.opacity === "0") requestAnimationFrame(() => { b.style.opacity = "1"; });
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
    // Sitting in the chair at the break table: wide enough to take in the shelf corner, the Moments,
    // the TV and the desk corner; tilted so the rafter banners just clear the top and the table
    // fills the bottom of the screen in front of you.
    const aspect = this.w / this.h;
    let tanH = 0;
    for (const p of FIT_X) tanH = Math.max(tanH, Math.abs(p.x - SEAT.x) / (SEAT.z - p.z));
    tanH /= 0.93;
    const tanV = Math.min(Math.tan((80 * Math.PI) / 360), Math.max(Math.tan((52 * Math.PI) / 360), tanH / aspect));
    const fov = (Math.atan(tanV) * 360) / Math.PI;
    const top = Math.atan2(TOP_Y - SEAT.y, SEAT.z - WALL_Z);
    const pitch = top - Math.atan(0.93 * tanV);
    const look = new THREE.Vector3(0, SEAT.y + Math.tan(pitch) * (SEAT.z - WALL_Z), WALL_Z);
    return { pos: SEAT.clone(), look, fov };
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
    if (s === "binder" || s === "laptop") this.bob.v = 1;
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
  setOpening(on: boolean, instant = false) {
    if (on === this.opening) return;
    this.opening = on;
    this.station = on ? "table" : null;
    for (const o of this.matProps) o.visible = !on;
    this.mood.goal = on ? 0.8 : 0;
    this.mood.goalColor.set(0xffffff);
    if (instant || !this.built) { this.glide = null; this.applyView(on ? OPENING_VIEW : this.homeView()); if (on) this.mood.dim = this.mood.goal; }
    else this.moveTo(on ? OPENING_VIEW : this.homeView());
    this.dirty = true;
  }

  /** What the 3D pack opening (room-opening.ts) needs from the room: its scene, camera, lights and clock. */
  openingHost(): OpeningHost {
    return {
      scene: this.scene,
      camera: this.camera,
      dom: this.renderer.domElement,
      env: this.scene.environment,
      size: () => ({ w: this.w, h: this.h }),
      setCam: (pos, look, fov) => { this.glide = null; this.applyView({ pos, look, fov }); },
      setMood: (dim, color) => this.setMood(dim, color),
      pulse: (color, strength) => this.pulse(color, strength),
      hook: (fn) => { this.hooks.add(fn); this.dirty = true; return () => { this.hooks.delete(fn); this.dirty = true; }; },
    };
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
    if (data.laptop) redraw(this.laptopTex, T.laptopScreen(this.data.laptop, this.data.set.color));
    if (data.me) redraw(this.scoreTex, T.scoreboard(this.scoreCells(), this.data.set.color));
    this.refreshLabels();
    this.dirty = true;
  }

  /* -------------------------------------------------------------- clock */

  private frame = (now: number) => {
    if (this.dead || this.paused) return;
    this.raf = requestAnimationFrame(this.frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    this.clock += dt;
    const moodMoving = Math.abs(this.mood.goal - this.mood.dim) > 0.002 || this.flash.v > 0.01;
    const moving = !!this.glide || moodMoving || this.hooks.size > 0;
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
    for (const fn of this.hooks) fn(dt);
    this.applyMood(dt);
    for (const a of this.animated) a(t);
    this.composer.render(dt);
    this.placeLabels();
    this.dirty = false;
    if (!this.shown) { this.shown = true; this.renderer.domElement.style.opacity = "1"; this.opts.onReady?.(); }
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
    this.renderer.domElement.width = this.renderer.domElement.height = 1;
    this.root.textContent = "";
  }

  /* -------------------------------------------------------------- tests */

  /** Render one frame now at a given view (headless checks). */
  /** Draw one frame as things stand (after a debug opening has moved the camera and mood). */
  debugRender() {
    cancelAnimationFrame(this.raf); this.dead = true;
    this.renderer.domElement.style.transition = "none"; this.renderer.domElement.style.opacity = "1";
    this.mood.dim = this.mood.goal; this.mood.color.copy(this.mood.goalColor);
    this.applyMood(0);
    for (const a of this.animated) a(this.clock + 1.3);
    this.composer.render(0.016);
  }

  debugView(s: Station | null, opening = false, dim = 0, color?: string, hit = 0) {
    cancelAnimationFrame(this.raf); this.dead = true;
    this.renderer.domElement.style.transition = "none"; this.renderer.domElement.style.opacity = "1"; this.shown = true;
    for (const b of Object.values(this.labels)) if (b) { b.style.transition = "none"; b.style.opacity = "1"; }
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
