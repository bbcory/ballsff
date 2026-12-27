/**
 * The opening stage (Cards 3.0): where packs and boxes are opened in 3D.
 *
 * No room around it — a black, glossy table in the dark with the mat in a pool
 * of light, a ring of LED strip around the mat and a wall of LED bars behind.
 * The LEDs are off when you arrive and switch on, segment by segment, when the
 * opening starts. During a big card's tell they turn the card's colour and
 * breathe; when it lands they flash and chase. The table reflects all of it.
 *
 * It implements the same OpeningHost as the Card Room, so room/room-opening.ts
 * (the pack) and room/room-box.ts (the box) run on it unchanged. Its table and
 * mat sit where the room's do (MAT), so their poses line up.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { feltMat, walnut } from "../room/room-textures";
import { barGlow } from "./glow-tex";
import { ArtSet, studioEnv } from "./art-set";
import type { OpeningArt } from "./opening-art";
import { OPEN_FOV, OPEN_LOOK, OPEN_POS, type OpeningHost } from "../room/room-opening";

const MAT = new THREE.Vector3(0, 0.783, 1.52);
const MAT_W = 1.14, MAT_D = 0.72;
/** LED segments around the mat. */
const SEGS = 56;
/** LED bars on the wall behind. */
const BARS = 11;

