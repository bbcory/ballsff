/**
 * The Card Room (Cards 3.0 preview): the Cards home as a real 3D room you
 * stand in. Swipe to look around; tap something and the camera walks you over
 * to it, and its screen opens from there:
 *
 *   Break table   (front)        today's pack on the felt mat under the lamp → Packs
 *   Trophy case   (back wall)    your best Player Cards on stands → Collection
 *   Pack shelf    (left wall)    every set's boxes and packs → Packs store
 *   Moment wall   (left wall)    the latest Moment drops, framed → Moments
 *   TV            (right wall)   the binder rankings, live → Rankings
 *   Desk + binder (right wall)   your Set Card binder, open → Set Cards
 *   Mailbox       (right wall)   flag up when a trade is waiting → Trades
 *
 * Built with three.js (already in the app for the body map): every object is
 * modelled in code, every surface painted in room-textures.ts, warm lamp light
 * with soft shadows, lit trophy case, picture lights, neon with bloom. It only
 * draws while something moves (glides, swipes, the neon and TV), at most 30
 * frames a second when idle, and stops while the tab is hidden.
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
import { jerseyAtlas } from "../cave-room";
import * as T from "./room-textures";

export type Station = "table" | "case" | "shelf" | "moments" | "tv" | "binder" | "mail";
export const STATIONS: Station[] = ["table", "case", "shelf", "moments", "tv", "binder", "mail"];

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
}

export interface RoomOptions {
  onStation: (s: Station | null) => void;
  onReady?: () => void;
  reduced?: boolean;
}

interface View { pos: THREE.Vector3; look: THREE.Vector3; fov: number }

/** Where you stand in the middle of the room, and how far you can turn. */
const HOME_POS = new THREE.Vector3(0, 1.62, 1.55);
const YAW_MIN = -2.1, YAW_MAX = 2.1;
/** Yaw that faces each station from the middle (for labels and "look at"). */
const VIEWS: Record<Station, View> = {
  table: { pos: new THREE.Vector3(0.05, 1.5, 0.72), look: new THREE.Vector3(0.0, 0.8, -0.32), fov: 52 },
  case: { pos: new THREE.Vector3(0, 1.5, -0.8), look: new THREE.Vector3(0, 1.36, -2.78), fov: 52 },
  shelf: { pos: new THREE.Vector3(-0.35, 1.32, -1.25), look: new THREE.Vector3(-3, 1.05, -1.25), fov: 54 },
  moments: { pos: new THREE.Vector3(-0.55, 1.5, 0.95), look: new THREE.Vector3(-3, 1.48, 0.95), fov: 52 },
  tv: { pos: new THREE.Vector3(0.7, 1.45, -1.25), look: new THREE.Vector3(3, 1.4, -1.25), fov: 52 },
  binder: { pos: new THREE.Vector3(1.75, 1.72, 0.75), look: new THREE.Vector3(2.72, 0.79, 0.75), fov: 52 },
  mail: { pos: new THREE.Vector3(1.55, 1.35, 1.75), look: new THREE.Vector3(3, 1.05, 2.1), fov: 50 },
};
export const STATION_LABEL: Record<Station, string> = { table: "Today's pack", case: "Trophy case", shelf: "Pack shelf", moments: "Moment wall", tv: "Rankings", binder: "Binder", mail: "Trades" };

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
  private yaw = 0;
  private pitch = -0.12;
  private yawVel = 0;
  private station: Station | null = null;
  private glide: { from: View; to: View; t0: number; d: number; arc: number; done?: () => void } | null = null;
  private viewNow: View = { pos: HOME_POS.clone(), look: new THREE.Vector3(), fov: 62 };
  private pickables: THREE.Object3D[] = [];
  private anchors: Record<Station, THREE.Vector3> = {} as Record<Station, THREE.Vector3>;
  private labels: Partial<Record<Station, HTMLButtonElement>> = {};
  private textures: THREE.Texture[] = [];
  private animated: Array<(t: number) => void> = [];
  private drag: { id: number; x0: number; y0: number; x: number; y: number; yaw0: number; pitch0: number; moved: boolean; t: number } | null = null;
  private flag: THREE.Object3D | null = null;
  private packGlow: THREE.Mesh | null = null;
  private tvMat: THREE.MeshBasicMaterial | null = null;
  private maxAniso = 4;
  private dirty = true;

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
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(this.w / 2, this.h / 2), 0.32, 0.45, 0.93));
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
  private pick(o: THREE.Object3D, s: Station) { o.traverse((c) => { c.userData["station"] = s; }); this.pickables.push(o); }
  /** A soft dark patch under an object, for contact shadow. */
  private contact(x: number, y: number, z: number, w: number, d: number, rotY = 0, strength = 0.55) {
    const t = this.contactTex ?? (this.contactTex = this.tex((g, cw, ch) => { const gr = g.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); }, 64, 64));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: strength, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rotY; m.position.set(x, y + 0.002, z);
    this.scene.add(m);
  }
  private contactTex: THREE.CanvasTexture | null = null;

  /* -------------------------------------------------------------- scene */

  private build() {
    const d = this.data;
    const S = this.scene;
    const walnutMat = this.std({ map: this.tex(T.walnut, 512, 512), roughness: 0.42, metalness: 0 });
    const darkWood = this.std({ map: this.tex(T.walnut, 256, 256), color: 0x8a7a70, roughness: 0.5 });
    const brass = this.std({ color: 0xd9b45a, metalness: 1, roughness: 0.28 });
    const blackSatin = this.std({ color: 0x0c0c0e, roughness: 0.35, metalness: 0.2 });

    // Shell: plank floor, plaster walls over a walnut wainscot, a dark ceiling.
    const floor = this.mesh(new THREE.PlaneGeometry(6.2, 6.2), this.std({ map: this.tex(T.planks, 1024, 1024, [2.2, 2.2]), roughness: 0.6 }), 0, 0, 0, S, "receive");
    floor.rotation.x = -Math.PI / 2;
    const rug = this.mesh(new THREE.PlaneGeometry(2.7, 2.0), this.std({ map: this.tex(T.rug(d.set.color), 512, 384), roughness: 0.95 }), 0, 0.004, -0.3, S, "receive");
    rug.rotation.x = -Math.PI / 2;
    const plasterMat = this.std({ map: this.tex(T.plaster, 512, 512, [3, 1.2]), roughness: 0.92 });
    const wainMat = this.std({ map: this.tex(T.wainscot, 1024, 256, [2, 1]), roughness: 0.55 });
    const walls: Array<[number, number, number, number]> = [[0, -3, 0, 6.2], [-3, 0, Math.PI / 2, 6.2], [3, 0, -Math.PI / 2, 6.2], [0, 3, Math.PI, 6.2]];
    for (const [x, z, ry, len] of walls) {
      const up = this.mesh(new THREE.PlaneGeometry(len, 1.8), plasterMat, x, 1.0 + 0.9, z, S, "receive"); up.rotation.y = ry;
      const lo = this.mesh(new THREE.PlaneGeometry(len, 1.0), wainMat, x * 0.998, 0.5, z * 0.998, S, "receive"); lo.rotation.y = ry;
      const rail = this.mesh(new THREE.BoxGeometry(len, 0.05, 0.04), walnutMat, x * 0.993, 1.0, z * 0.993, S, "receive"); rail.rotation.y = ry;
      const base = this.mesh(new THREE.BoxGeometry(len, 0.12, 0.03), darkWood, x * 0.995, 0.06, z * 0.995, S, "receive"); base.rotation.y = ry;
    }
    const ceil = this.mesh(new THREE.PlaneGeometry(6.2, 6.2), this.std({ color: 0x0b0b0d, roughness: 1 }), 0, 2.8, 0, S, "none");
    ceil.rotation.x = Math.PI / 2;
    // recessed downlights in the ceiling (glow discs)
    for (const [x, z] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.0], [1.8, 1.0], [0, -2.2]] as const) {
      const disc = this.mesh(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: 0xffe6c0 }), x, 2.795, z, S, "none");
      disc.rotation.x = Math.PI / 2;
    }

    // Light: a dim fill, the pendant lamp over the table, wall washers on each station.
    S.add(new THREE.HemisphereLight(0x8090b0, 0x2a1a10, 0.55));
    const lamp = new THREE.SpotLight(0xffd2a0, 17, 6, 0.62, 0.55, 2);
    lamp.position.set(0, 2.15, -0.3); lamp.target.position.set(0, 0.78, -0.3);
    lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; lamp.shadow.radius = 4; lamp.shadow.camera.near = 0.3; lamp.shadow.camera.far = 4;
    S.add(lamp, lamp.target);
    const wash = (x: number, z: number, tx: number, tz: number, power: number, color = 0xffe2bc) => {
      const s = new THREE.SpotLight(color, power, 5, 0.7, 0.8, 2);
      s.position.set(x, 2.75, z); s.target.position.set(tx, 1.1, tz);
      S.add(s, s.target);
    };
    wash(-1.8, -1.25, -3, -1.25, 12);
    wash(-1.8, 0.95, -3, 0.95, 9);
    wash(1.8, 0.75, 3, 0.75, 20);
    wash(1.8, -1.25, 3, -1.25, 10, 0xd8e2ff);
    wash(1.6, 2.0, 3, 2.1, 10);
    wash(0, -2.0, 0, -3, 8);

    this.buildTable(walnutMat, brass);
    this.buildCase(walnutMat, brass);
    this.buildShelf(walnutMat);
    this.buildMoments(brass);
    this.buildTV(blackSatin, darkWood);
    this.buildDesk(walnutMat, brass);
    this.buildMail(brass);
    this.buildFrontWall(blackSatin);
  }

  private buildTable(wood: THREE.Material, brass: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(0, 0, -0.3); this.scene.add(g);
    this.mesh(new RoundedBoxGeometry(1.8, 0.07, 1.1, 4, 0.025), wood, 0, 0.745, 0, g);
    this.mesh(new THREE.BoxGeometry(1.62, 0.1, 0.94), wood, 0, 0.66, 0, g);
    for (const [x, z] of [[-0.78, -0.44], [0.78, -0.44], [-0.78, 0.44], [0.78, 0.44]] as const) {
      const leg = this.mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.62, 16), wood, x, 0.31, z, g);
      leg.castShadow = true;
    }
    // the mat
    const mat = this.mesh(new THREE.PlaneGeometry(1.25, 0.8), this.std({ map: this.tex(T.feltMat(d.set.color), 1024, 656), roughness: 0.95 }), 0, 0.782, 0.05, g, "receive");
    mat.rotation.x = -Math.PI / 2;
    // today's pack, lying on the mat
    const packSpec: PackArtSpec = { design: d.set.design, setName: d.set.name, setNumber: d.set.number, setColor: d.set.color, tagline: "", sport: "nfl", kind: "nfl_off" };
    const foil = this.std({ color: 0xc9ced8, metalness: 0.9, roughness: 0.3 });
    const front = this.std({ map: this.tex(T.packFace(packSpec), 500, 800), color: 0xb4b4b4, roughness: 0.5, metalness: 0.05 });
    const pack = this.mesh(new THREE.BoxGeometry(0.13, 0.208, 0.008), [foil, foil, foil, foil, front, foil], 0.05, 0.79, 0.1, g);
    pack.rotation.set(-Math.PI / 2, 0, 0.35);
    this.pick(pack, "table");
    // a glow under it while the free pack is ready
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), new THREE.MeshBasicMaterial({ map: this.contactTexWhite(), color: new THREE.Color(d.set.color), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.rotation.x = -Math.PI / 2; glow.rotation.z = 0.35; glow.position.set(0.05, 0.784, 0.1); g.add(glow);
    this.packGlow = glow;
    this.animated.push((t) => { if (this.packGlow) (this.packGlow.material as THREE.MeshBasicMaterial).opacity = this.data.packReady ? 0.16 + 0.1 * Math.sin(t * 2.4) : 0; });
    // a sealed box and a stack of top loaders at the back corners
    const box = this.boxMesh(packSpec, 0.24, 0.155, 0.17);
    box.position.set(-0.6, 0.78 + 0.0775, -0.33); box.rotation.y = 0.25; g.add(box);
    this.pick(box, "table");
    for (let k = 0; k < 5; k += 1) { const tl = this.mesh(new THREE.BoxGeometry(0.075, 0.003, 0.1), new THREE.MeshPhysicalMaterial({ color: 0xdfefff, roughness: 0.05, transparent: true, opacity: 0.35 }), 0.62 + k * 0.002, 0.786 + k * 0.004, -0.3 + k * 0.003, g); tl.rotation.y = -0.2 + k * 0.05; }
    this.contact(0, 0.0, -0.3, 2.2, 1.5, 0, 0.6);
    // the pendant: cord, shade, bulb
    this.mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.55, 6), this.std({ color: 0x111111 }), 0, 2.52, -0.3, this.scene, "none");
    const shadePts = [new THREE.Vector2(0.03, 0.18), new THREE.Vector2(0.06, 0.16), new THREE.Vector2(0.12, 0.06), new THREE.Vector2(0.24, -0.04), new THREE.Vector2(0.25, -0.05)];
    const shade = this.mesh(new THREE.LatheGeometry(shadePts, 48), this.std({ color: 0x1b2b22, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }), 0, 2.1, -0.3, this.scene, "none");
    shade.castShadow = false;
    this.mesh(new THREE.TorusGeometry(0.245, 0.006, 8, 48), brass, 0, 2.05, -0.3, this.scene, "none").rotation.x = Math.PI / 2;
    this.mesh(new THREE.SphereGeometry(0.05, 20, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.82, 0.68) }), 0, 2.11, -0.3, this.scene, "none");
    this.anchors.table = new THREE.Vector3(0.05, 0.9, -0.2);
  }

  private contactWhite: THREE.CanvasTexture | null = null;
  private contactTexWhite() {
    return this.contactWhite ?? (this.contactWhite = this.tex((g, cw, ch) => { const gr = g.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); }, 64, 64));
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

  private buildCase(wood: THREE.Material, brass: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(0, 0, -2.78); this.scene.add(g);
    const W = 1.0, Hh = 1.25, D = 0.38, y0 = 0.82;
    // base cabinet and the case frame
    this.mesh(new RoundedBoxGeometry(W + 0.06, 0.82, D + 0.04, 3, 0.012), wood, 0, 0.41, 0, g);
    const frame: Array<[number, number, number, number, number, number]> = [
      [-W / 2, y0 + Hh / 2, 0, 0.04, Hh, D], [W / 2, y0 + Hh / 2, 0, 0.04, Hh, D],
      [0, y0 + Hh + 0.03, 0, W + 0.06, 0.06, D + 0.02], [0, y0 + Hh / 2, -D / 2 + 0.01, W, Hh, 0.02],
    ];
    for (const [x, y, z, bw, bh, bd] of frame) this.mesh(new THREE.BoxGeometry(bw, bh, bd), wood, x, y, z, g);
    // back panel: dark velvet so the gold reads
    this.mesh(new THREE.PlaneGeometry(W - 0.04, Hh), this.std({ color: 0x14111a, roughness: 1 }), 0, y0 + Hh / 2, -D / 2 + 0.022, g, "receive");
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.09, envMapIntensity: 1.2 });
    const shelves = [y0 + 0.02, y0 + 0.43, y0 + 0.84];
    for (const y of shelves) this.mesh(new THREE.BoxGeometry(W - 0.04, 0.012, D - 0.04), glass, 0, y, 0, g, "receive");
    // LEDs: a lit strip under each shelf, and a light per section
    for (const y of [y0 + 0.41, y0 + 0.82, y0 + Hh - 0.01]) {
      this.mesh(new THREE.BoxGeometry(W - 0.08, 0.006, 0.01), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), 0, y, D / 2 - 0.05, g, "none");
      const pl = new THREE.PointLight(0xffe2b4, 0.32, 0.9, 2); pl.position.set(0, y - 0.06, 0.05); g.add(pl);
    }
    // the front glass doors
    const front = this.mesh(new THREE.PlaneGeometry(W - 0.02, Hh), glass, 0, y0 + Hh / 2, D / 2, g, "none");
    front.renderOrder = 2;
    // contents: bottom shelf trophies + balls, middle shelf your cards, top shelf the big trophy
    const gold = this.std({ color: 0xe0a940, metalness: 1, roughness: 0.3 });
    const silver = this.std({ color: 0xc8ccd4, metalness: 1, roughness: 0.28 });
    this.trophy(g, gold, -0.25, shelves[0]! + 0.006, 0.05, 0.9);
    const bb = this.mesh(new THREE.SphereGeometry(0.075, 32, 24), this.std({ map: this.tex(T.basketball, 512, 256), roughness: 0.75 }), 0.02, shelves[0]! + 0.09, 0.02, g); bb.rotation.set(0.3, 0.6, 0.1);
    this.mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 24), this.std({ color: 0x0a0a0a, roughness: 0.3 }), 0.02, shelves[0]! + 0.016, 0.02, g);
    const fb = this.mesh(new THREE.SphereGeometry(0.06, 32, 24), this.std({ map: this.tex(T.football, 512, 256), roughness: 0.55 }), 0.28, shelves[0]! + 0.075, 0.02, g); fb.scale.set(1.8, 1, 1); fb.rotation.set(0, -0.5, 0.25);
    // your cards on stands
    const cards = d.showcase.slice(0, 3);
    for (let i = 0; i < 3; i += 1) {
      const x = (i - 1) * 0.29;
      const spec = cards[i];
      const face = this.std({ map: spec ? this.tex(T.playerCard(spec), 400, 560) : this.tex(T.emptyStand, 400, 560), roughness: 0.3, metalness: spec ? 0.15 : 0 });
      const edge = this.std({ color: 0xe9e6dd, roughness: 0.6 });
      const card = this.mesh(new THREE.BoxGeometry(0.16, 0.224, 0.004), [edge, edge, edge, edge, face, edge], x, shelves[1]! + 0.13, 0.03, g);
      card.rotation.x = -0.12;
      // acrylic stand
      this.mesh(new THREE.BoxGeometry(0.18, 0.012, 0.06), new THREE.MeshPhysicalMaterial({ color: 0xdfefff, transparent: true, opacity: 0.35, roughness: 0.05 }), x, shelves[1]! + 0.012, 0.035, g, "none");
      this.pick(card, "case");
    }
    // top shelf: the big trophy between two silver ones
    this.trophy(g, gold, 0, shelves[2]! + 0.006, 0, 1.5);
    this.trophy(g, silver, -0.3, shelves[2]! + 0.006, 0.02, 0.8);
    this.trophy(g, silver, 0.3, shelves[2]! + 0.006, 0.02, 0.8);
    this.pick(g, "case");
    // the neon sign above it, and a jersey on each side
    const neon = this.mesh(new THREE.PlaneGeometry(1.0, 0.25), new THREE.MeshBasicMaterial({ map: this.tex(T.sign("BB SPORTS", "#ff3b6b", true), 1024, 256), transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) }), 0, 2.38, -2.97, this.scene, "none");
    this.animated.push((t) => { const flick = Math.sin(t * 31) > 0.985 ? 0.6 : 1; (neon.material as THREE.MeshBasicMaterial).color.setScalar(1.5 * flick); });
    const pink = new THREE.PointLight(0xff3b6b, 1.2, 2.2, 2); pink.position.set(0, 2.35, -2.75); this.scene.add(pink);
    const atlas = new THREE.CanvasTexture(jerseyAtlas()); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = this.maxAniso; this.textures.push(atlas);
    for (const side of [-1, 1]) {
      const fg = new THREE.Group(); fg.position.set(side * 1.0, 1.6, -2.96); this.scene.add(fg);
      this.mesh(new THREE.BoxGeometry(0.5, 0.64, 0.05), this.std({ color: 0x050505, roughness: 0.3 }), 0, 0, 0, fg);
      const t = atlas.clone(); t.needsUpdate = true; t.repeat.set(0.5, 1); t.offset.set(side < 0 ? 0 : 0.5, 0); this.textures.push(t);
      this.mesh(new THREE.PlaneGeometry(0.44, 0.58), this.std({ map: t, roughness: 0.8 }), 0, 0, 0.027, fg, "receive");
      this.mesh(new THREE.PlaneGeometry(0.44, 0.58), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.08, roughness: 0.02 }), 0, 0, 0.03, fg, "none");
      this.mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 12), brass, 0, 0.38, 0.09, fg, "none").rotation.z = Math.PI / 2;
      const pl = new THREE.SpotLight(0xffd8a8, 1.1, 1.3, 0.8, 0.7, 2); pl.position.set(0, 0.4, 0.12); pl.target.position.set(0, -0.1, 0); fg.add(pl, pl.target);
    }
    this.contact(0, 0, -2.75, 1.4, 0.7);
    this.anchors.case = new THREE.Vector3(0, 1.45, -2.6);
  }

  private trophy(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, s: number) {
    const pts = [
      [0.0, 0], [0.06, 0], [0.06, 0.03], [0.045, 0.035], [0.045, 0.05], [0.02, 0.06], [0.012, 0.1], [0.012, 0.14], [0.03, 0.155], [0.035, 0.16],
      [0.05, 0.19], [0.07, 0.25], [0.078, 0.28], [0.072, 0.282], [0.064, 0.25], [0.045, 0.2], [0.0, 0.18],
    ].map(([a, b]) => new THREE.Vector2(a! * s, b! * s));
    const base = this.mesh(new THREE.BoxGeometry(0.12 * s, 0.03 * s, 0.12 * s), this.std({ color: 0x15100c, roughness: 0.35 }), x, y + 0.015 * s, z, parent);
    base.castShadow = true;
    const cup = this.mesh(new THREE.LatheGeometry(pts, 40), mat, x, y + 0.03 * s, z, parent);
    for (const side of [-1, 1]) { const h = this.mesh(new THREE.TorusGeometry(0.03 * s, 0.006 * s, 8, 20, Math.PI * 1.2), mat, x + side * 0.075 * s, y + 0.27 * s, z, parent); h.rotation.z = side > 0 ? -Math.PI * 0.6 : Math.PI * 1.6; }
    return cup;
  }

  private buildShelf(wood: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(-2.82, 0, -1.25); g.rotation.y = Math.PI / 2; this.scene.add(g);
    const W = 1.4, Hh = 2.0, D = 0.34;
    for (const x of [-W / 2, W / 2]) this.mesh(new THREE.BoxGeometry(0.04, Hh, D), wood, x, Hh / 2, 0, g);
    this.mesh(new THREE.BoxGeometry(W, Hh, 0.02), this.std({ color: 0x1b1612, roughness: 0.9 }), 0, Hh / 2, -D / 2, g);
    const levels = [0.08, 0.55, 1.02, 1.49, 1.96];
    for (const y of levels) this.mesh(new THREE.BoxGeometry(W, 0.03, D), wood, 0, y, 0, g);
    const sets = [d.set, ...d.shelf.filter((s) => s.design !== d.set.design)].slice(0, 6);
    // boxes on the lower three shelves, two per shelf; packs standing on the top shelf
    sets.forEach((s, i) => {
      const spec: PackArtSpec = { design: s.design, setName: s.name, setNumber: s.number, setColor: s.color, tagline: "", sport: "nfl", kind: "nfl_off" };
      const box = this.boxMesh(spec, 0.42, 0.27, 0.3);
      const level = levels[Math.floor(i / 2)]!;
      box.position.set((i % 2 ? 0.32 : -0.32), level + 0.015 + 0.135, 0.01);
      box.rotation.y = (i % 2 ? -0.05 : 0.06);
      g.add(box);
    });
    const packs = sets.slice(0, 6);
    packs.forEach((s, i) => {
      const spec: PackArtSpec = { design: s.design, setName: s.name, setNumber: s.number, setColor: s.color, tagline: "", sport: "nfl", kind: "nfl_off" };
      const foil = this.std({ color: 0xc9ced8, metalness: 0.9, roughness: 0.3 });
      const front = this.std({ map: this.tex(T.packFace(spec), 300, 480), roughness: 0.32, metalness: 0.25 });
      const p = this.mesh(new THREE.BoxGeometry(0.15, 0.24, 0.01), [foil, foil, foil, foil, front, foil], -0.55 + i * 0.22, levels[3]! + 0.015 + 0.12, 0.02, g);
      p.rotation.set(-0.08, (i - 2.5) * 0.04, (i % 2 ? 0.03 : -0.03));
    });
    // a sign on top
    this.mesh(new THREE.PlaneGeometry(0.9, 0.2), this.std({ map: this.tex(T.sign("PACKS & BOXES", d.set.color), 512, 112), roughness: 0.5 }), 0, levels[4]! + 0.14, 0.0, g, "none");
    this.pick(g, "shelf");
    this.contact(-2.75, 0, -1.25, 0.6, 1.6);
    this.anchors.shelf = new THREE.Vector3(-2.7, 1.3, -1.25);
  }

  private buildMoments(brass: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(-2.96, 0, 0.95); g.rotation.y = Math.PI / 2; this.scene.add(g);
    const frames: Array<[number, number, number]> = [[0, 1.6, 0.75], [-0.62, 1.35, 0.46], [0.62, 1.35, 0.46]];
    frames.forEach(([x, y, fw], i) => {
      const m = d.moments[i] ?? null;
      const fh = fw * 0.8;
      this.mesh(new THREE.BoxGeometry(fw + 0.06, fh + 0.06, 0.04), this.std({ color: 0x1a120b, roughness: 0.4, metalness: 0.1 }), x, y, 0, g);
      this.mesh(new THREE.PlaneGeometry(fw, fh), this.std({ map: this.tex(T.momentInFrame(m?.spec ?? null, m?.live ?? false), 700, 560), roughness: 0.6 }), x, y, 0.021, g, "receive");
      this.mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.07, roughness: 0.02 }), x, y, 0.024, g, "none");
      this.mesh(new THREE.BoxGeometry(fw * 0.42, 0.03, 0.006), brass, x, y - fh / 2 - 0.07, 0.003, g, "none");
    });
    this.pick(g, "moments");
    this.anchors.moments = new THREE.Vector3(-2.8, 1.55, 0.95);
  }

  private buildTV(black: THREE.Material, wood: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(2.95, 0, -1.25); g.rotation.y = -Math.PI / 2; this.scene.add(g);
    this.mesh(new RoundedBoxGeometry(1.3, 0.76, 0.05, 3, 0.01), black, 0, 1.55, 0, g);
    const scr = new THREE.MeshBasicMaterial({ map: this.tex(T.tvScreen(d.rankings, d.set.color), 1024, 576), toneMapped: false, color: new THREE.Color(0.85, 0.85, 0.85) });
    this.tvMat = scr;
    this.mesh(new THREE.PlaneGeometry(1.24, 0.7), scr, 0, 1.55, 0.027, g, "none");
    const tvLight = new THREE.PointLight(0x7aa0ff, 0.8, 2.2, 2); tvLight.position.set(0, 1.55, 0.5); g.add(tvLight);
    this.animated.push((t) => { tvLight.intensity = 0.7 + 0.15 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 11); });
    // console below with a controller and a little stack of boxes
    this.mesh(new RoundedBoxGeometry(1.5, 0.45, 0.4, 3, 0.015), wood, 0, 0.225, 0.15, g);
    this.mesh(new THREE.BoxGeometry(0.34, 0.06, 0.24), black, -0.35, 0.48, 0.15, g);
    this.mesh(new THREE.BoxGeometry(0.9, 0.06, 0.08), black, 0, 1.12, 0.06, g);
    const pad = this.mesh(new RoundedBoxGeometry(0.15, 0.03, 0.09, 2, 0.012), black, 0.3, 0.47, 0.2, g); pad.rotation.y = 0.3;
    this.pick(g, "tv");
    this.contact(2.75, 0, -1.25, 0.6, 1.7);
    this.anchors.tv = new THREE.Vector3(2.85, 1.55, -1.25);
  }

  private buildDesk(wood: THREE.Material, brass: THREE.Material) {
    const d = this.data;
    const g = new THREE.Group(); g.position.set(2.68, 0, 0.75); g.rotation.y = -Math.PI / 2; this.scene.add(g);
    this.mesh(new RoundedBoxGeometry(1.4, 0.05, 0.62, 3, 0.012), wood, 0, 0.765, 0, g);
    for (const x of [-0.62, 0.62]) this.mesh(new THREE.BoxGeometry(0.06, 0.74, 0.56), wood, x, 0.37, 0, g);
    this.mesh(new THREE.BoxGeometry(1.2, 0.12, 0.02), wood, 0, 0.68, -0.27, g);
    // the binder, open: two padded covers, the page with nine pockets, the rings down the middle
    const cover = this.std({ map: this.tex(T.leather, 256, 256), roughness: 0.7 });
    const bg = new THREE.Group(); bg.position.set(0, 0.79, 0.06); bg.rotation.y = 0.12; g.add(bg);
    this.mesh(new RoundedBoxGeometry(0.31, 0.02, 0.4, 2, 0.008), cover, -0.165, 0, 0, bg);
    this.mesh(new RoundedBoxGeometry(0.31, 0.02, 0.4, 2, 0.008), cover, 0.165, 0, 0, bg);
    const page = this.std({ map: this.tex(T.binderPage(d.binder.specs, d.binder.owned), 560, 720), roughness: 0.35, metalness: 0.05 });
    const pr = this.mesh(new THREE.PlaneGeometry(0.28, 0.37), page, 0.165, 0.0115, 0, bg, "receive"); pr.rotation.x = -Math.PI / 2;
    const pl = this.mesh(new THREE.PlaneGeometry(0.28, 0.37), page, -0.165, 0.0115, 0, bg, "receive"); pl.rotation.x = -Math.PI / 2;
    for (const z of [-0.12, 0, 0.12]) { const ring = this.mesh(new THREE.TorusGeometry(0.018, 0.003, 8, 20, Math.PI), this.std({ color: 0xd8dde4, metalness: 1, roughness: 0.2 }), 0, 0.012, z, bg, "none"); ring.rotation.y = Math.PI / 2; }
    this.pick(bg, "binder");
    // a desk lamp
    const lg = new THREE.Group(); lg.position.set(0.5, 0.79, -0.18); g.add(lg);
    this.mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 24), brass, 0, 0.01, 0, lg);
    const arm = this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 8), brass, 0, 0.2, 0, lg); arm.rotation.z = 0.25;
    const head = this.mesh(new THREE.ConeGeometry(0.07, 0.11, 24, 1, true), this.std({ color: 0x15301f, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }), -0.08, 0.38, 0.04, lg, "none"); head.rotation.z = -0.9;
    const dl = new THREE.SpotLight(0xffd6a0, 1.1, 1.6, 0.8, 0.6, 2); dl.position.set(-0.1, 0.36, 0.04); dl.target.position.set(-0.45, 0, 0.22); lg.add(dl, dl.target);
    // a stack of team loaders and a few packs on the desk
    for (let k = 0; k < 3; k += 1) { const p = this.mesh(new THREE.BoxGeometry(0.1, 0.006, 0.16), this.std({ color: [0xd04a1c, 0x1f3f8f, 0x2b2b30][k]!, roughness: 0.4, metalness: 0.4 }), -0.5, 0.794 + k * 0.007, 0.12, g); p.rotation.y = 0.1 * k; }
    // a chair
    const chair = new THREE.Group(); chair.position.set(0.05, 0, 0.55); g.add(chair);
    this.mesh(new RoundedBoxGeometry(0.48, 0.08, 0.46, 2, 0.03), cover, 0, 0.48, 0, chair);
    this.mesh(new RoundedBoxGeometry(0.48, 0.55, 0.07, 2, 0.03), cover, 0, 0.78, 0.22, chair);
    this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12), this.std({ color: 0x222222, metalness: 0.8, roughness: 0.3 }), 0, 0.23, 0, chair);
    this.mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 5), this.std({ color: 0x1a1a1a, metalness: 0.6, roughness: 0.4 }), 0, 0.03, 0, chair);
    this.contact(2.6, 0, 0.75, 0.9, 1.6);
    this.anchors.binder = new THREE.Vector3(2.7, 0.95, 0.75);
  }

  private buildMail(brass: THREE.Material) {
    const g = new THREE.Group(); g.position.set(2.88, 1.05, 2.1); g.rotation.y = -Math.PI / 2; this.scene.add(g);
    const body = this.std({ color: 0x23324f, metalness: 0.6, roughness: 0.35 });
    this.mesh(new THREE.BoxGeometry(0.34, 0.2, 0.22), body, 0, 0, 0, g);
    const top = this.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 24, 1, false, 0, Math.PI), body, 0, 0.1, 0, g); top.rotation.z = Math.PI / 2; top.rotation.y = Math.PI / 2;
    this.mesh(new THREE.PlaneGeometry(0.2, 0.06), this.std({ map: this.tex(T.sign("TRADES", "#e3b341"), 256, 76), roughness: 0.5 }), 0, 0.0, 0.111, g, "none");
    // the flag: up when a trade is waiting
    const flag = new THREE.Group(); flag.position.set(0.18, 0.02, 0); g.add(flag);
    this.mesh(new THREE.BoxGeometry(0.01, 0.2, 0.02), brass, 0, 0.1, 0, flag, "none");
    this.mesh(new THREE.BoxGeometry(0.01, 0.06, 0.08), this.std({ color: 0xe5262e, roughness: 0.4, emissive: 0x400000 }), 0, 0.19, 0.04, flag, "none");
    this.flag = flag;
    this.setFlag(false);
    // a shelf bracket under it
    this.mesh(new THREE.BoxGeometry(0.4, 0.02, 0.26), this.std({ color: 0x3a2a1c, roughness: 0.5 }), 0, -0.11, 0, g);
    this.pick(g, "mail");
    this.anchors.mail = new THREE.Vector3(2.85, 1.15, 2.1);
  }

  private setFlag(up: boolean) { if (this.flag) this.flag.rotation.x = up ? 0 : -Math.PI / 2; }

  private buildFrontWall(black: THREE.Material) {
    // the door you came in by, and a poster beside it
    const g = new THREE.Group(); g.position.set(-1.2, 0, 2.97); g.rotation.y = Math.PI; this.scene.add(g);
    this.mesh(new THREE.BoxGeometry(0.95, 2.1, 0.06), this.std({ map: this.tex(T.walnut, 256, 512), roughness: 0.5 }), 0, 1.05, 0, g);
    this.mesh(new THREE.SphereGeometry(0.03, 16, 12), this.std({ color: 0xd9b45a, metalness: 1, roughness: 0.3 }), -0.38, 1.0, 0.05, g, "none");
    const p = new THREE.Group(); p.position.set(0.9, 1.55, 2.97); p.rotation.y = Math.PI; this.scene.add(p);
    this.mesh(new THREE.BoxGeometry(0.52, 0.72, 0.03), black, 0, 0, 0, p);
    this.mesh(new THREE.PlaneGeometry(0.48, 0.68), this.std({ map: this.tex(T.poster, 300, 420), roughness: 0.6 }), 0, 0, 0.017, p, "none");
  }

  /* ------------------------------------------------------------- labels */

  private buildLabels() {
    for (const s of STATIONS) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", `Go to ${STATION_LABEL[s]}`);
      b.style.cssText = "position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:none;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,0.22);background:rgba(10,10,14,0.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;font:800 11px/1 var(--font-sans,system-ui);letter-spacing:0.08em;text-transform:uppercase;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.45);-webkit-tap-highlight-color:transparent";
      const dot = document.createElement("span"); dot.style.cssText = "width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,0.5)";
      const text = document.createElement("span"); text.textContent = STATION_LABEL[s];
      b.append(dot, text);
      b.addEventListener("click", (e) => { e.stopPropagation(); this.go(s); });
      this.root.appendChild(b);
      this.labels[s] = b;
    }
    this.refreshLabels();
  }

  private refreshLabels() {
    const d = this.data;
    const flagOn: Partial<Record<Station, string>> = {};
    if (d.packReady) flagOn.table = "Free pack ready";
    if (d.trades > 0) flagOn.mail = `${d.trades} trade${d.trades === 1 ? "" : "s"}`;
    if (d.liveDrops > 0) flagOn.moments = `Moment drop live`;
    for (const s of STATIONS) {
      const b = this.labels[s];
      if (!b) continue;
      const hot = flagOn[s];
      const [dot, text] = [b.children[0] as HTMLElement, b.children[1] as HTMLElement];
      text.textContent = hot ?? STATION_LABEL[s];
      dot.style.background = hot ? d.set.color : "rgba(255,255,255,0.5)";
      dot.className = hot ? "bb-pulse" : "";
      b.style.borderColor = hot ? d.set.color : "rgba(255,255,255,0.22)";
    }
    this.setFlag(d.trades > 0);
  }

  private placeLabels() {
    const home = this.station === null && !this.glide;
    const v = new THREE.Vector3();
    for (const s of STATIONS) {
      const b = this.labels[s];
      const a = this.anchors[s];
      if (!b || !a) continue;
      if (!home) { b.style.display = "none"; continue; }
      v.copy(a).project(this.camera);
      const visible = v.z < 1 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.88;
      if (!visible) { b.style.display = "none"; continue; }
      b.style.display = "flex";
      b.style.left = `${((v.x + 1) / 2) * this.w}px`;
      b.style.top = `${((1 - v.y) / 2) * this.h}px`;
    }
  }

  /* -------------------------------------------------------------- views */

  private homeView(): View {
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    return { pos: HOME_POS.clone(), look: HOME_POS.clone().add(dir), fov: this.homeFov() };
  }
  /** Narrow phones get a wider lens so the room still reads. */
  private homeFov() { const a = this.w / this.h; return a < 0.6 ? 70 : a < 0.9 ? 62 : 52; }

  private applyView(v: View) {
    this.viewNow = { pos: v.pos.clone(), look: v.look.clone(), fov: v.fov };
    this.camera.position.copy(v.pos);
    this.camera.fov = v.fov * (this.w / this.h < 0.6 && this.station ? 1.12 : 1);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(v.look);
  }

  /** Walk to a station (or back to the middle with null). */
  go(s: Station | null) {
    if (this.dead) return;
    if (s === this.station && !this.glide) { if (s) this.opts.onStation(s); return; }
    const from: View = { pos: this.viewNow.pos.clone(), look: this.viewNow.look.clone(), fov: this.viewNow.fov };
    if (s === null) {
      // come back facing the station you were at
      const at = this.station ? this.anchors[this.station] : null;
      if (at) { const dx = at.x - HOME_POS.x, dz = at.z - HOME_POS.z; this.yaw = Math.max(YAW_MIN, Math.min(YAW_MAX, Math.atan2(dx, -dz))); }
    }
    const to = s ? VIEWS[s] : this.homeView();
    this.station = s;
    this.opts.onStation(null);
    if (this.opts.reduced) { this.applyView(to); this.dirty = true; if (s) this.opts.onStation(s); return; }
    const dist = from.pos.distanceTo(to.pos);
    this.glide = { from, to: { pos: to.pos.clone(), look: to.look.clone(), fov: to.fov }, t0: this.clock, d: Math.min(1.25, 0.6 + dist * 0.18), arc: Math.min(0.12, dist * 0.04), done: () => { if (s) this.opts.onStation(s); } };
    this.dirty = true;
  }

  back() { this.go(null); }

  /** New data (badges, rankings) without rebuilding the room. */
  update(data: Partial<RoomData>) {
    Object.assign(this.data, data);
    if (data.rankings && this.tvMat?.map) { const c = (this.tvMat.map as THREE.CanvasTexture).image as HTMLCanvasElement; const g = c.getContext("2d"); if (g) { T.tvScreen(this.data.rankings, this.data.set.color)(g, c.width, c.height); this.tvMat.map.needsUpdate = true; } }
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
    const moving = !!this.glide || !!this.drag || Math.abs(this.yawVel) > 0.0005;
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
      const pos = g.from.pos.clone().lerp(g.to.pos, e); pos.y += Math.sin(Math.PI * e) * g.arc;
      const look = g.from.look.clone().lerp(g.to.look, e);
      this.applyView({ pos, look, fov: g.from.fov + (g.to.fov - g.from.fov) * e });
      if (u >= 1) { this.glide = null; g.done?.(); }
    } else if (this.station === null) {
      if (!this.drag && Math.abs(this.yawVel) > 0.0005) { this.yaw = Math.max(YAW_MIN, Math.min(YAW_MAX, this.yaw + this.yawVel)); this.yawVel *= Math.pow(0.0015, dt); }
      this.applyView(this.homeView());
    }
    for (const a of this.animated) a(t);
    this.composer.render(dt);
    this.placeLabels();
    this.dirty = false;
  }

  /* ------------------------------------------------------------ pointer */

  private onDown = (e: PointerEvent) => {
    try { this.renderer.domElement.setPointerCapture(e.pointerId); } catch { /* ok */ }
    this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, yaw0: this.yaw, pitch0: this.pitch, moved: false, t: performance.now() };
    this.yawVel = 0;
  };
  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const px = d.x; d.x = e.clientX; d.y = e.clientY;
    if (Math.hypot(d.x - d.x0, d.y - d.y0) > 8) d.moved = true;
    if (this.station === null && !this.glide && d.moved) {
      const k = (this.camera.fov * Math.PI) / 180 / this.h * 1.1;
      this.yaw = Math.max(YAW_MIN, Math.min(YAW_MAX, d.yaw0 - (d.x - d.x0) * k));
      this.pitch = Math.max(-0.42, Math.min(0.18, d.pitch0 + (d.y - d.y0) * k * 0.6));
      this.yawVel = -(d.x - px) * k * 0.5;
      this.dirty = true;
    }
  };
  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.moved) {
      // a flick away from a station view takes you back to the middle
      if (this.station && Math.abs(d.x - d.x0) > 60 && !this.glide) this.go(null);
      return;
    }
    const s = this.hit(e.clientX, e.clientY);
    if (s) this.go(s);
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
    if (this.station === null) this.applyView(this.homeView()); else this.applyView(VIEWS[this.station]);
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
  debugView(s: Station | null, yaw = 0) {
    cancelAnimationFrame(this.raf); this.dead = true;
    this.yaw = yaw; this.station = s; this.glide = null;
    this.applyView(s ? VIEWS[s] : this.homeView());
    for (const a of this.animated) a(1.3);
    this.composer.render(0.016);
    this.placeLabels();
  }
  /** Render partway along a glide from the middle to a station. */
  debugGlide(s: Station, u: number, yaw = 0) {
    cancelAnimationFrame(this.raf); this.dead = true;
    this.yaw = yaw; this.station = null;
    const from = this.homeView(), to = VIEWS[s];
    const e = ease(u);
    const pos = from.pos.clone().lerp(to.pos, e); pos.y += Math.sin(Math.PI * e) * 0.1;
    this.applyView({ pos, look: from.look.clone().lerp(to.look, e), fov: from.fov + (to.fov - from.fov) * e });
    this.composer.render(0.016);
  }
}
