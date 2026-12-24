/**
 * Opening a pack inside the Card Room, in 3D (Cards 3.0 preview).
 *
 * The pack and cards are real objects in the room's scene, lit by the room and
 * caught by its bloom, instead of a flat layer over it:
 *
 *   drop    the pack falls into the light on the mat, bounces, kicks up dust,
 *           then rises into your hands
 *   pack    drag across the top: the strip peels and sparks fly from the tear;
 *           it tears off and light pours out of the pack
 *   stack   the cards slide up out of the pack, which drops to the table; their
 *           edges show what kind of cards they are
 *   reveal  each tap turns the next card: big cards get a tell first (the room
 *           goes black, the edges glow, the card shakes and rises, motes pull
 *           in), then spin round and land with rays, a burst and a flash of
 *           color through the room. Drag to tilt the card in the light.
 *   spread  every card lies on the mat
 *
 * Framework-free like room-hub.ts; the hub hands over its scene and camera
 * through OpeningHost and calls `hook` every frame while this runs.
 */
import * as THREE from "three";

import type { PackArtSpec } from "@/lib/card-art";
import { cardFlip, cardsSlide, cardTap, crinkle, facet, glints, heartbeat, packLand, riser, settle, sting, tearBit, tearDone } from "@/lib/card-sound3";
import { haptic } from "@/lib/haptics";
import { drawFace, ready } from "@/lib/card4";
import { teamHex, vivid } from "@/lib/card4/looks";
import { CORE, CORE_COLORS, faceOf, FX_OF, GLOW, WEIGHT, paintPackFace, paintTableBack, paintTableFace, type TableCard, type TableStage } from "../break-table";
import { BURST, FX_SEC, type FxKind } from "../table-fx";
import { radialGlow } from "../stage/glow-tex";
import type { OpeningArt } from "../stage/opening-art";
import { FoilPack } from "./foil-pack";
import { amber, asPainted, cardShape, Shade, Shards, SmokePlume } from "./opening-parts";
import { drawPackPrint3, PACK3_H, PACK3_W } from "@/lib/card-print3";

/** Where the camera sits for an opening: leaning in over the mat (the hub glides here first). */
export const OPEN_POS = new THREE.Vector3(0, 1.85, 3.05);
export const OPEN_LOOK = new THREE.Vector3(0, 0.26, -0.2);
export const OPEN_FOV = 52;
/**
 * How far in front of the camera to hold the cards so a revealed card fills about three quarters
 * of the screen's width on this screen shape (tall phones need it further away).
 */
export function holdFor(aspect: number): number {
  const tanV = Math.tan(((OPEN_FOV * (aspect < 0.62 ? 1.1 : 1)) * Math.PI) / 360);
  const d = 0.227 / (0.74 * 2 * tanV * Math.max(0.3, aspect)) + 0.07;
  return Math.max(0.45, Math.min(0.8, d));
}

/** The mat on the break table (its centre, top surface). */
const MAT = new THREE.Vector3(0, 0.783, 1.52);

export interface OpeningHost {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  dom: HTMLElement;
  env: THREE.Texture | null;
  /** The Cards 4 art. With it the pack is torn foil; without it, the earlier box-shaped pack. */
  art?: OpeningArt | null | undefined;
  /** Light the table from a point above it (Cards 4 stage). */
  tableGlow?: ((at: THREE.Vector3, color: THREE.Color, strength: number) => void) | undefined;
  anisotropy?: number | undefined;
  size(): { w: number; h: number };
  setCam(pos: THREE.Vector3, look: THREE.Vector3, fov: number): void;
  setMood(dim: number, color?: string): void;
  pulse(color: string, strength: number): void;
  /** Call fn every frame (dt in seconds) until the returned function is called; the hub keeps drawing meanwhile. */
  hook(fn: (dt: number) => void): () => void;
}

export interface RoomOpeningOptions {
  pack: PackArtSpec;
  /** Reveal order: first card first, best card last. May be empty and come later through setCards (the pack can drop while the server opens it). */
  cards: TableCard[];
  setColor: string;
  tilt?: (() => { x: number; y: number } | null) | undefined;
  onStage?: ((s: TableStage) => void) | undefined;
  onCaption?: ((title: string, sub: string) => void) | undefined;
  reduced?: boolean | undefined;
  /** How far in front of the camera held cards float (metres). Smaller = bigger on screen. */
  holdDist?: number | undefined;
}

/* sizes, in metres: held cards are display-size so they fill the screen; on the mat they shrink */
const CW = 0.2, CH = 0.28, CT = 0.005;
const PW = 0.22, PH = 0.352, PT = 0.018, STRIP = 0.12;
const FLAT_S = 0.62;
/** Cards 4: a card at rest looks exactly as it was drawn (1); landing flares it for a moment. */
const FACE_LIGHT = 1;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeIn = (u: number) => u * u * u;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u: number) => { const c1 = 1.6, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const bounce = (u: number) => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) { const v = u - 1.5 / d; return n * v * v + 0.75; } if (u < 2.5 / d) { const v = u - 2.25 / d; return n * v * v + 0.9375; } const v = u - 2.625 / d; return n * v * v + 0.984375; };

interface Tween { o: Record<string, number>; k: string; from: number; to: number; t0: number; d: number; ease: (u: number) => number; done?: (() => void) | undefined }
/** Where a thing is: a point, how much it is turned from flat-on-the-table (0) to facing you (1), its own spin, its size. */
interface Pose { x: number; y: number; z: number; face: number; rx: number; ry: number; rz: number; s: number }
interface Card3 {
  card: TableCard;
  g: THREE.Group;
  spin: THREE.Group;
  pose: Pose;
  face: HTMLCanvasElement;
  faceTex: THREE.CanvasTexture;
  faceMat: THREE.MeshPhysicalMaterial;
  sideMat: THREE.MeshStandardMaterial;
  wgt: 0 | 1 | 2 | 3;
  glow: string;
  live: boolean;
  slot: number;
  /** A glint running across the face (Chrome's landing), 0…1; −1 = none. */
  sweep: number;
  /** Drawn with the Cards 4 face. */
  face4: boolean;
}

/* ------------------------------------------------------------ sparks */

/** Additive points with velocity, drag and gravity: dust, foil from the tear, bursts, motes. */
class Sparks {
  readonly points: THREE.Points;
  private n: number;
  private pos: Float32Array;
  private col: Float32Array;
  private vel: Float32Array;
  private base: Float32Array;
  private life: Float32Array;
  private age: Float32Array;
  private grav: Float32Array;
  private pull: Array<THREE.Vector3 | null>;
  private next = 0;