function lowEnd(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & { deviceMemory?: number };
  return (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 3;
}

export interface StageOptions {
  setColor: string;
  /** The Cards 4 look (stage/opening-art.ts). Without it the stage is built from plain shapes and live lamps. */
  art?: OpeningArt | null | undefined;
  /** Called once the first frame is on screen. */
  onReady?: (() => void) | undefined;
}

export class OpeningStage {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private root: HTMLElement;
  private opts: StageOptions;
  private w = 1;
  private h = 1;
  private raf = 0;
  private last = 0;
  private t = 0;
  private dead = false;
  private shown = false;
  private paused = false;
  private hooks = new Set<(dt: number) => void>();
  private ro: ResizeObserver | null = null;
  // LEDs
  private segs: THREE.MeshBasicMaterial[] = [];
  private segOrder: number[] = [];
  private bars: Array<{ mat: THREE.MeshBasicMaterial; glow: THREE.MeshBasicMaterial; h: number }> = [];
  private spill: THREE.PointLight[] = [];
  private wallWash: THREE.PointLight[] = [];
  private lamp!: THREE.SpotLight;
  private mood = { on: 0, onGoal: 0, dim: 0.8, color: new THREE.Color(1, 0.6, 0.3), goalColor: new THREE.Color(1, 0.6, 0.3), flash: 0, flashColor: new THREE.Color(1, 1, 1) };
  private base = new THREE.Color();
  private hush = 0;
  private textures: THREE.Texture[] = [];
  private set: ArtSet | null = null;

  constructor(root: HTMLElement, opts: StageOptions) {
    this.root = root; this.opts = opts;
    const r = root.getBoundingClientRect();
    this.w = Math.max(1, Math.round(r.width)); this.h = Math.max(1, Math.round(r.height));
    const low = lowEnd();
    // sharp on every phone: up to 2× pixels (1.6× on slower phones)
    const pr = Math.min(low ? 1.6 : 2, window.devicePixelRatio || 1);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer = renderer;
    renderer.setPixelRatio(pr);
    renderer.setSize(this.w, this.h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (!opts.art) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;opacity:0;transition:opacity 220ms ease";
    root.appendChild(renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(OPEN_FOV, this.w / this.h, 0.03, 30);
    this.setCam(OPEN_POS, OPEN_LOOK, OPEN_FOV);
    this.scene.background = new THREE.Color(0x020203);
    this.scene.fog = new THREE.Fog(0x020203, 4.5, 9);
    if (opts.art) {
      this.scene.environment = studioEnv(renderer, new THREE.Color(opts.setColor));
    } else {
      const pm = new THREE.PMREMGenerator(renderer);
      this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.05;
      pm.dispose();
    }

    const target = new THREE.WebGLRenderTarget(this.w, this.h, { samples: low ? 2 : 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(this.w, this.h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(opts.art ? new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.13, 0.34, 1.8) : new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.38, 0.4, 0.9));
    this.composer.addPass(new OutputPass());

    this.base.set(opts.setColor);
    this.mood.color.copy(this.base); this.mood.goalColor.copy(this.base);
    if (opts.art) { this.camera.near = 0.08; this.set = new ArtSet(opts.art, this.base); this.scene.add(this.set.group); } else this.build();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(root);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ------------------------------------------------------------ build */

  private tex(paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number, repeat?: [number, number]): THREE.CanvasTexture {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); if (g) paint(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    this.textures.push(t);
    return t;
  }

  private build() {
    const S = this.scene;
    // the table: dark walnut under a lacquer coat that mirrors the LEDs
    const table = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshPhysicalMaterial({ map: this.tex(walnut, 1024, 1024, [2, 1.4]), color: 0x6a6a6a, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.35 }));
    table.rotation.x = -Math.PI / 2; table.position.set(0, MAT.y - 0.003, MAT.z - 0.15);
    table.receiveShadow = true;
    S.add(table);
    // the mat, in the set's colour
    // the table's edge, so it reads as a real piece of furniture and not a floor
    const edge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x2a1a10, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }));
    edge.position.set(0, MAT.y - 0.033, MAT.z - 0.15 + 1.1); S.add(edge);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(MAT_W, MAT_D), new THREE.MeshStandardMaterial({ map: this.tex(feltMat(this.opts.setColor), 2048, 1280), roughness: 0.95 }));
    mat.rotation.x = -Math.PI / 2; mat.position.copy(MAT).add(new THREE.Vector3(0, -0.001, 0.02));
    mat.receiveShadow = true;
    S.add(mat);

    // LED strip around the mat: a ring of segments that can light one by one
    const pad = 0.07;
    const hw = MAT_W / 2 + pad, hd = MAT_D / 2 + pad;
    const cx = MAT.x, cz = MAT.z + 0.02;
    const per = 2 * (hw * 2 + hd * 2);
    const housing = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.4, metalness: 0.6 });
    for (let i = 0; i < SEGS; i += 1) {
      // walk the perimeter from the front centre
      const u = (i / SEGS) * per;
      let x = 0, z = 0, along: "x" | "z" = "x";
      const front = hw, side = hd * 2;
      if (u < front) { x = cx + u; z = cz + hd; along = "x"; }
      else if (u < front + side) { x = cx + hw; z = cz + hd - (u - front); along = "z"; }
      else if (u < front + side + hw * 2) { x = cx + hw - (u - front - side); z = cz - hd; along = "x"; }
      else if (u < front + side * 2 + hw * 2) { x = cx - hw; z = cz - hd + (u - front - side - hw * 2); along = "z"; }
      else { x = cx - hw + (u - front - side * 2 - hw * 2); z = cz + hd; along = "x"; }
      const len = per / SEGS - 0.006;
      const m = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
      const seg = new THREE.Mesh(new THREE.BoxGeometry(along === "x" ? len : 0.012, 0.006, along === "x" ? 0.012 : len), m);
      seg.position.set(x, MAT.y + 0.001, z);
      S.add(seg);
      const hs = new THREE.Mesh(new THREE.BoxGeometry(along === "x" ? len + 0.006 : 0.02, 0.004, along === "x" ? 0.02 : len + 0.006), housing);
      hs.position.set(x, MAT.y - 0.001, z);
      S.add(hs);
      this.segs.push(m);
    }
    // they switch on from the front centre round both sides to the back
    const order = this.segs.map((_, i) => ({ i, d: Math.min(i, SEGS - i) }));
    order.sort((a, b) => a.d - b.d);
    this.segOrder = new Array(SEGS).fill(0);
    order.forEach((o, rank) => { this.segOrder[o.i] = rank / SEGS; });

    // the LED wall: tall bars far behind the table, fading into the dark
    const glowTex = barGlow(64, 256); this.textures.push(glowTex);
    // the wall the LED bars hang on: dark wood slats, lit only by the bars
    const slats = this.tex((g, w, h) => {
      g.fillStyle = "#121014"; g.fillRect(0, 0, w, h);
      const n = 32;
      for (let k = 0; k < n; k += 1) {
        const x = (k / n) * w;
        const tone = 18 + ((k * 37) % 9);
        g.fillStyle = `rgb(${tone + 6},${tone + 2},${tone})`; g.fillRect(x + 2, 0, w / n - 4, h);
        g.fillStyle = "#060507"; g.fillRect(x, 0, 2, h);
      }
    }, 1024, 512);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 3.2), new THREE.MeshStandardMaterial({ map: slats, roughness: 0.8, metalness: 0 }));
    wall.position.set(0, MAT.y + 1.2, -1.62); S.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0); S.add(floor);
    for (let i = 0; i < BARS; i += 1) {
      const x = (i - (BARS - 1) / 2) * 0.48;
      const hgt = 1.1 + Math.cos((i / (BARS - 1)) * Math.PI * 2) * 0.25 + (i % 2) * 0.12;
      const m = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, hgt, 0.03), m);
      bar.position.set(x, MAT.y + 0.25 + hgt / 2, -1.585);
      S.add(bar);
      const gm = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, hgt * 1.15), gm);
      glow.position.copy(bar.position).add(new THREE.Vector3(0, 0, 0.03));
      S.add(glow);
      this.bars.push({ mat: m, glow: gm, h: i });
    }

    // light: the lamp over the mat, a whisper of fill, and LED spill onto the table
    const hemi = new THREE.HemisphereLight(0x6070a0, 0x050505, 0.18); S.add(hemi);
    this.lamp = new THREE.SpotLight(0xffe2c0, 16, 6, 0.42, 0.6, 2);
    this.lamp.position.set(0, MAT.y + 2.1, MAT.z - 0.1); this.lamp.target.position.copy(MAT);
    this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(1024, 1024); this.lamp.shadow.bias = -0.0004; this.lamp.shadow.radius = 4;
    S.add(this.lamp, this.lamp.target);
    // the bars wash the wall behind them
    for (const x of [-1.6, 0, 1.6]) { const p = new THREE.PointLight(0xffffff, 0, 2.4, 2); p.position.set(x, MAT.y + 1.0, -1.3); S.add(p); this.wallWash.push(p); }
    for (const [x, z] of [[-0.75, MAT.z], [0.75, MAT.z], [0, MAT.z - 0.55], [0, MAT.z + 0.55]] as const) {
      const p = new THREE.PointLight(0xffffff, 0, 1.4, 2); p.position.set(x, MAT.y + 0.12, z); S.add(p); this.spill.push(p);
    }
  }

  /* ------------------------------------------------------------- loop */

  private frame = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (document.hidden || this.paused) return;
    this.t += dt;
    for (const fn of this.hooks) fn(dt);
    this.updateLeds(dt);
    this.composer.render(dt);
    if (!this.shown) { this.shown = true; this.renderer.domElement.style.opacity = "1"; this.opts.onReady?.(); }
  };

  private updateLeds(dt: number) {
    const m = this.mood;
    // power-on sweep: `on` runs 0→1 and each segment lights as the sweep passes it
    m.on += (m.onGoal - m.on) * (1 - Math.pow(0.25, dt));
    if (Math.abs(m.onGoal - m.on) < 0.002) m.on = m.onGoal;
    m.color.lerp(m.goalColor, 1 - Math.pow(0.02, dt));
    m.flash *= Math.pow(0.12, dt);
    // a tell: the room is "fully dark" → LEDs breathe in the card's colour
    const tell = Math.max(0, (m.dim - 0.92) / 0.08);
    const breathe = tell > 0 ? 0.65 + 0.35 * Math.sin(this.t * (6 + tell * 8)) : 1;
    if (this.set) {
      // LEDs dip and breathe during a tell; a landing brightens them for a moment but never the whole screen
      // a card held up is the star: the gates sink back while it's shown
      this.hush += ((m.dim >= 0.89 ? 1 : 0) - this.hush) * (1 - Math.pow(0.03, dt)); const back = 1 - 0.34 * this.hush;
      const idle = (k: number) => 0.92 + 0.08 * Math.sin(this.t * 0.9 + k);
      this.set.update({
        on: m.on, color: m.color, time: this.t, flash: m.flash, flashColor: m.flashColor,
        ring: (0.95 + tell * 0.5) * breathe, gateA: back * idle(0) * (1 - tell * 0.45 * (1 - breathe)), gateB: back * idle(2) * breathe, key: 2.1 + m.on * 1.3 - tell * 1.9,
      });
      this.renderer.toneMappingExposure = 1.0;
      return;
    }
    const c = new THREE.Color();
    for (let i = 0; i < SEGS; i += 1) {
      const lit = Math.max(0, Math.min(1, (m.on * 1.15 - this.segOrder[i]!) * 8));
      const chase = m.flash > 0.02 ? 0.5 + 0.5 * Math.sin(this.t * 22 - i * 0.7) : 0;
      c.copy(m.color).multiplyScalar(lit * (1.4 + tell * 1.2) * breathe).lerp(m.flashColor.clone().multiplyScalar(3), Math.min(1, m.flash) * (0.5 + 0.5 * chase));
      this.segs[i]!.color.copy(c);
    }
    this.bars.forEach((b, i) => {
      const k = m.on * (0.35 + 0.25 * Math.sin(this.t * 0.8 + i * 0.9)) + tell * 0.9 * breathe;
      c.copy(m.color).multiplyScalar(k * 1.3).lerp(m.flashColor.clone().multiplyScalar(2.5), Math.min(1, m.flash) * (0.5 + 0.5 * Math.sin(this.t * 18 + i)));
      b.mat.color.copy(c);
      b.glow.color.copy(c).multiplyScalar(0.6);
    });
    for (const p of this.wallWash) { p.color.copy(m.color).lerp(m.flashColor, Math.min(1, m.flash)); p.intensity = m.on * 1.6 + tell * 2.5 + m.flash * 3; }
    for (const p of this.spill) { p.color.copy(m.color).lerp(m.flashColor, Math.min(1, m.flash)); p.intensity = m.on * 0.5 + tell * 1.4 + m.flash * 2.5; }
    this.lamp.intensity = 16 * (1 - tell * 0.25);
    this.renderer.toneMappingExposure = 1.0 + m.flash * 0.25;
  }

  private resize() {
    const r = this.root.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setCam(pos: THREE.Vector3, look: THREE.Vector3, fov: number) {
    // a tall phone gets a wider lens so the mat still fits across
    const narrow = this.w / this.h < 0.62 ? 1.1 : 1;
    this.camera.position.copy(pos);
    this.camera.fov = fov * narrow;
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(look);
  }

  /** What room/room-opening.ts and room/room-box.ts drive. */
  openingHost(): OpeningHost {
    return {
      scene: this.scene,
      camera: this.camera,
      dom: this.renderer.domElement,
      env: this.scene.environment,
      art: this.opts.art ?? null,
      tableGlow: this.set ? (at, color, strength) => this.set?.glow(at, color, strength) : undefined,
      anisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      size: () => ({ w: this.w, h: this.h }),
      setCam: (pos, look, fov) => this.setCam(pos, look, fov),
      setMood: (dim, color) => {
        // any opening asks for the lights down first: that's when the LEDs come on
        this.mood.dim = dim;
        this.mood.onGoal = 1;
        if (color) this.mood.goalColor.set(color);
        if (!this.set && dim < 0.9 && color) this.mood.goalColor.set(color).lerp(this.base, 0.35);
      },
      pulse: (color, strength) => { this.mood.flashColor.set(color); this.mood.flash = Math.min(1.4, 0.5 + strength * 0.3); },
      hook: (fn) => { this.hooks.add(fn); return () => { this.hooks.delete(fn); }; },
    };
  }

  /** Stop drawing while something else covers the stage (a pack opened from a box). */
  pause(on: boolean) { this.paused = on; }

  /** Headless testing: run hooks and LEDs forward, then draw one frame. */
  debugStep(sec: number) {
    cancelAnimationFrame(this.raf);
    for (let k = 0; k < Math.round(sec * 30); k += 1) { this.t += 1 / 30; for (const fn of this.hooks) fn(1 / 30); this.updateLeds(1 / 30); }
    this.renderer.domElement.style.transition = "none"; this.renderer.domElement.style.opacity = "1";
    this.composer.render(1 / 30);
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.hooks.clear();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mm of mats) mm.dispose(); } });
    for (const t of this.textures) t.dispose();
    this.set?.dispose();
    this.scene.environment?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.width = this.renderer.domElement.height = 1;
    this.renderer.domElement.remove();
  }
}