  constructor(n: number, sprite: THREE.Texture, size: number) {
    this.n = n;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.base = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.age = new Float32Array(n).fill(9); this.grav = new Float32Array(n); this.pull = new Array(n).fill(null);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    const mat = new THREE.PointsMaterial({ size, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  emit(at: THREE.Vector3, count: number, colors: string[], o: { speed: number; spread?: THREE.Vector3; dir?: THREE.Vector3; life?: number; gravity?: number; jitter?: number; pull?: THREE.Vector3; bright?: number }) {
    const c = new THREE.Color();
    for (let k = 0; k < count; k += 1) {
      const i = this.next; this.next = (this.next + 1) % this.n;
      const j = o.jitter ?? 0;
      this.pos[i * 3] = at.x + (Math.random() - 0.5) * j; this.pos[i * 3 + 1] = at.y + (Math.random() - 0.5) * j; this.pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * j;
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      if (o.spread) v.multiply(o.spread);
      if (o.dir) v.add(o.dir);
      v.multiplyScalar(o.speed * (0.35 + Math.random() * 0.75));
      this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
      c.set(colors[k % colors.length]!).multiplyScalar(o.bright ?? 1.6);
      this.base[i * 3] = c.r; this.base[i * 3 + 1] = c.g; this.base[i * 3 + 2] = c.b;
      this.life[i] = (o.life ?? 1.2) * (0.6 + Math.random() * 0.6); this.age[i] = 0; this.grav[i] = o.gravity ?? 1.2;
      this.pull[i] = o.pull ? o.pull.clone() : null;
    }
  }

  update(dt: number) {
    for (let i = 0; i < this.n; i += 1) {
      if (this.age[i]! >= this.life[i]!) { this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; continue; }
      this.age[i]! += dt;
      const p = this.pull[i];
      if (p) {
        // motes drift in towards the card
        this.vel[i * 3]! += (p.x - this.pos[i * 3]!) * 6 * dt; this.vel[i * 3 + 1]! += (p.y - this.pos[i * 3 + 1]!) * 6 * dt; this.vel[i * 3 + 2]! += (p.z - this.pos[i * 3 + 2]!) * 6 * dt;
      }
      const drag = Math.pow(0.35, dt);
      this.vel[i * 3]! *= drag; this.vel[i * 3 + 1]! = this.vel[i * 3 + 1]! * drag - this.grav[i]! * dt; this.vel[i * 3 + 2]! *= drag;
      this.pos[i * 3]! += this.vel[i * 3]! * dt; this.pos[i * 3 + 1]! += this.vel[i * 3 + 1]! * dt; this.pos[i * 3 + 2]! += this.vel[i * 3 + 2]! * dt;
      const u = this.age[i]! / this.life[i]!;
      const a = u < 0.1 ? u / 0.1 : 1 - (u - 0.1) / 0.9;
      const tw = 0.75 + 0.25 * Math.sin(this.age[i]! * 40 + i);
      this.col[i * 3] = this.base[i * 3]! * a * tw; this.col[i * 3 + 1] = this.base[i * 3 + 1]! * a * tw; this.col[i * 3 + 2] = this.base[i * 3 + 2]! * a * tw;
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose() { this.points.geometry.dispose(); (this.points.material as THREE.Material).dispose(); }
}

/* ----------------------------------------------------------- opening */

export class RoomOpening {
  private host: OpeningHost;
  private opts: RoomOpeningOptions;
  private root = new THREE.Group();
  private disposables: Array<{ dispose: () => void }> = [];
  private t = 0;
  private tweens: Tween[] = [];
  private timers: Array<{ at: number; fn: () => void }> = [];
  private stage: TableStage = "drop";
  private dead = false;
  private unhook: () => void = () => undefined;
  // the camera, relative to the opening view
  private f = new THREE.Vector3();
  private r = new THREE.Vector3();
  private u = new THREE.Vector3();
  private qHold = new THREE.Quaternion();
  private qFlat = new THREE.Quaternion();
  private hold = new THREE.Vector3();
  private cam = { push: 0, lift: 0, swing: 0, shake: 0, spread: 0, fov: 0 };
  // pack
  private pack!: THREE.Group;
  private packPose: Pose = { x: 0, y: 0, z: 0, face: 0, rx: 0, ry: 0, rz: 0, s: 1 };
  private strip!: THREE.Group;
  private stripPivot!: THREE.Group;
  private foil: FoilPack | null = null;
  private mouthOpen = { v: 0 };
  private smoke: SmokePlume | null = null;
  private shades: Shade[] = [];
  private packCanvas = document.createElement("canvas");
  private packTex: THREE.CanvasTexture[] = [];
  private tear = { p: 0, dir: 1, done: false, last: 0 };
  private stripFly: { v: THREE.Vector3; w: THREE.Vector3; pos: THREE.Vector3 } | null = null;
  private packLight = { v: 0 };
  private packShade: Shade | null = null;
  private shards: Shards | null = null;
  /** The hot line where the foil is coming apart, and the flash as it gives. */
  private seam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  private pop = { v: 0, heat: 0 };
  private packGlow!: THREE.Mesh;
  private packRays!: THREE.Group;
  // cards
  private cards: Card3[] = [];
  private cardShades: Shade[] = [];
  private faceBeat = -1;
  private next = 0;
  private focus: Card3 | null = null;
  private busy = true;
  private waitingForCards = false;
  private alpha!: THREE.CanvasTexture;
  // effects
  private sparks!: Sparks;
  private dust!: Sparks;
  private halo!: THREE.Mesh;
  private rays!: THREE.Group;
  private ring!: THREE.Mesh;
  private fx = { halo: 0, rays: 0, ring: 0, ringS: 0, tell: 0, shake: 0 };
  private fxColor = new THREE.Color(1, 1, 1);
  private key!: THREE.SpotLight;
  private rim!: THREE.PointLight;
  private under!: THREE.PointLight;
  /** A burst of the card's colour that lights the card, the table and the stage when it lands. */
  private flash!: THREE.PointLight;
  /** The light inside the pack once it's open. */
  private mouth = new THREE.PointLight(0xffffff, 0, 1.0, 2);
  // input
  private drag: { id: number; x0: number; y0: number; x: number; y: number; moved: boolean; onTop: boolean } | null = null;
  private tiltNow = { x: 0, y: 0 };
  private tiltGoal = { x: 0, y: 0 };

  constructor(host: OpeningHost, opts: RoomOpeningOptions) {
    this.host = host; this.opts = opts;
    this.f.copy(OPEN_LOOK).sub(OPEN_POS).normalize();
    this.r.crossVectors(this.f, new THREE.Vector3(0, 1, 0)).normalize();
    this.u.crossVectors(this.r, this.f).normalize();
    this.hold.copy(OPEN_POS).addScaledVector(this.f, opts.holdDist ?? 0.64);
    this.qHold.setFromRotationMatrix(new THREE.Matrix4().makeBasis(this.r, this.u, this.f.clone().negate()));
    this.qFlat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)));
    host.scene.add(this.root);
    this.build();
    host.dom.addEventListener("pointerdown", this.onDown);
    host.dom.addEventListener("pointermove", this.onMove);
    host.dom.addEventListener("pointerup", this.onUp);
    host.dom.addEventListener("pointercancel", this.onUp);
    this.unhook = host.hook(this.frame);
    host.setMood(0.82, opts.setColor);
    if (opts.reduced) { this.skip(); return; }
    this.dropPack();
  }

  /* ------------------------------------------------------------ setup */

  private sprite(): THREE.Texture {
    const t = radialGlow(64, 0.9, 2.4); this.disposables.push(t);
    return t;
  }


  private build() {
    const spr = this.sprite();
    // rounded corners for card faces and backs
    const ac = document.createElement("canvas"); ac.width = 200; ac.height = 280;
    const ag = ac.getContext("2d")!; ag.fillStyle = "#000"; ag.fillRect(0, 0, 200, 280); ag.fillStyle = "#fff"; ag.beginPath(); ag.roundRect(1, 1, 198, 278, 11); ag.fill();
    this.alpha = new THREE.CanvasTexture(ac); this.disposables.push(this.alpha);

    // lights of our own: a key from above your shoulder, a rim behind the card, a glow under it
    this.key = new THREE.SpotLight(0xfff1dc, 1.1, 3, 0.5, 0.7, 2);
    this.key.position.copy(OPEN_POS).addScaledVector(this.u, 0.55).addScaledVector(this.r, 0.35).addScaledVector(this.f, 0.1);
    this.key.target.position.copy(this.hold);
    this.rim = new THREE.PointLight(0xffffff, 0, 1.4, 2);
    this.rim.position.copy(this.hold).addScaledVector(this.f, 0.22).addScaledVector(this.u, 0.12);
    this.under = new THREE.PointLight(0xffffff, 0, 1.2, 2);
    this.under.position.copy(MAT).add(new THREE.Vector3(0, 0.12, 0.1));
    this.root.add(this.key, this.key.target, this.rim, this.under);

    // effects
    this.sparks = new Sparks(700, spr, 0.011); this.root.add(this.sparks.points); this.disposables.push(this.sparks);
    this.dust = new Sparks(160, spr, 0.03); this.root.add(this.dust.points); this.disposables.push(this.dust);
    const radial = (inner: string) => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!; const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, inner); gr.addColorStop(0.18, "rgba(255,255,255,0.4)"); gr.addColorStop(0.42, "rgba(255,255,255,0.08)"); gr.addColorStop(0.5, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); this.disposables.push(t); return t; };
    const add = (m: THREE.Mesh) => { m.renderOrder = 4; this.root.add(m); return m; };
    const addMat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    this.halo = add(new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), addMat(radial("rgba(255,255,255,1)"))));
    this.halo.visible = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.2, 96), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
    this.disposables.push(this.ring.geometry, this.ring.material as THREE.Material);
    const rayTex = (() => { const c = document.createElement("canvas"); c.width = 32; c.height = 256; const g = c.getContext("2d")!; const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(10, 256); g.lineTo(22, 256); g.lineTo(32, 0); g.lineTo(0, 0); g.fill(); const t = new THREE.CanvasTexture(c); this.disposables.push(t); return t; })();
    this.rays = new THREE.Group(); this.root.add(this.rays); this.rays.visible = false;
    for (let k = 0; k < 14; k += 1) {
      const len = 0.55 + (k % 3) * 0.18;
      const geo = new THREE.PlaneGeometry(0.05 + (k % 2) * 0.03, len); geo.translate(0, len / 2, 0);
      const m = new THREE.Mesh(geo, addMat(rayTex)); m.rotation.z = (k / 14) * Math.PI * 2; m.renderOrder = 3;
      this.rays.add(m);
    }
    // the pack's own light, for when it's open
    this.flash = new THREE.PointLight(0xffffff, 0, 1.6, 2);
    this.root.add(this.flash);
    this.packGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.6), addMat(radial("rgba(255,255,255,1)")));
    this.packRays = new THREE.Group();
    for (let k = 0; k < 7; k += 1) {
      const len = 0.35 + (k % 3) * 0.12;
      const geo = new THREE.PlaneGeometry(0.035, len); geo.translate(0, len / 2, 0);
      const m = new THREE.Mesh(geo, addMat(rayTex)); m.rotation.z = (k - 3) * 0.22; m.position.x = (k - 3) * 0.025;
      this.packRays.add(m);
    }

    this.buildPack();
    if (this.opts.cards.length) this.buildCards(this.opts.cards);
  }

  private buildPack() {
    const g = new THREE.Group(); this.pack = g; this.root.add(g);
    if (this.host.art) {
      this.foil = new FoilPack(this.host.art, this.opts.pack, this.host.env, { w: PW, h: PH, strip: STRIP, anisotropy: Math.min(8, this.host.anisotropy ?? 4) });
      this.disposables.push(this.foil);
      g.add(this.foil.body);
      this.stripPivot = new THREE.Group(); this.stripPivot.position.set(-PW / 2, PH / 2 - PH * STRIP, 0); g.add(this.stripPivot);
      this.strip = this.foil.strip; this.strip.position.set(PW / 2, PH * STRIP / 2, 0); this.stripPivot.add(this.strip);
      this.packShade = this.shade(PW * 1.15, PH * 1.1);
      if (this.host.art.smoke) { this.smoke = new SmokePlume(this.host.art.smoke); this.root.add(this.smoke.mesh); this.disposables.push(this.smoke); }
      this.shards = new Shards(150, this.host.env); this.root.add(this.shards.mesh); this.disposables.push(this.shards);
      this.buildSeam(g);
      this.buildPackLight(g);
      return;
    }
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    const pw = Math.round(330 * d), ph = Math.round(pw * 1.6);
    this.packCanvas.width = pw; this.packCanvas.height = ph;
    if (!paintPackFace(this.packCanvas, this.opts.pack, pw, ph, 0, 0, 0)) {
      // no GPU look yet: the plain print, so the pack is never blank
      const g2 = this.packCanvas.getContext("2d");
      if (g2) { g2.setTransform(pw / PACK3_W, 0, 0, ph / PACK3_H, 0, 0); drawPackPrint3(g2, this.opts.pack); }
    }
    const tex = (repeatY: number, offY: number) => { const t = new THREE.CanvasTexture(this.packCanvas); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1, repeatY); t.offset.set(0, offY); this.packTex.push(t); this.disposables.push(t); return t; };
    const foil = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.9, roughness: 0.3, envMap: this.host.env, envMapIntensity: 0.25 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.85, roughness: 0.35, envMap: this.host.env, envMapIntensity: 0.2 });
    const front = (t: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.25, envMap: this.host.env, envMapIntensity: 0.08 });
    const bodyH = PH * (1 - STRIP);
    const body = new THREE.Mesh(new THREE.BoxGeometry(PW, bodyH, PT), [foil, foil, foil, foil, front(tex(1 - STRIP, 0)), backMat]);
    body.position.y = -PH / 2 + bodyH / 2;
    body.castShadow = true;
    g.add(body);
    // crimped seams along the bottom
    const crimp = new THREE.Mesh(new THREE.BoxGeometry(PW, 0.012, PT * 0.5), foil); crimp.position.y = -PH / 2 + 0.006; g.add(crimp);
    // the strip above the tear, hinged at the end you tear from
    this.stripPivot = new THREE.Group(); this.stripPivot.position.set(-PW / 2, PH / 2 - PH * STRIP, 0); g.add(this.stripPivot);
    this.strip = new THREE.Group(); this.strip.position.set(PW / 2, PH * STRIP / 2, 0); this.stripPivot.add(this.strip);
    const sm = new THREE.Mesh(new THREE.BoxGeometry(PW, PH * STRIP, PT * 0.6), [foil, foil, foil, foil, front(tex(STRIP, 1 - STRIP)), backMat]);
    sm.castShadow = true;
    this.strip.add(sm);
    this.buildPackLight(g);
  }

  /** A soft shadow that follows something over the table (the Cards 4 stage has no live lamp to cast one). */
  private shade(w: number, h: number): Shade {
    const s = new Shade(w, h, MAT.y + 0.0026); this.shades.push(s); this.root.add(s.mesh); this.disposables.push(s);
    return s;
  }

  /** The light inside the pack, shown once it's open. */
  private buildPackLight(g: THREE.Group) {
    this.packGlow.position.set(0, PH / 2 - PH * STRIP + (this.foil ? 0.03 : 0.05), this.foil ? -0.022 : 0.01); g.add(this.packGlow); this.packGlow.visible = false;
    this.mouth.position.set(0, PH / 2 - PH * STRIP + (this.foil ? 0 : 0.04), this.foil ? 0.002 : 0.06); g.add(this.mouth);
    this.packRays.position.set(0, PH / 2 - PH * STRIP - (this.foil ? 0.03 : 0), this.foil ? -0.004 : 0); g.add(this.packRays); this.packRays.visible = false;
    for (const m of this.packRays.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0;
  }

  /** Light escaping along the tear: white hot in the middle, the pack's colour around it. */
  private buildSeam(g: THREE.Group) {
    this.seam = new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.5, PW * 1.5), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { from: { value: 0 }, to: { value: 0 }, heat: { value: 0 }, pop: { value: 0 }, time: { value: 0 }, color: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: "varying vec2 p; void main() { p = (uv - 0.5) * 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `precision highp float; varying vec2 p; uniform float from, to, heat, pop, time; uniform vec3 color;
        void main() {
          float dx = max(max(from - p.x, p.x - to), 0.0), y = p.y + sin(p.x * 90.0) * 0.0025 + sin(p.x * 37.0) * 0.003, d = length(vec2(dx, y));
          float edge = smoothstep(0.75, 0.45, max(abs(p.x), abs(p.y)));
          float line = exp(-d * 260.0) * 3.2 + exp(-d * 46.0) * 0.55;
          float tip = exp(-length(vec2(p.x - (heat > 0.0 ? to : from), y)) * 70.0) * 2.4;
          // shafts of light fanning up out of the opening
          float a = atan(p.x, max(p.y + 0.10, 0.001)); float fan = pow(0.5 + 0.5 * sin(a * 19.0 + time * 1.3), 3.0) * 0.6 + pow(0.5 + 0.5 * sin(a * 43.0 - time * 2.1), 4.0) * 0.5;
          float up = smoothstep(-0.01, 0.05, p.y) * exp(-max(p.y, 0.0) * 5.5) * smoothstep(1.15, 0.2, abs(a)) * fan;
          vec3 c = color * (line * heat + tip * heat + up * pop * 2.6 + exp(-d * 16.0) * pop * 1.5) + vec3(1.0, 0.97, 0.92) * (exp(-d * 300.0) * 4.0 * heat + exp(-d * 60.0) * pop * 2.2);
          gl_FragColor = vec4(c * edge, 1.0); }`,
    }));
    this.seam.position.set(0, PH / 2 - PH * STRIP, 0.012); this.seam.renderOrder = 6; this.seam.visible = false; g.add(this.seam);
    this.disposables.push(this.seam.geometry, this.seam.material);
  }

  /** The pack's cards, once the server has opened it. The tear waits for them if it gets there first. */
  setCards(cards: TableCard[]) {
    if (this.dead || this.cards.length || !cards.length) return;
    this.buildCards(cards);
    if (this.waitingForCards) { this.waitingForCards = false; this.afterTear(); }
  }

  private buildCards(list: TableCard[]) {
    const n = list.length;
    // the Cards 4 pack is painted once, not every frame, which leaves room for sharper cards
    const d = this.host.art ? Math.min(2, window.devicePixelRatio || 1) * 1.23 : Math.min(1.5, window.devicePixelRatio || 1);
    list.forEach((card, i) => {
      const g = new THREE.Group(); this.root.add(g);
      const spin = new THREE.Group(); g.add(spin);
      const face = document.createElement("canvas");
      paintTableFace(face, card, Math.round(260 * d), Math.round(364 * d), 0, 0, 0);
      const faceTex = new THREE.CanvasTexture(face); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
      const backC = document.createElement("canvas"); paintTableBack(backC, card, Math.round(220 * d), Math.round(308 * d));
      const backTex = new THREE.CanvasTexture(backC); backTex.colorSpace = THREE.SRGBColorSpace;
      const wgt = card.paint ? 0 : WEIGHT[card.finish];
      const glow = card.paint ? "#bcd7ee" : GLOW[card.finish];
      const core = card.paint ? "#bcd7ee" : CORE_COLORS[CORE[card.finish]][0];
      const faceMat = new THREE.MeshPhysicalMaterial({ map: faceTex, emissiveMap: faceTex, emissive: 0xffffff, emissiveIntensity: 0.08, roughness: 0.3, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.22, envMap: this.host.env, envMapIntensity: 0.07, alphaMap: this.alpha, alphaTest: 0.5 });
      const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.45, metalness: 0.05, envMap: this.host.env, envMapIntensity: 0.06, alphaMap: this.alpha, alphaTest: 0.5, emissiveMap: backTex, emissive: 0xffffff, emissiveIntensity: 0.05 });
      const sideMat = new THREE.MeshStandardMaterial({ color: core, roughness: card.paint ? 0.05 : 0.4, metalness: CORE[card.finish] === "gold" && !card.paint ? 0.9 : 0.1, emissive: new THREE.Color(glow), emissiveIntensity: 0, transparent: Boolean(card.paint), opacity: card.paint ? 0.7 : 1 });
      const art = Boolean(this.host.art);
      if (art) {
        // real rounded edges instead of a cut-out, a print that keeps its blacks, and a clear coat that catches the studio lamps
        for (const m of [faceMat, backMat]) { m.alphaMap = null; m.alphaTest = 0; m.map = null; m.color.setScalar(0.004); asPainted(m); }
        faceMat.emissiveIntensity = FACE_LIGHT; faceMat.envMapIntensity = 0.22; faceMat.roughness = 0.7; faceMat.clearcoat = 0.35; faceMat.clearcoatRoughness = 0.10;
        backMat.emissiveIntensity = FACE_LIGHT; backMat.envMapIntensity = 0.45;
        faceTex.anisotropy = backTex.anisotropy = Math.min(8, this.host.anisotropy ?? 4);
        sideMat.envMap = this.host.env; sideMat.envMapIntensity = 0.7;
      }
      const mesh = art ? new THREE.Mesh(cardShape(CW, CH, CT * 0.7, 0.0085), [faceMat, backMat, sideMat]) : new THREE.Mesh(new THREE.BoxGeometry(CW, CH, CT), [sideMat, sideMat, sideMat, sideMat, faceMat, backMat]);
      mesh.castShadow = true;
      spin.add(mesh);
      this.disposables.push(faceTex, backTex, faceMat, backMat, sideMat, mesh.geometry);
      // stacked inside the pack, face away from you, the top card first
      const pose: Pose = { x: this.hold.x, y: this.hold.y, z: this.hold.z, face: 1, rx: 0, ry: Math.PI, rz: 0, s: 0.92 };
      if (art) this.cardShades.push(this.shade(CW * 1.12, CH * 1.1));
      const c: Card3 = { card, g, spin, pose, face, faceTex, faceMat, sideMat, wgt, glow, live: false, slot: i, sweep: -1, face4: false };
      // a face whose art arrives late is painted again as soon as it does
      const paintNow = () => void ready(faceOf(card), face.width).then((ok) => {
        if (!ok || this.dead) return;
        const r = drawFace(face, face.width, face.height, faceOf(card), { tilt: [0, 0], time: 0 });
        if (r === "wait") { setTimeout(paintNow, 60); return; }
        if (r) { c.face4 = true; faceTex.needsUpdate = true; }
      });
      paintNow();
      g.visible = false;
      this.cards.push(c);
      void n;
    });
  }

  /* ------------------------------------------------------------- clock */

  private to(o: object, props: Record<string, number>, d: number, opt: { ease?: (u: number) => number; delay?: number; done?: () => void } = {}) {
    const rec = o as Record<string, number>;
    const keys = Object.keys(props);
    keys.forEach((k, i) => {
      this.tweens = this.tweens.filter((tw) => !(tw.o === rec && tw.k === k));
      this.tweens.push({ o: rec, k, from: rec[k] ?? 0, to: props[k]!, t0: this.t + (opt.delay ?? 0), d: Math.max(0.001, d), ease: opt.ease ?? easeInOut, done: i === keys.length - 1 ? opt.done : undefined });
    });
  }
  private after(sec: number, fn: () => void) { this.timers.push({ at: this.t + sec, fn }); }

  private frame = (dt: number) => {
    if (this.dead) return;
    this.t += dt;
    const t = this.t;
    // tweens start from where the value is when their delay ends
    const done: Array<() => void> = [];
    this.tweens = this.tweens.filter((tw) => {
      if (t < tw.t0) { tw.from = tw.o[tw.k] ?? tw.from; return true; }
      const u = clamp((t - tw.t0) / tw.d, 0, 1);
      tw.o[tw.k] = tw.from + (tw.to - tw.from) * tw.ease(u);
      if (u >= 1) { if (tw.done) done.push(tw.done); return false; }
      return true;
    });
    const due = this.timers.filter((x) => x.at <= t); this.timers = this.timers.filter((x) => x.at > t);
    for (const fn of done) fn();
    for (const x of due) x.fn();

    // tilt: your finger or the phone, else a slow sway
    const gyro = this.opts.tilt?.() ?? null;
    const goal = this.drag && this.drag.moved && !this.drag.onTop ? this.tiltGoal : gyro ?? { x: Math.sin(t * 0.7) * 0.25, y: Math.sin(t * 0.53) * 0.18 };
    this.tiltNow.x += (goal.x - this.tiltNow.x) * (1 - Math.pow(0.002, dt));
    this.tiltNow.y += (goal.y - this.tiltNow.y) * (1 - Math.pow(0.002, dt));

    this.updatePack(dt);
    this.updateCards();
    this.updateFx(dt);
    this.sparks.update(dt);
    this.dust.update(dt);
    this.updateCam();
  };

  private place(g: THREE.Object3D, p: Pose, spin?: THREE.Object3D) {
    g.position.set(p.x, p.y, p.z);
    g.quaternion.copy(this.qFlat).slerp(this.qHold, clamp(p.face, 0, 1));
    g.scale.setScalar(p.s);
    const s = spin ?? g;
    if (spin) spin.rotation.set(p.rx, p.ry, p.rz);
    else { const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx, p.ry, p.rz)); s.quaternion.multiply(e); }
  }

  private updatePack(dt: number) {
    const p = this.packPose;
    const live = this.stage === "pack" || this.stage === "drop";
    const sway = live && this.stage === "pack" ? 1 : 0;
    this.place(this.pack, { ...p, rx: p.rx - this.tiltNow.y * 0.35 * sway, ry: p.ry + this.tiltNow.x * 0.45 * sway, y: p.y + Math.sin(this.t * 1.6) * 0.006 * sway });
    this.packShade?.follow(this.pack, this.packPose.s, 1 - clamp(p.face, 0, 1));
    if (this.foil) this.foil.pose(this.tear.p, this.tear.dir, this.mouthOpen.v);
    else if (live && this.packCanvas.width > 8 && Math.floor(this.t * 30) !== Math.floor((this.t - dt) * 30)) {
      if (paintPackFace(this.packCanvas, this.opts.pack, this.packCanvas.width, this.packCanvas.height, this.tiltNow.x, this.tiltNow.y, this.t)) for (const tx of this.packTex) tx.needsUpdate = true;
    }
    // the strip peels back with the tear, then flies
    if (this.stripFly) {
      const s = this.stripFly;
      s.v.y -= 2.2 * dt;
      s.pos.addScaledVector(s.v, dt);
      this.strip.position.copy(s.pos);
      this.strip.rotation.x += s.w.x * dt; this.strip.rotation.y += s.w.y * dt; this.strip.rotation.z += s.w.z * dt;
    } else {
      const k = this.foil ? 0 : this.tear.p;
      this.stripPivot.rotation.set(-k * 1.3, 0, (this.tear.dir > 0 ? 1 : -1) * k * 0.25);
    }
    const pl = this.packLight.v;
    this.smoke?.update(dt, this.fxColor); this.shards?.update(dt);
    if (this.seam) {
      const q = this.pop, u = this.seam.material.uniforms, on = this.tear.p, half = 0.455;
      // the line stays hot while you tear, cools if you stop, and is gone by the time the cards slide past it
      q.heat += ((this.tear.done ? (this.stage === "stack" ? 0 : this.packLight.v) : on > 0.01 ? (this.t - this.tear.last < 0.25 ? 1 : 0.55) : 0) - q.heat) * (1 - Math.pow(0.001, dt));
      const a = -half, b = -half + on * half * 2; u["from"]!.value = this.tear.dir > 0 ? a : -b; u["to"]!.value = this.tear.dir > 0 ? b : -a;
      u["heat"]!.value = q.heat * (0.9 + 0.1 * Math.sin(this.t * 31)); u["pop"]!.value = q.v; u["time"]!.value = this.t; amber((u["color"]!.value as THREE.Color).copy(this.fxColor)); this.seam.visible = q.heat > 0.01 || q.v > 0.01;
    }
    // Cards 4 keeps the light in the pack's mouth: enough to see it glow, never enough to hide the pack
    const soft = this.foil ? 0.5 : 1;
    this.mouth.color.copy(this.fxColor); this.mouth.intensity = pl * (this.foil ? 0.35 : 2.2) * (0.85 + 0.15 * Math.sin(this.t * 9));
    (this.packGlow.material as THREE.MeshBasicMaterial).opacity = pl * soft * (0.8 + 0.2 * Math.sin(this.t * 9));
    (this.packGlow.material as THREE.MeshBasicMaterial).color.copy(this.fxColor);
    this.packRays.children.forEach((m, i) => {
      const mm = (m as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mm.opacity = pl * soft * (0.45 + 0.35 * Math.sin(this.t * 3 + i * 1.7)); mm.color.copy(this.fxColor);
    });
  }

  private updateCards() {
    for (const c of this.cards) {
      this.cardShades[c.slot]?.follow(c.g, c.pose.s, c.g.visible ? 1 - clamp(c.pose.face, 0, 1) : 0);
      if (!c.g.visible) continue;
      const focus = c === this.focus && c.live;
      const k = focus ? 1 : 0;
      const p = c.pose;
      this.place(c.g, { ...p, rx: p.rx - this.tiltNow.y * 0.42 * k, ry: p.ry + this.tiltNow.x * 0.55 * k, y: p.y + Math.sin(this.t * 1.4) * 0.004 * k }, c.spin);
      // Cards 4 faces are sharper, so their shine is repainted 30 times a second; the card itself still moves every frame
      const beat = Math.floor(this.t * 30), due = !this.host.art || beat !== this.faceBeat;
      if (focus && (!c.card.paint || (c.card.face && c.face4)) && due) {
        this.faceBeat = beat;
        // the foil follows the light as the card turns
        const tx = clamp(this.tiltNow.x * 1.3, -1, 1), ty = clamp(this.tiltNow.y * 1.3, -1, 1);
        paintTableFace(c.face, c.card, c.face.width, c.face.height, tx, ty, this.t, c.sweep);
        c.faceTex.needsUpdate = true;
      }
    }
  }

  private updateFx(_dt: number) {
    const f = this.fx;
    const anchor = this.focus ? this.focus.g.position : this.hold;
    const behind = anchor.clone().addScaledVector(this.f, 0.06);
    this.halo.position.copy(behind); this.halo.quaternion.copy(this.qHold);
    const hm = this.halo.material as THREE.MeshBasicMaterial;
    const art = Boolean(this.host.art);
    hm.opacity = clamp(f.halo, 0, 1.4) * (art ? 0.34 : 1) * (0.85 + 0.15 * Math.sin(this.t * 5)); hm.color.copy(this.fxColor);
    this.halo.scale.setScalar(0.7 + f.halo * 0.5 + f.tell * 0.4);
    this.rays.position.copy(behind).addScaledVector(this.f, 0.02); this.rays.quaternion.copy(this.qHold);
    this.rays.rotateZ(this.t * 0.25);
    this.rays.children.forEach((m, i) => {
      const mm = (m as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mm.opacity = clamp(f.rays, 0, 1) * (art ? 0.55 : 1) * (0.35 + 0.3 * Math.sin(this.t * 2.1 + i * 2.3)); mm.color.copy(this.fxColor);
      m.scale.y = 0.8 + f.rays * 0.4 + 0.15 * Math.sin(this.t * 1.7 + i);
    });
    this.ring.position.copy(anchor).addScaledVector(this.f, 0.01); this.ring.quaternion.copy(this.qHold);
    this.ring.scale.setScalar(0.6 + f.ringS * 3.2);
    const rm = this.ring.material as THREE.MeshBasicMaterial; rm.opacity = clamp(f.ring, 0, 1); rm.color.copy(this.fxColor);
    // light, not glow: a coloured back light rims the card, a light below catches the table,
    // and a burst in front lights the card's face for a moment when it lands
    this.rim.color.copy(this.fxColor); this.rim.intensity = (f.tell * 7 + f.halo * 3.5) * (art ? 0.35 : 1);
    this.under.color.copy(this.fxColor); this.under.intensity = f.halo * 2.2;
    this.flash.color.copy(this.fxColor);
    this.flash.position.copy(anchor).addScaledVector(this.f, -0.22).addScaledVector(this.u, 0.12);
    this.flash.intensity = clamp(f.ring, 0, 1) * (art ? 0.25 : 2.4);
    this.host.tableGlow?.(this.focus ? anchor : this.pack.position, this.fxColor, f.halo * 1.4 + f.tell * 0.8 + this.packLight.v * 0.9);
    if (this.focus) this.focus.sideMat.emissiveIntensity = f.tell * 3 + f.halo * 0.8;
  }

  private updateCam() {
    const c = this.cam;
    const sh = c.shake > 0.001 ? c.shake : 0;
    c.shake *= 0.9;
    const n = (k: number) => Math.sin(this.t * (37 + k * 11) + k * 3) * sh;
    const spreadPos = new THREE.Vector3(0, 2.15, 2.62), spreadLook = new THREE.Vector3(0, 0.6, 0.7);
    const pos = OPEN_POS.clone().lerp(spreadPos, c.spread).addScaledVector(this.f, c.push).addScaledVector(this.u, c.lift).addScaledVector(this.r, c.swing);
    const look = OPEN_LOOK.clone().lerp(spreadLook, c.spread).addScaledVector(this.r, c.swing * 0.4);
    pos.x += n(1) * 0.012; pos.y += n(2) * 0.01;
    look.x += n(3) * 0.008;
    this.host.setCam(pos, look, OPEN_FOV + c.fov);
  }

  /* --------------------------------------------------------- sequence */

  private say(title: string, sub = "") { this.opts.onCaption?.(title, sub); }
  private setStage(s: TableStage) { this.stage = s; this.opts.onStage?.(s); }

  private dropPack() {
    this.setStage("drop");
    this.say("", "");
    const p = this.packPose;
    Object.assign(p, { x: MAT.x, y: MAT.y + 0.85, z: MAT.z + 0.02, face: 0, rx: 0, ry: 0, rz: -0.5, s: 1 });
    this.to(p, { y: MAT.y + PT / 2 }, 0.6, { ease: bounce, done: () => {
      packLand(); haptic("medium");
      this.cam.shake = 0.5;
      this.dust.emit(MAT.clone().add(new THREE.Vector3(0, 0.01, 0)), 60, ["#d9c6a8", "#a89276", "#ffffff"], { speed: 0.55, spread: new THREE.Vector3(1, 0.15, 1), life: 0.9, gravity: 0.3, bright: 0.9 });
    } });
    this.to(p, { rz: -0.18 }, 0.6, { ease: easeOut });
    // then it rises into your hands
    this.after(0.8, () => {
      crinkle(0.7);
      this.to(p, { x: this.hold.x, y: this.hold.y + 0.01, z: this.hold.z, face: 1, rz: 0 }, 0.55, { ease: easeInOut, done: () => {
        this.setStage("pack");
        this.say("Rip it open", "Drag across the top of the pack");
        this.busy = false;
      } });
      this.to(p, { s: 1.0 }, 0.55);
    });
  }

  /** How far along the top the tear has got (0…1), from a drag. */
  private tearTo(p: number) {
    const tr = this.tear;
    if (tr.done) return;
    p = clamp(p, 0, 1);
    if (p <= tr.p) return;
    const before = tr.p; tr.p = p;
    // foil flakes and sparks where the tear is
    const x = -PW / 2 + (tr.dir > 0 ? p : 1 - p) * PW;
    const at = new THREE.Vector3(x, PH / 2 - PH * STRIP, PT).applyMatrix4(this.pack.matrixWorld);
    this.sparks.emit(at, Math.ceil((p - before) * 90), ["#ffffff", "#dfe6f0", this.opts.setColor], { speed: 0.5, dir: this.u.clone().multiplyScalar(0.4).add(this.f.clone().multiplyScalar(-0.3)), life: 0.7, gravity: 1.4, jitter: 0.01 });
    if (this.foil && !before) this.fxColor.set(this.bestGlow());
    this.shards?.burst(at, Math.ceil((p - before) * 34), ["#ffffff", "#dfe6f0", this.opts.setColor], this.u.clone().multiplyScalar(0.7).addScaledVector(this.f, -0.4), 0.42, 0.01);
    if (this.t - tr.last > 0.05) { tearBit(p); haptic("light"); tr.last = this.t; }
    if (p >= 0.88) this.finishTear();
  }

  private finishTear() {
    const tr = this.tear;
    if (tr.done) return;
    tr.done = true; tr.p = 1; this.busy = true;
    tearDone(); haptic("success");
    // the strip flies off
    const wp = new THREE.Vector3(); this.strip.getWorldPosition(wp);
    const local = this.pack.worldToLocal(wp.clone());
    this.stripPivot.rotation.set(0, 0, 0);
    this.strip.position.copy(local).sub(this.stripPivot.position);
    const calm = this.foil ? 0.45 : 1; // a foil curl is light: it floats off where you can see it
    this.stripFly = { v: new THREE.Vector3((tr.dir > 0 ? 1 : -1) * 0.9 * calm * calm, 1.0 * (this.foil ? 0.75 : 1), 0.6 * calm), w: new THREE.Vector3(5, 3, (tr.dir > 0 ? -1 : 1) * 8), pos: this.strip.position.clone() };
    this.after(1.2, () => { this.strip.visible = false; });
    this.cam.shake = 0.35;
    if (!this.cards.length) { this.waitingForCards = true; this.say("", "Getting your cards…"); return; }
    this.afterTear();
  }

  /** The colour of the light in the pack: the best card's when it's a big one, else the set's. */
  private bestGlow() { const best = this.cards.reduce<Card3 | null>((a, c) => (!a || c.wgt > a.wgt ? c : a), null); return best && best.wgt >= 2 ? best.glow : this.foil ? this.opts.setColor : "#fff3d6"; }

  /** Light pours out of the opened pack, then the cards come out. */
  private afterTear() {
    this.say("", "");
    // light pours out of the pack, in the colour of the best card inside
    const best = this.cards.reduce((a, c) => (c.wgt > a.wgt ? c : a), this.cards[0]!);
    const glow = this.bestGlow(); this.fxColor.set(glow);
    this.to(this.packLight, { v: 1 }, 0.25, { ease: easeOut });
    this.to(this.mouthOpen, { v: 1 }, 0.4, { ease: easeOutBack });
    const mouth = new THREE.Vector3(0, PH / 2 - PH * STRIP + 0.01, 0).applyMatrix4(this.pack.matrixWorld);
    this.sparks.emit(mouth, 140, ["#ffffff", this.opts.setColor, best.wgt >= 2 ? best.glow : "#fff3d6"], { speed: 0.9, dir: this.u.clone().multiplyScalar(0.9), spread: new THREE.Vector3(1, 0.6, 1), life: 1.1, gravity: 0.9 });
    this.smoke?.start(mouth, this.qHold);
    this.host.pulse(glow, best.wgt >= 2 ? 2 : 1);
    if (this.foil) {
      // it gives all at once: a white-hot pop in the mouth of the pack, foil everywhere, the camera knocked back
      this.pop.v = best.wgt >= 2 ? 1.7 : 1.15; this.to(this.pop, { v: 0.5 }, 0.22, { ease: easeOut, done: () => this.to(this.pop, { v: 0 }, 0.75) });
      this.shards?.burst(mouth, 110, ["#ffffff", "#e6ebf4", this.opts.setColor, glow], this.u.clone().multiplyScalar(1.15).addScaledVector(this.f, -0.55), 1.05, PW * 0.9);
      this.fx.ring = 0.55; this.fx.ringS = 0; this.to(this.fx, { ringS: 1.2, ring: 0 }, 0.5, { ease: easeOut });
      this.cam.shake = 0.8; this.cam.push = -0.035; this.to(this.cam, { push: 0 }, 0.55, { ease: easeOutBack });
    }
    this.after(0.45, () => this.emerge());
  }

  private emerge() {
    this.setStage("stack");
    cardsSlide();
    const n = this.cards.length;
    // the cards rise out of the pack's mouth
    this.cards.forEach((c, i) => {
      const depth = i;
      c.g.visible = true;
      Object.assign(c.pose, { x: this.hold.x, y: this.hold.y, z: this.hold.z, face: 1, rx: 0, ry: Math.PI, rz: 0, s: 0.86 });
      const p0 = this.hold.clone().addScaledVector(this.u, -0.07).addScaledVector(this.f, 0.004 * depth);
      Object.assign(c.pose, { x: p0.x, y: p0.y, z: p0.z });
      const p1 = this.hold.clone().addScaledVector(this.u, 0.2).addScaledVector(this.f, 0.006 * depth);
      this.to(c.pose, { x: p1.x, y: p1.y, z: p1.z }, 0.6, { ease: easeOut, delay: 0.02 * i });
    });
    // the pack falls away and drops on the table
    this.after(0.45, () => {
      const p = this.packPose;
      this.to(this.packLight, { v: 0 }, 0.4);
      this.to(this.mouthOpen, { v: 0.35 }, 0.6);
      this.to(p, { x: 0.46, z: MAT.z + 0.12, face: 0, rz: 0.9 }, 0.7, { ease: easeInOut });
      this.to(p, { y: MAT.y + 0.012 }, 0.7, { ease: easeIn, done: () => { packLand(); settle(); } });
      this.to(p, { s: 0.6 }, 0.7);
    });
    // the stack settles in front of you, fanned just enough to read the edges
    this.after(0.75, () => {
      this.cards.forEach((c, i) => {
        const depth = i;
        const p = this.hold.clone().addScaledVector(this.f, 0.009 * depth).addScaledVector(this.r, depth * 0.005).addScaledVector(this.u, -depth * 0.004);
        this.to(c.pose, { x: p.x, y: p.y, z: p.z, s: 1, rz: depth * 0.025 }, 0.55, { ease: easeOutBack });
      });
      this.after(0.6, () => {
        const cores = this.cards.map((c) => (c.card.paint ? "clear" : CORE[c.card.finish]));
        const sub = cores.includes("gold") ? "A gold edge. Something good is in here." : cores.includes("black") ? "A black edge. That one is numbered." : "All white edges this time.";
        const clear = cores.includes("clear") ? " The clear one is your Multiplier." : "";
        this.say("Read the edges", `${sub}${clear} Tap to turn the top card.`);
        this.busy = false;
      });
    });
  }

  private reveal() {
    const c = this.cards[this.next];
    if (!c) return;
    this.busy = true;
    const prev = this.focus;
    if (prev) this.toss(prev);
    this.focus = c;
    this.next += 1;
    this.say("", "");
    this.setStage("reveal");
    const kind = c.card.paint ? undefined : FX_OF[c.card.finish];
    const wgt = c.wgt;
    this.fxColor.set(c.glow);
    // lift it off the stack
    const lift = this.hold.clone().addScaledVector(this.f, -0.06).addScaledVector(this.u, 0.02);
    this.to(c.pose, { x: lift.x, y: lift.y, z: lift.z, rz: 0 }, 0.3, { ease: easeOut });
    // the rest of the stack drops back a little
    this.cards.slice(this.next).forEach((o, i) => {
      const p = this.hold.clone().addScaledVector(this.f, 0.05 + i * 0.009).addScaledVector(this.u, -0.04 - i * 0.004).addScaledVector(this.r, i * 0.005);
      this.to(o.pose, { x: p.x, y: p.y, z: p.z, s: 0.9 }, 0.35);
    });
    const tell = wgt >= 1 && kind ? (wgt === 1 ? 0.65 : FX_SEC[kind]) : 0;
    if (tell > 0) {
      this.after(0.3, () => {
        if (wgt >= 2) this.host.setMood(1, c.glow);
        riser(tell, wgt >= 3 ? 1.4 : wgt === 2 ? 1 : 0.6);
        if (c.card.finish === "black") heartbeat();
        if (c.card.finish === "gold") glints(8);
        haptic(wgt >= 3 ? "warning" : "medium");
        const beats = Math.round(tell / 0.35);
        for (let k = 1; k < beats; k += 1) this.after(k * 0.35, () => haptic("light"));
        this.to(this.fx, { tell: wgt >= 2 ? 1 : 0.5, halo: wgt >= 2 ? 0.35 : 0.15 }, tell, { ease: easeIn });
        // it shakes harder and rises; the camera leans in
        const up = lift.clone().addScaledVector(this.u, wgt >= 2 ? 0.015 : 0.01).addScaledVector(this.f, wgt >= 2 ? -0.03 : 0);
        this.to(c.pose, { x: up.x, y: up.y, z: up.z }, tell, { ease: easeInOut });
        this.to(this.cam, { push: wgt >= 2 ? 0.06 : 0.03, fov: wgt >= 3 ? -3 : -1.5 }, tell, { ease: easeInOut });
        const shake = () => { if (this.focus !== c || c.live) return; const k2 = clamp((this.t - start) / tell, 0, 1); c.pose.rz = (Math.random() - 0.5) * 0.06 * k2 * (wgt >= 2 ? 1.6 : 1); c.pose.rx = (Math.random() - 0.5) * 0.04 * k2; if (k2 < 1) this.after(0.03, shake); };
        const start = this.t;
        shake();
        // motes drawn in towards it
        if (wgt >= 2) {
          const motes = () => {
            if (this.focus !== c || c.live) return;
            const center = c.g.position.clone();
            for (let k = 0; k < 6; k += 1) {
              const a = Math.random() * Math.PI * 2, rad = 0.35 + Math.random() * 0.25;
              const at = center.clone().addScaledVector(this.r, Math.cos(a) * rad).addScaledVector(this.u, Math.sin(a) * rad);
              this.sparks.emit(at, 1, BURST[kind!], { speed: 0.05, life: 0.8, gravity: 0, pull: center, bright: 1.4 });
            }
            this.after(0.05, motes);
          };
          motes();
        }
      });
    }
    this.after(0.3 + tell, () => this.flip(c, wgt, kind));
  }

  private flip(c: Card3, wgt: 0 | 1 | 2 | 3, kind: FxKind | undefined) {
    cardFlip(wgt);
    c.pose.rz = 0; c.pose.rx = 0;
    const turns = wgt >= 2 ? -4 * Math.PI : wgt === 1 ? -2 * Math.PI : 0;
    const d = wgt >= 2 ? 1.05 : wgt === 1 ? 0.75 : 0.48;
    const show = this.hold.clone().addScaledVector(this.f, wgt >= 1 ? -0.07 : -0.05).addScaledVector(this.u, 0.015);
    const arc = show.clone().addScaledVector(this.f, -0.08).addScaledVector(this.u, 0.03);
    this.to(c.pose, { x: arc.x, y: arc.y, z: arc.z, s: wgt >= 2 ? 1.08 : 1.03 }, d * 0.45, { ease: easeOut, done: () => this.to(c.pose, { x: show.x, y: show.y, z: show.z, s: wgt >= 1 ? 1.04 : 1 }, d * 0.55, { ease: easeInOut }) });
    this.to(c.pose, { ry: turns }, d, { ease: wgt >= 2 ? easeOutBack : easeInOut, done: () => this.land(c, wgt, kind) });
    this.to(this.cam, { push: wgt >= 2 ? 0.06 : 0.02, fov: 0 }, d);
  }

  private land(c: Card3, wgt: 0 | 1 | 2 | 3, kind: FxKind | undefined) {
    c.pose.ry = 0;
    c.live = true;
    const colors = kind ? BURST[kind] : ["#ffffff", "#e8eef6"];
    const at = c.g.position.clone();
    // the room takes the card's colour: the team's for Base and Chrome, the finish's for a hit
    if (this.host.art) this.host.setMood(0.9, wgt >= 1 || c.card.paint ? c.glow : vivid(teamHex(c.card.spec.teamColor)));
    if (wgt >= 1) {
      sting(Math.min(3, wgt) as 1 | 2 | 3);
      this.host.pulse(c.glow, wgt);
      this.sparks.emit(at, wgt >= 3 ? 240 : wgt === 2 ? 160 : 70, colors, { speed: wgt >= 2 ? 1.5 : 1.0, spread: new THREE.Vector3(1, 1, 0.5), dir: this.f.clone().multiplyScalar(-0.25), life: wgt >= 2 ? 1.7 : 1.1, gravity: 0.7, jitter: 0.05 });
      if (wgt >= 2) this.shards?.burst(at, 90, ["#ffffff", c.glow, c.glow], this.f.clone().multiplyScalar(-0.5).addScaledVector(this.u, 0.35), 1.25, CW);
      this.fx.ring = 1; this.fx.ringS = 0;
      this.to(this.fx, { ringS: 1, ring: 0 }, wgt >= 2 ? 0.9 : 0.6, { ease: easeOut });
      this.to(this.fx, { halo: wgt >= 2 ? 1.1 : 0.6, rays: wgt >= 2 ? 1 : 0.55, tell: 0 }, 0.18, { ease: easeOut, done: () => this.to(this.fx, { halo: wgt >= 2 ? 0.55 : 0.3, rays: wgt >= 2 ? 0.75 : 0.35 }, 0.9) });
      if (wgt >= 2) this.smoke?.start(at.clone().addScaledVector(this.u, -0.16).addScaledVector(this.f, 0.05), this.qHold, 1.5);
      this.cam.shake = wgt >= 3 ? 1.6 : wgt === 2 ? 1.0 : 0.4;
      haptic(wgt >= 2 ? "success" : "medium");
      if (wgt >= 2) this.after(0.18, () => haptic("success"));
      this.light(c, 0.45, wgt >= 2 ? 0.16 : 0.12, 0.1, 0.8);
      this.after(0.5, () => this.host.setMood(this.host.art ? 0.9 : 0.88, c.glow));
    } else if (c.card.finish === "chrome") {
      // Chrome: no build-up, but it can't pass for Base. A bright glint runs across the mirror as it lands,
      // two glass tings, a silver sparkle and a quick silver flash behind it.
      cardTap(0.6); haptic("medium");
      facet(1); this.after(0.16, () => facet(0.8));
      this.sparks.emit(at, 60, colors, { speed: 0.75, spread: new THREE.Vector3(1, 1, 0.4), dir: this.f.clone().multiplyScalar(-0.2), life: 0.9, gravity: 0.35, bright: 1.5 });
      c.sweep = 0;
      this.to(c, { sweep: 1 }, 0.75, { ease: easeInOut, done: () => { c.sweep = -1; } });
      this.to(this.fx, { halo: 0.45, rays: 0.25, tell: 0 }, 0.12, { ease: easeOut, done: () => this.to(this.fx, { halo: 0.12, rays: 0 }, 0.7) });
      this.light(c, 0.3, 0.06, 0.08, 0.6);
    } else if (this.host.art) {
      // Base still lands like it means it: a snap of the team's colour, a glint, a scatter of foil
      cardTap(0.7); haptic("light"); this.fxColor.set(vivid(teamHex(c.card.spec.teamColor)));
      this.sparks.emit(at, 34, ["#ffffff", vivid(teamHex(c.card.spec.teamColor))], { speed: 0.8, spread: new THREE.Vector3(1, 1, 0.3), life: 0.7, gravity: 0.5, bright: 1.5 });
      c.sweep = 0; this.to(c, { sweep: 1 }, 0.6, { ease: easeInOut, done: () => { c.sweep = -1; } });
      this.to(this.fx, { rays: 0.55, halo: 0, tell: 0 }, 0.08, { ease: easeOut, done: () => this.to(this.fx, { rays: 0 }, 0.55) });
      this.host.pulse(vivid(teamHex(c.card.spec.teamColor)), 0.2); this.light(c, 0.5, 0, 0.06, 0.4);
    } else {
      cardTap(0.6); haptic("light");
      this.sparks.emit(at, 24, colors, { speed: 0.5, spread: new THREE.Vector3(1, 1, 0.3), life: 0.6, gravity: 0.4, bright: 1.1 });
      this.to(this.fx, { halo: 0, rays: 0, tell: 0 }, 0.3);
    }
    const spec = c.card.spec;
    const serial = !c.card.paint && spec.serial && spec.printRun ? `${spec.serial} / ${spec.printRun} · ` : "";
    const last = this.next >= this.cards.length;
    this.say(c.card.label, `${serial}${last ? "Tap to lay out your pull" : "Tap for the next card"} · drag to tilt`);
    this.busy = false;
  }

  /** A card's print flares as it lands, then settles. */
  private light(c: Card3, up: number, rest: number, rise: number, fall: number) {
    const a = this.host.art ? FACE_LIGHT + up * 0.5 : up, b = this.host.art ? FACE_LIGHT : rest;
    this.to(c.faceMat, { emissiveIntensity: a }, rise, { done: () => this.to(c.faceMat, { emissiveIntensity: b }, fall) });
  }

  /** The shown card goes down onto the mat, in its place in the row. */
  private toss(c: Card3) {
    c.live = false;
    c.sideMat.emissiveIntensity = 0;
    const n = this.cards.length;
    const gap = Math.min(0.17, 0.95 / n);
    const x = (c.slot - (n - 1) / 2) * gap;
    const dest = new THREE.Vector3(MAT.x + x, MAT.y + 0.003 + c.slot * 0.0008, MAT.z + 0.04 + (c.slot % 2) * 0.03);
    const mid = c.g.position.clone().lerp(dest, 0.5).add(new THREE.Vector3(0, 0.12, 0));
    this.to(c.pose, { x: mid.x, y: mid.y, z: mid.z, face: 0.5, s: 0.8 }, 0.25, { ease: easeOut, done: () => this.to(c.pose, { x: dest.x, y: dest.y, z: dest.z, face: 0, s: FLAT_S }, 0.3, { ease: easeIn, done: () => { cardTap(0.5); this.dust.emit(dest, 8, ["#d9c6a8", "#ffffff"], { speed: 0.2, spread: new THREE.Vector3(1, 0.1, 1), life: 0.5, gravity: 0.2, bright: 0.6 }); } }) });
    this.to(c.pose, { rz: (Math.random() - 0.5) * 0.25, rx: 0, ry: 0 }, 0.55);
    this.to(this.fx, { halo: 0, rays: 0 }, 0.3);
  }

  private spread() {
    this.busy = true;
    if (this.focus) this.toss(this.focus);
    this.focus = null;
    this.to(this.cam, { spread: 1, push: 0, fov: 0 }, 0.9, { ease: easeInOut });
    this.host.setMood(0.62, this.opts.setColor);
    this.after(0.7, () => {
      this.setStage("spread");
      const hits = this.cards.filter((c) => c.wgt >= 2).map((c) => c.card.label);
      this.say("Your pull", hits.length ? `Hit: ${hits.join(" · ")}` : `${this.cards.length} cards added`);
      // the best card catches the light where it lies
      const best = this.cards.reduce((a, c) => (c.wgt > a.wgt ? c : a), this.cards[0]!);
      if (best.wgt >= 1) { this.fxColor.set(best.glow); this.under.position.copy(best.g.position).add(new THREE.Vector3(0, 0.1, 0)); this.to(this.fx, { halo: 0.0 }, 0.1); this.under.intensity = 1.2; }
    });
  }

  /** Straight to the end: every card face up on the mat. */
  skip() {
    if (this.stage === "spread") return;
    this.tweens = []; this.timers = [];
    this.pack.visible = true;
    this.strip.visible = false;
    this.packLight.v = 0;
    this.tear.p = 1; this.mouthOpen.v = 0.35;
    Object.assign(this.packPose, { x: 0.46, y: MAT.y + 0.012, z: MAT.z + 0.12, face: 0, rx: 0, ry: 0, rz: 0.9, s: 0.6 });
    this.tear.done = true;
    this.fx.halo = 0; this.fx.rays = 0; this.fx.tell = 0; this.fx.ring = 0;
    const n = this.cards.length;
    const gap = Math.min(0.17, 0.95 / n);
    this.cards.forEach((c) => {
      c.g.visible = true; c.live = false;
      c.sideMat.emissiveIntensity = 0;
      Object.assign(c.pose, { x: MAT.x + (c.slot - (n - 1) / 2) * gap, y: MAT.y + 0.003 + c.slot * 0.0008, z: MAT.z + 0.04 + (c.slot % 2) * 0.03, face: 0, rx: 0, ry: 0, rz: (c.slot % 2 ? 0.08 : -0.06), s: FLAT_S });
    });
    this.focus = null;
    this.next = n;
    this.cam.push = 0; this.cam.fov = 0; this.cam.spread = 1;
    this.host.setMood(0.62, this.opts.setColor);
    this.setStage("spread");
    const hits = this.cards.filter((c) => c.wgt >= 2).map((c) => c.card.label);
    this.say("Your pull", hits.length ? `Hit: ${hits.join(" · ")}` : `${n} cards added`);
  }

  /* ------------------------------------------------------------ input */

  private overTop(x: number, y: number) {
    // is the finger near the top of the pack on screen?
    const top = new THREE.Vector3(0, PH / 2 - PH * STRIP / 2, 0).applyMatrix4(this.pack.matrixWorld).project(this.host.camera);
    const mid = new THREE.Vector3(0, 0, 0).applyMatrix4(this.pack.matrixWorld).project(this.host.camera);
    const r = this.host.dom.getBoundingClientRect();
    const ty = ((1 - top.y) / 2) * r.height + r.top, my = ((1 - mid.y) / 2) * r.height + r.top;
    return y < my && Math.abs(y - ty) < r.height * 0.22 && x > r.left && x < r.right;
  }

  private onDown = (e: PointerEvent) => {
    if (this.dead) return;
    try { this.host.dom.setPointerCapture(e.pointerId); } catch { /* ok */ }
    const onTop = this.stage === "pack" && !this.busy && this.overTop(e.clientX, e.clientY);
    this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, onTop };
    if (onTop) { crinkle(0.3); }
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    const dx = d.x - d.x0, dy = d.y - d.y0;
    if (Math.hypot(dx, dy) > 8) d.moved = true;
    const r = this.host.dom.getBoundingClientRect();
    if (this.stage === "pack" && !this.busy) {
      // any sideways drag tears; starting on the top just feels right
      if (Math.abs(dx) > 10 && this.tear.p === 0) this.tear.dir = dx > 0 ? 1 : -1;
      this.tearTo((Math.abs(dx) / (r.width * 0.55)) * (d.onTop ? 1 : 0.85));
      return;
    }
    this.tiltGoal = { x: clamp(dx / (r.width * 0.35), -1, 1), y: clamp(dy / (r.height * 0.3), -1, 1) };
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.moved || this.busy) return;
    if (this.stage === "stack" || this.stage === "reveal") {
      if (this.next < this.cards.length) this.reveal();
      else this.spread();
    }
  };

  /* ------------------------------------------------- headless testing */

  /** Run the clock forward (seconds) in 1/30 s steps, without the hub's loop. */
  debugAdvance(sec: number) { for (let k = 0; k < Math.round(sec * 30); k += 1) this.frame(1 / 30); }
  debugTear(p: number) { if (this.stage === "pack") { this.busy = false; this.tearTo(p); } }
  debugTap() { if (this.busy) return; if (this.next < this.cards.length) this.reveal(); else this.spread(); }
  debugTilt(x: number, y: number) { this.tiltNow = { x, y }; this.tiltGoal = { x, y }; }

  /* --------------------------------------------------------- teardown */

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.unhook();
    const dom = this.host.dom;
    dom.removeEventListener("pointerdown", this.onDown);
    dom.removeEventListener("pointermove", this.onMove);
    dom.removeEventListener("pointerup", this.onUp);
    dom.removeEventListener("pointercancel", this.onUp);
    this.host.scene.remove(this.root);
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mm of mats) mm.dispose(); } });
    for (const x of this.disposables) { try { x.dispose(); } catch { /* ok */ } }
  }
}
