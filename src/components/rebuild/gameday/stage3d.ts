/**
 * Jump In — the 3D field. A three.js scene that shows one down: stadium, painted field,
 * animated players and the ball, seen from a camera behind your team.
 *
 * It only READS the sim (positions, poses, events). It never changes the play, so replays,
 * saves and online are untouched. Words and thin lines (names, routes, the aim arc) are drawn
 * by overlay3d.ts on a 2D canvas above this one, using `project()`.
 *
 * Units: yards. World x 0…FIELD_W across, y = yards past the line of scrimmage, z = height.
 * In three.js that is X = x − FIELD_W/2, Y = height, Z = −y (downfield is −Z).
 * Colors here are fixed paint (a canvas can't use the app's theme tokens); uniforms come from the Kit.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

import { FIELD_W, ZONES } from "@/lib/rebuild/play/design";
import type { Ent, PlaySim, Ring } from "@/lib/rebuild/play/sim";

import type { Kit, Overlay } from "./draw";
import { buildStadium, type Stadium } from "./stadium3d";

const HALF = FIELD_W / 2;
/** Players are drawn bigger than life so they read on a phone (the sim's distances are unchanged). */
const PS = 1.55;
const RING_COL: Record<Ring, number> = { 0: 0xf04a4a, 1: 0xf5c542, 2: 0x3ddc84 };
const SKIN = [0x8d5a3b, 0x6b4226, 0xc68e6a, 0x4f2f1c, 0xe0ac86];

const lum = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const hash = (a: number, b: number) => (Math.imul(a * 7919 + b * 104729 + 13, 2654435761) >>> 0) / 4294967296;
const strHash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const ease = (cur: number, want: number, k: number) => cur + (want - cur) * Math.min(1, k);
/** Shortest way round from one angle to another. */
const turn = (from: number, to: number) => ((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

/** Where the camera wants to be. PlayField decides this from the phase of the play; the stage eases to it. */
export interface CamWant {
  /** The point on the ground the camera follows (world yards). */
  fx: number;
  fy: number;
  /** Yards behind that point, and yards up. */
  back: number;
  height: number;
  /** It looks at the ground this many yards past the point. */
  ahead: number;
  /** Camera sits past the play looking back at the offense (you're on defense). */
  flip: boolean;
  /** Pixels the picture is lifted, to keep the play clear of whatever is open at the bottom of the screen. */
  lift: number;
  /** How fast it gets there (per second). */
  speed: number;
  /** Swing the camera round the point by this much (radians): the hero shot after a score. */
  orbit?: number | undefined;
  /** Look at a point this high above the grass instead of at the grass (a low shot of a standing player). */
  lookUp?: number | undefined;
}

// ---------------------------------------------------------------- textures

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d") as CanvasRenderingContext2D];
}

function texOf(cv: HTMLCanvasElement, aniso = 4): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** The painted playing surface: 120 yards of it, both end zones, numbers, hashes and the midfield logo. */
function paintField(kit: Kit): HTMLCanvasElement {
  const P = 24; // pixels per yard
  const [cv, c] = canvasOf(FIELD_W * P, 120 * P);
  const yOf = (abs: number) => (110 - abs) * P;
  // Mowed stripes: light and dark bands, each with its own sheen, plus a crosshatch from the second pass of the mower.
  for (let yd = 0; yd < 100; yd += 5) {
    const light = Math.floor(yd / 5) % 2 === 0;
    const g = c.createLinearGradient(0, yOf(yd + 5), 0, yOf(yd));
    g.addColorStop(0, light ? "#35904a" : "#27773a");
    g.addColorStop(1, light ? "#2e8543" : "#236d35");
    c.fillStyle = g;
    c.fillRect(0, yOf(yd + 5), cv.width, 5 * P + 1);
  }
  for (let i = 0; i < FIELD_W / 5; i += 2) {
    c.fillStyle = "rgba(255,255,255,0.035)";
    c.fillRect(i * 5 * P, yOf(100), 5 * P, 100 * P);
  }
  // Patches where the grass is thinner or thicker.
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 41) * cv.width;
    const y = hash(i, 67) * cv.height;
    const r = P * (2 + hash(i, 13) * 5);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hash(i, 5) > 0.5 ? "rgba(255,255,200,0.05)" : "rgba(0,20,0,0.07)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // End zones in team paint.
  for (const far of [true, false]) {
    const y0 = yOf(far ? 110 : 0);
    const col = far ? kit.ez : (kit.own?.c ?? kit.oc);
    c.fillStyle = col;
    c.fillRect(0, y0, cv.width, 10 * P);
    c.save();
    c.beginPath();
    c.rect(0, y0, cv.width, 10 * P);
    c.clip();
    c.strokeStyle = lum(col) > 0.6 ? "rgba(0,0,0,0.09)" : "rgba(255,255,255,0.09)";
    c.lineWidth = P * 0.9;
    for (let x = -10 * P; x < cv.width + 10 * P; x += P * 2.6) {
      c.beginPath();
      c.moveTo(x, y0 + 10 * P);
      c.lineTo(x + 10 * P, y0);
      c.stroke();
    }
    c.restore();
    const name = (far ? kit.ezName : (kit.own?.name ?? "")).toUpperCase();
    c.fillStyle = lum(col) > 0.6 ? "rgba(0,0,0,0.78)" : "rgba(255,255,255,0.94)";
    c.font = `900 ${Math.round(P * 5.4)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const tw = c.measureText(name).width;
    c.save();
    c.translate(cv.width / 2, y0 + 5 * P);
    if (tw > cv.width * 0.86) c.scale((cv.width * 0.86) / tw, 1);
    c.fillText(name, 0, P * 0.2);
    c.restore();
  }
  // Midfield logo.
  if (kit.mid) {
    c.fillStyle = kit.mid.c;
    c.globalAlpha = 0.6;
    c.beginPath();
    c.arc(cv.width / 2, yOf(50), P * 5, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = "rgba(255,255,255,0.75)";
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = lum(kit.mid.c) > 0.6 ? "rgba(0,0,0,0.72)" : "rgba(255,255,255,0.92)";
    c.font = `900 ${Math.round(P * 3.6)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(kit.mid.ab, cv.width / 2, yOf(50) + 2);
  }
  // Grass grain.
  for (let y = 0; y < cv.height; y += 3)
    for (let x = 0; x < cv.width; x += 3) {
      const h = hash(x, y);
      if (h < 0.62) continue;
      c.fillStyle = h > 0.9 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
      c.fillRect(x, y, 3, h > 0.95 ? 6 : 3);
    }
  // Floodlight pools down the middle and shade toward the sidelines, so the field isn't one flat green.
  for (let yd = 5; yd <= 95; yd += 30) {
    const g = c.createRadialGradient(cv.width / 2, yOf(yd), P * 2, cv.width / 2, yOf(yd), P * 26);
    g.addColorStop(0, "rgba(255,255,220,0.10)");
    g.addColorStop(1, "rgba(255,255,220,0)");
    c.fillStyle = g;
    c.fillRect(0, yOf(yd) - P * 26, cv.width, P * 52);
  }
  const edge = c.createLinearGradient(0, 0, cv.width, 0);
  edge.addColorStop(0, "rgba(0,10,5,0.34)");
  edge.addColorStop(0.22, "rgba(0,10,5,0)");
  edge.addColorStop(0.78, "rgba(0,10,5,0)");
  edge.addColorStop(1, "rgba(0,10,5,0.34)");
  c.fillStyle = edge;
  c.fillRect(0, 0, cv.width, cv.height);
  // Yard lines, hashes, numbers.
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let yd = 0; yd <= 100; yd++) {
    const y = yOf(yd);
    if (yd % 5 === 0) {
      c.fillStyle = yd === 0 || yd === 100 ? "#ffffff" : "rgba(255,255,255,0.86)";
      const t = yd === 0 || yd === 100 ? 8 : 3.5;
      c.fillRect(0, y - t / 2, cv.width, t);
      if (yd % 10 === 0 && yd > 0 && yd < 100) {
        const text = String(yd <= 50 ? yd : 100 - yd);
        c.fillStyle = "rgba(255,255,255,0.8)";
        c.font = `800 ${Math.round(P * 3)}px system-ui, sans-serif`;
        for (const nx of [6.5, FIELD_W - 6.5]) {
          c.fillText(text, nx * P, y);
          if (yd !== 50) {
            const up = yd > 50 ? -1 : 1;
            const ax = nx * P + (nx < HALF ? -1 : 1) * P * 2.8;
            c.beginPath();
            c.moveTo(ax, y + up * P * 1.0);
            c.lineTo(ax - P * 0.5, y + up * P * 0.1);
            c.lineTo(ax + P * 0.5, y + up * P * 0.1);
            c.fill();
          }
        }
      }
    } else {
      c.fillStyle = "rgba(255,255,255,0.86)";
      for (const hx of [0.8, FIELD_W * 0.38, FIELD_W * 0.62, FIELD_W - 0.8]) c.fillRect(hx * P - 8, y - 1.5, 16, 3);
    }
  }
  // Sidelines and end lines.
  c.strokeStyle = "#ffffff";
  c.lineWidth = P * 0.7;
  c.strokeRect(0, 0, cv.width, cv.height);
  return cv;
}

function shadowTex(): THREE.CanvasTexture {
  const [cv, c] = canvasOf(64, 64);
  const g = c.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.34)");
  g.addColorStop(0.6, "rgba(0,0,0,0.16)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return texOf(cv, 1);
}

function numberTex(text: string, ink: string): THREE.CanvasTexture {
  const [cv, c] = canvasOf(128, 128);
  c.font = "900 92px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.lineWidth = 9;
  c.strokeStyle = "rgba(0,0,0,0.35)";
  c.strokeText(text, 64, 70);
  c.fillStyle = ink;
  c.fillText(text, 64, 70);
  return texOf(cv, 2);
}

// ---------------------------------------------------------------- players

/** Shared shapes for every player (made once). The model faces −Z. */
const G = (() => {
  let g: ReturnType<typeof make> | null = null;
  const make = () => ({
    // A chest that tapers to the waist, rounded pads over it.
    torso: new THREE.CylinderGeometry(0.275, 0.17, 0.62, 14),
    pads: new THREE.SphereGeometry(0.5, 14, 10),
    neck: new THREE.CylinderGeometry(0.085, 0.1, 0.12, 8),
    belt: new THREE.CylinderGeometry(0.18, 0.178, 0.07, 14),
    helmet: new THREE.SphereGeometry(0.228, 20, 16),
    visor: new THREE.SphereGeometry(0.214, 16, 8, Math.PI * 1.18, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.2),
    mask: new THREE.TorusGeometry(0.205, 0.018, 5, 14, Math.PI),
    maskBar: new THREE.BoxGeometry(0.03, 0.17, 0.03),
    stripe: new THREE.TorusGeometry(0.23, 0.024, 4, 16, Math.PI),
    logo: new THREE.CircleGeometry(0.1, 12),
    band: new THREE.TorusGeometry(0.092, 0.022, 5, 12),
    upper: new THREE.CapsuleGeometry(0.086, 0.2, 3, 10),
    fore: new THREE.CapsuleGeometry(0.066, 0.21, 3, 10),
    hand: new THREE.SphereGeometry(0.072, 8, 6),
    thigh: new THREE.CapsuleGeometry(0.105, 0.3, 3, 10),
    shin: new THREE.CapsuleGeometry(0.072, 0.32, 3, 10),
    shoe: new THREE.BoxGeometry(0.13, 0.09, 0.28),
    num: new THREE.PlaneGeometry(0.36, 0.36),
    shadow: new THREE.PlaneGeometry(1, 1),
    ring: new THREE.RingGeometry(0.8, 1, 40),
    disc: new THREE.CircleGeometry(1, 32),
  });
  return () => (g ??= make());
})();

interface TeamMats {
  jersey: THREE.Material;
  pants: THREE.Material;
  helmet: THREE.Material;
  stripe: THREE.Material;
  sock: THREE.Material;
  cleat: THREE.Material;
  ink: string;
}

function teamMats(jersey: string, trim: string, pants: string, stripe: string): TeamMats {
  return {
    // Cloth that catches the floodlights, a glossy shell that reflects them.
    jersey: new THREE.MeshStandardMaterial({ color: jersey, roughness: 0.7, metalness: 0, envMapIntensity: 0.3 }),
    pants: new THREE.MeshStandardMaterial({ color: pants, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.6 }),
    helmet: new THREE.MeshStandardMaterial({ color: trim, roughness: 0.16, metalness: 0.45, envMapIntensity: 1.5 }),
    stripe: new THREE.MeshStandardMaterial({ color: stripe, roughness: 0.4, metalness: 0.2, envMapIntensity: 0.8 }),
    sock: new THREE.MeshLambertMaterial({ color: lum(jersey) > 0.6 ? trim : jersey }),
    cleat: new THREE.MeshStandardMaterial({ color: lum(trim) > 0.85 ? jersey : trim, roughness: 0.35, metalness: 0.3 }),
    ink: lum(jersey) > 0.6 ? trim : "#ffffff",
  };
}

const HIP = 0.98;
const THIGH = 0.48;

/** One player's body: a small jointed figure posed every frame from what the sim says he's doing. */
class Rig {
  root = new THREE.Group();
  private body = new THREE.Group();
  private pelvis = new THREE.Group();
  private spine = new THREE.Group();
  private head = new THREE.Group();
  private arm: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private elbow: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private leg: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private knee: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  shadow: THREE.Mesh;
  /** Where the ball sits when he has it (world space, updated each frame). */
  hand = new THREE.Vector3();
  private face = 0;
  private stride: number;
  private fall = 0;
  private fallDir = 1;
  /** A one-off move: throw, juke, truck, dive, tackle, swat, stumble. */
  act: { kind: string; t: number; dur: number; dir: number } | null = null;
  private px = 0;
  private py = 0;
  private seen = false;
  private big: boolean;
  private texes: THREE.Texture[] = [];
  private own: THREE.Material[] = [];

  constructor(e: Ent, m: TeamMats, shadow: THREE.Material, glove: THREE.Material, visor: THREE.Material, mask: THREE.Material) {
    const g = G();
    this.big = e.role.startsWith("OL") || e.role.startsWith("DL");
    this.stride = (strHash(e.id) % 628) / 100;
    const skin = new THREE.MeshLambertMaterial({ color: SKIN[strHash(e.p.n) % SKIN.length] as number });
    this.own.push(skin);
    const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      const k = new THREE.Mesh(geo, mat);
      k.position.set(x, y, z);
      k.castShadow = true;
      parent.add(k);
      return k;
    };
    this.root.add(this.body);
    this.body.add(this.pelvis);
    this.pelvis.position.y = HIP;
    this.pelvis.add(this.spine);
    // Upper body.
    const wide = this.big ? 1.22 : 1;
    const deep = this.big ? 0.82 : 0.62;
    mesh(g.torso, m.jersey, this.spine, 0, 0.3, 0).scale.set(wide, 1, deep);
    mesh(g.belt, m.stripe, this.spine, 0, 0.02, 0).scale.set(wide, 1, deep);
    mesh(g.pads, m.jersey, this.spine, 0, 0.56, 0).scale.set(1.0 * wide, 0.32, this.big ? 0.64 : 0.54);
    mesh(g.neck, skin, this.spine, 0, 0.66, 0);
    this.spine.add(this.head);
    this.head.position.set(0, 0.88, -0.02);
    mesh(g.helmet, m.helmet, this.head);
    // A dark mirrored visor across the eyes.
    mesh(g.visor, visor, this.head).castShadow = false;
    // Facemask: two bars round the front and one down the middle.
    for (const y of [-0.07, -0.155]) mesh(g.mask, mask, this.head, 0, y, -0.035).rotation.x = -Math.PI / 2;
    mesh(g.maskBar, mask, this.head, 0, -0.11, -0.235);
    // A stripe over the top, front to back, and a logo dot on each side.
    const st = mesh(g.stripe, m.stripe, this.head, 0, 0, 0);
    st.rotation.y = Math.PI / 2;
    for (const sx of [-1, 1]) {
      const lg = mesh(g.logo, m.stripe, this.head, sx * 0.223, 0.03, 0.01);
      lg.rotation.y = (sx * Math.PI) / 2;
      lg.castShadow = false;
    }
    // Number, front and back.
    if (e.p.j) {
      const t = numberTex(e.p.j, m.ink);
      this.texes.push(t);
      const nm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
      this.own.push(nm);
      const zb = (this.big ? 0.225 : 0.175) + 0.006;
      const bk = mesh(g.num, nm, this.spine, 0, 0.33, zb);
      bk.scale.setScalar(wide * 1.05);
      bk.castShadow = false;
      const f = mesh(g.num, nm, this.spine, 0, 0.34, -zb);
      f.rotation.y = Math.PI;
      f.scale.setScalar(wide * 0.8);
      f.castShadow = false;
    }
    // Arms.
    for (const i of [0, 1] as const) {
      const s = i === 0 ? -1 : 1;
      this.spine.add(this.arm[i]);
      this.arm[i].position.set(s * 0.4 * wide, 0.5, 0);
      mesh(g.upper, m.jersey, this.arm[i], 0, -0.15, 0);
      // Sleeve stripe.
      mesh(g.band, m.stripe, this.arm[i], 0, -0.24, 0).rotation.x = Math.PI / 2;
      this.arm[i].add(this.elbow[i]);
      this.elbow[i].position.y = -0.3;
      mesh(g.fore, skin, this.elbow[i], 0, -0.14, 0);
      mesh(g.hand, glove, this.elbow[i], 0, -0.32, 0);
    }
    // Legs.
    for (const i of [0, 1] as const) {
      const s = i === 0 ? -1 : 1;
      this.pelvis.add(this.leg[i]);
      this.leg[i].position.set(s * 0.15 * wide, 0, 0);
      mesh(g.thigh, m.pants, this.leg[i], 0, -0.24, 0).scale.set(this.big ? 1.2 : 1, 1, this.big ? 1.2 : 1);
      // A stripe down the outside of the pants.
      mesh(g.maskBar, m.stripe, this.leg[i], s * (this.big ? 0.135 : 0.115), -0.24, 0).scale.set(0.8, 2.9, 2.2);
      this.leg[i].add(this.knee[i]);
      this.knee[i].position.y = -THIGH;
      mesh(g.shin, m.sock, this.knee[i], 0, -0.22, 0);
      mesh(g.shoe, m.cleat, this.knee[i], 0, -0.45, -0.06);
    }
    this.root.scale.setScalar(PS * (this.big ? 1.04 : 1));
    this.shadow = new THREE.Mesh(g.shadow, shadow);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 1;
  }

  start(kind: string, dur: number, dir = 1) {
    this.act = { kind, t: 0, dur, dir };
  }

  /** Pose him for this frame. */
  update(e: Ent, sim: PlaySim, dt: number, clock: number, hasBall: boolean, cele: boolean, laid: boolean, catchAct: { kind: string; life: number; max: number } | undefined) {
    // Smooth the position a touch (online snapshots arrive in steps) and work out real speed from it.
    if (!this.seen) {
      this.px = e.x;
      this.py = e.y;
      this.face = e.dir;
      this.seen = true;
    }
    const k = Math.min(1, dt * 30);
    const nx = ease(this.px, e.x, k);
    const ny = ease(this.py, e.y, k);
    this.px = nx;
    this.py = ny;
    const speed = Math.hypot(e.vx, e.vy);
    // The sim marks a defender "down" whenever he's beaten for a moment (a sharp cut, a lost release) as well as
    // when he's really on the ground. Only the second should lay him out: a beaten defender staggers instead.
    const beaten = e.pose === "down" && e.side === "d" && !sim.result && this.act?.kind !== "tackle" && this.fall < 0.5 && !laid;
    const down = e.pose === "down" && !beaten;
    this.face += turn(this.face, e.dir) * Math.min(1, dt * 12);
    this.root.position.set(nx - HALF, 0, -ny);
    this.root.rotation.y = -this.face;
    // A spin move: one full turn on the spot.
    if (this.act?.kind === "spin") this.root.rotation.y += this.act.dir * clamp((this.act.t + dt) / this.act.dur, 0, 1) * Math.PI * 2;

    const a = this.act;
    if (a) {
      a.t += dt;
      if (a.t >= a.dur) this.act = null;
    }
    const at = a ? clamp(a.t / a.dur, 0, 1) : 0;
    const pre = sim.phase === "pre" || sim.phase === "motion";

    // Targets for every joint, then ease to them so nothing snaps.
    let pitch = 0; // whole body forward (−) / back (+)
    let roll = 0;
    let lift = 0;
    let crouch = 0; // 0 standing … 1 deep
    let lean = 0; // spine forward
    let twist = 0;
    const armX: [number, number] = [0, 0];
    const armZ: [number, number] = [0.12, -0.12];
    const elb: [number, number] = [0.25, 0.25];
    const legX: [number, number] = [0, 0];
    const kneeX: [number, number] = [0, 0];
    let headX = 0;

    const moving = speed > 0.6 && !down;
    if (moving) this.stride += dt * (5.2 + speed * 1.25);
    const ph = this.stride;
    const amp = clamp(speed / 6.5, 0, 1);
    // Which way he's moving compared with the way he's facing: backpedal and shuffle look different from a sprint.
    const mvAng = moving ? turn(this.face, Math.atan2(e.vx, e.vy)) : 0;
    const fwd = Math.cos(mvAng);

    if (moving) {
      const sw = Math.sin(ph) * (0.25 + amp * 1.05) * (fwd < -0.3 ? -0.6 : 1);
      // Shoulders turn against the hips, the way a sprinter's do.
      twist = -Math.sin(ph) * 0.2 * amp;
      legX[0] = sw;
      legX[1] = -sw;
      kneeX[0] = -(0.25 + Math.max(0, Math.sin(ph + 2.0)) * (0.6 + amp * 1.55));
      kneeX[1] = -(0.25 + Math.max(0, Math.sin(ph + 2.0 + Math.PI)) * (0.6 + amp * 1.55));
      armX[0] = -sw * 1.0;
      armX[1] = sw * 1.0;
      elb[0] = elb[1] = 1.5;
      lean = fwd < -0.3 ? -0.05 : 0.12 + amp * 0.3;
      lift = Math.abs(Math.sin(ph)) * 0.08 * amp;
      crouch = 0.12;
      roll = Math.sin(mvAng) * 0.12 * amp;
    }

    if (pre && !down) {
      // Alive before the snap: everybody breathes, and the quarterback looks the defense over.
      lift = Math.sin(clock * 1.9 + this.stride) * 0.012;
      if (e.role === "QB" && e.side === "o") this.head.rotation.y = Math.sin(clock * 0.9) * 0.55;
    } else if (this.head.rotation.y !== 0) this.head.rotation.y *= 0.8;
    if (down) {
      // Tackled: he goes over and stays there.
    } else if (beaten) {
      // Lost his man for a beat: off balance, arms out, feet catching up.
      crouch = 0.45;
      lean = 0.35;
      roll = Math.sin(clock * 13 + this.stride) * 0.22;
      armZ[0] = 1.1;
      armZ[1] = -1.1;
      armX[0] = armX[1] = 0.5;
      legX[0] = 0.5;
      legX[1] = -0.4;
      kneeX[0] = kneeX[1] = -0.6;
    } else if (pre && e.pose === "set") {
      const line = this.big;
      if (line) {
        // Three-point stance.
        crouch = 0.95;
        lean = 1.05;
        armX[0] = 0.75;
        elb[0] = 0.1;
        armX[1] = 0.2;
        elb[1] = 1.5;
        headX = -0.7;
      } else if (e.role === "QB") {
        const gun = e.y < -2.5;
        crouch = gun ? 0.3 : 0.55;
        lean = gun ? 0.2 : 0.45;
        armX[0] = armX[1] = gun ? 0.7 : 0.9;
        elb[0] = elb[1] = gun ? 1.1 : 0.3;
        armZ[0] = 0.25;
        armZ[1] = -0.25;
      } else if (e.side === "o") {
        // Receivers and backs: staggered, hands ready.
        crouch = e.role === "RB" ? 0.5 : 0.35;
        lean = e.role === "RB" ? 0.45 : 0.3;
        legX[0] = 0.25;
        legX[1] = -0.2;
        armX[0] = armX[1] = e.role === "RB" ? 0.5 : 0.15;
        elb[0] = elb[1] = e.role === "RB" ? 0.2 : 0.9;
      } else {
        // Defenders: on their toes, swaying a little.
        crouch = 0.4 + Math.sin(clock * 2.2 + this.stride) * 0.05;
        lean = 0.3;
        armX[0] = armX[1] = 0.3;
        elb[0] = elb[1] = 0.8;
        armZ[0] = 0.4;
        armZ[1] = -0.4;
        roll = Math.sin(clock * 1.7 + this.stride) * 0.04;
      }
    } else if (e.pose === "block" || e.pose === "rush") {
      crouch = Math.max(crouch, 0.45);
      lean = 0.45;
      const shove = Math.sin(clock * 9 + this.stride) * 0.15;
      armX[0] = 1.2 + shove;
      armX[1] = 1.2 - shove;
      elb[0] = elb[1] = 0.5;
      if (!moving) {
        const st = Math.sin(clock * 7 + this.stride) * 0.25;
        legX[0] = 0.2 + st;
        legX[1] = -0.3 - st;
        kneeX[0] = kneeX[1] = -0.5;
      }
    } else if (e.pose === "throw" || (e.role === "QB" && e.side === "o" && hasBall && sim.phase === "live")) {
      // Ball up by the ear, front shoulder at the target.
      twist = -0.5;
      armX[1] = 2.5;
      elb[1] = 1.6;
      armZ[1] = -0.5;
      armX[0] = 1.1;
      elb[0] = 0.9;
      crouch = Math.max(crouch, 0.2);
      if (moving) lean *= 0.4;
    } else if (e.pose === "drop") {
      armX[0] = armX[1] = 0.9;
      elb[0] = elb[1] = 1.6;
      armZ[0] = 0.5;
      armZ[1] = -0.5;
    } else if (e.pose === "catch") {
      armX[0] = armX[1] = 1.9;
      elb[0] = elb[1] = 0.5;
      armZ[0] = 0.25;
      armZ[1] = -0.25;
      headX = 0.3;
    } else if (e.pose === "cover" && speed < 2.5) {
      crouch = 0.4;
      lean = 0.25;
      armZ[0] = 0.7;
      armZ[1] = -0.7;
      armX[0] = armX[1] = 0.4;
      elb[0] = elb[1] = 0.6;
    } else if (!moving && !pre) {
      crouch = 0.15;
    }

    if (hasBall && !down && e.pose !== "throw" && !(e.role === "QB" && sim.phase === "live")) {
      // Tucked high and tight in the right arm.
      armX[1] = 0.55;
      elb[1] = 2.0;
      armZ[1] = -0.05;
    }

    // Catches the engine named: reach, leap or lay out.
    if (catchAct && !down) {
      const ct = 1 - catchAct.life / catchAct.max;
      const up = Math.sin(clamp(ct, 0, 1) * Math.PI);
      if (catchAct.kind === "dive") {
        pitch = -1.35 * Math.min(1, ct * 2.5);
        lift = 0.25 * up;
        armX[0] = armX[1] = 2.9;
        elb[0] = elb[1] = 0.1;
      } else if (catchAct.kind === "onehand") {
        lift = 0.45 * up;
        armX[1] = 3.0;
        elb[1] = 0.1;
        armZ[1] = -0.35;
        roll = -0.2 * up;
      } else if (catchAct.kind === "jump" || catchAct.kind === "traffic") {
        lift = (catchAct.kind === "jump" ? 0.95 : 0.55) * up;
        armX[0] = armX[1] = 2.9;
        elb[0] = elb[1] = 0.15;
        legX[0] = 0.3;
        kneeX[0] = -0.9;
        headX = 0.4;
      } else if (catchAct.kind === "toe") {
        armX[0] = armX[1] = 2.0;
        elb[0] = elb[1] = 0.4;
        roll = 0.3 * up;
        crouch = 0.1;
      } else {
        armX[0] = armX[1] = 1.7;
        elb[0] = elb[1] = 0.6;
      }
    }

    if (a) {
      const bump = Math.sin(at * Math.PI);
      if (a.kind === "throw") {
        // Wind up, whip through, follow through across the body.
        const t2 = clamp(at * 1.4, 0, 1);
        twist = -0.5 + t2 * 1.1;
        armX[1] = 2.6 - t2 * 2.2;
        elb[1] = 1.6 - t2 * 1.5;
        armZ[1] = -0.4 + t2 * 0.9;
        armX[0] = 0.6;
        elb[0] = 1.2;
        lean = 0.15 + t2 * 0.25;
      } else if (a.kind === "juke") {
        roll = -a.dir * 0.5 * bump;
        crouch = 0.45 * bump + 0.15;
        armZ[0] = 0.9;
        armZ[1] = -0.9;
      } else if (a.kind === "spin") {
        crouch = 0.35;
        armX[0] = armX[1] = 0.7;
        elb[0] = elb[1] = 1.7;
        armZ[0] = 0.3;
        armZ[1] = -0.3;
        lean = 0.2;
      } else if (a.kind === "truck") {
        lean = 0.75;
        crouch = 0.4;
        armX[0] = 1.3;
        elb[0] = 1.7;
        headX = -0.4;
      } else if (a.kind === "dive" || a.kind === "tackle") {
        pitch = -1.4 * Math.min(1, at * 3);
        lift = 0.35 * bump;
        armX[0] = armX[1] = 2.7;
        elb[0] = elb[1] = 0.15;
        legX[0] = legX[1] = -0.3;
        kneeX[0] = kneeX[1] = -0.2;
      } else if (a.kind === "swat") {
        lift = 0.7 * bump;
        armX[1] = 3.0;
        elb[1] = 0.1;
        armX[0] = 0.6;
        legX[0] = 0.3;
        kneeX[0] = -0.8;
      } else if (a.kind === "stumble") {
        pitch = -0.5 * bump;
        roll = Math.sin(at * 14) * 0.25;
        armZ[0] = 1.0;
        armZ[1] = -1.0;
      } else if (a.kind === "shed") {
        twist = a.dir * 0.8 * bump;
        armX[0] = 1.6;
        armX[1] = 0.2;
        armZ[0] = 0.9;
      } else if (a.kind === "hit") {
        // Knocked back by a block or a truck.
        pitch = 0.5 * bump;
        armZ[0] = 1.1;
        armZ[1] = -1.1;
      } else if (a.kind === "kick") {
        // Plant, swing through, follow through high.
        const t2 = clamp(at * 1.6, 0, 1);
        legX[1] = -0.9 + t2 * 2.6;
        kneeX[1] = -1.1 * (1 - t2);
        legX[0] = -0.1;
        lean = -0.15 * t2;
        armZ[0] = 1.2;
        armX[1] = -0.6;
        lift = 0.12 * bump;
      } else if (a.kind === "spike") {
        const t2 = clamp(at * 2, 0, 1);
        armX[1] = 3.0 - t2 * 2.6;
        elb[1] = 0.2;
        lean = t2 * 0.4;
      }
    }

    if (cele && !down && !a) {
      // Touchdown: bouncing with both arms up.
      const hop = Math.abs(Math.sin(clock * 7 + this.stride));
      lift = hop * 0.45;
      armX[0] = armX[1] = 2.9;
      armZ[0] = 0.5;
      armZ[1] = -0.5;
      elb[0] = elb[1] = 0.2 + hop * 0.3;
      crouch = (1 - hop) * 0.3;
      lean = -0.1;
    }

    // Going down and staying down.
    const wantFall = down ? 1 : 0;
    if (down && this.fall < 0.02) this.fallDir = hash(strHash(e.id) % 977, Math.round(e.y * 10)) > 0.35 ? -1 : 1;
    this.fall = ease(this.fall, wantFall, dt * (down ? 9 : 5));
    if (this.fall > 0.01) {
      const f = this.fall;
      pitch = pitch * (1 - f) + this.fallDir * 1.5 * f;
      lift = lift * (1 - f) + 0.14 * f + Math.sin(f * Math.PI) * 0.18;
      crouch *= 1 - f;
      lean *= 1 - f;
      armX[0] = armX[0] * (1 - f) + 2.2 * f;
      armX[1] = armX[1] * (1 - f) + 0.8 * f;
      armZ[0] = 0.7 * f + armZ[0] * (1 - f);
      armZ[1] = -0.5 * f + armZ[1] * (1 - f);
      legX[0] *= 1 - f;
      legX[1] = legX[1] * (1 - f) + 0.35 * f;
      kneeX[0] = kneeX[0] * (1 - f) - 0.2 * f;
      kneeX[1] = kneeX[1] * (1 - f) - 0.7 * f;
    }

    // Apply. Crouching bends hip and knee together so the feet stay on the ground.
    const q = Math.min(1, dt * 16);
    const cAng = crouch * 0.95;
    const drop = (THIGH + 0.5) * (1 - Math.cos(cAng));
    this.pelvis.position.y = ease(this.pelvis.position.y, HIP - drop, q);
    this.body.rotation.x = ease(this.body.rotation.x, pitch, q);
    this.body.rotation.z = ease(this.body.rotation.z, roll, q);
    this.body.position.y = ease(this.body.position.y, lift, Math.min(1, dt * 22));
    this.spine.rotation.x = ease(this.spine.rotation.x, -lean, q);
    this.spine.rotation.y = ease(this.spine.rotation.y, twist, q);
    this.head.rotation.x = ease(this.head.rotation.x, headX + lean * 0.6, q);
    for (const i of [0, 1] as const) {
      this.arm[i].rotation.x = ease(this.arm[i].rotation.x, armX[i], q);
      this.arm[i].rotation.z = ease(this.arm[i].rotation.z, armZ[i], q);
      this.elbow[i].rotation.x = ease(this.elbow[i].rotation.x, elb[i], q);
      this.leg[i].rotation.x = ease(this.leg[i].rotation.x, legX[i] + cAng, q);
      this.knee[i].rotation.x = ease(this.knee[i].rotation.x, kneeX[i] - cAng * 2, q);
    }
    // Shadow under him: smaller and fainter the higher he is.
    const sh = PS * (this.big ? 1.5 : 1.25) * (1 + this.fall * 0.7) * (1 - Math.min(0.5, this.body.position.y * 0.4));
    this.shadow.position.set(nx - HALF + 0.12, 0.03, -ny + 0.1);
    this.shadow.scale.set(sh, sh, 1);
    // Where the ball goes in his hands.
    this.root.updateMatrixWorld(true);
    this.hand.set(0.03, -0.3, -0.08).applyMatrix4(this.elbow[1].matrixWorld);
  }

  /** Top of the helmet in world space (for name tags). */
  headTop(out: THREE.Vector3) {
    return out.set(0, 0.3, 0).applyMatrix4(this.head.matrixWorld);
  }

  dispose() {
    for (const t of this.texes) t.dispose();
    for (const m of this.own) m.dispose();
  }
}

// ---------------------------------------------------------------- lines on the grass

/** Flat ribbons on the turf (routes, the line of scrimmage, your assignment): one mesh rebuilt each frame. */
class Ribbons {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private col: Float32Array;
  private n = 0;
  private geo = new THREE.BufferGeometry();
  private tmp = new THREE.Color();
  constructor(private max = 900) {
    this.pos = new Float32Array(max * 18);
    this.col = new Float32Array(max * 24);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 4));
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  begin() {
    this.n = 0;
  }
  private quad(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number, color: number, alpha: number, y = 0.05) {
    if (this.n >= this.max) return;
    const p = this.pos;
    const o = this.n * 18;
    const pts = [ax, az, bx, bz, cx, cz, ax, az, cx, cz, dx, dz];
    for (let i = 0; i < 6; i++) {
      p[o + i * 3] = pts[i * 2] as number;
      p[o + i * 3 + 1] = y;
      p[o + i * 3 + 2] = pts[i * 2 + 1] as number;
    }
    this.tmp.setHex(color, THREE.SRGBColorSpace);
    const c = this.col;
    const co = this.n * 24;
    for (let i = 0; i < 6; i++) {
      c[co + i * 4] = this.tmp.r;
      c[co + i * 4 + 1] = this.tmp.g;
      c[co + i * 4 + 2] = this.tmp.b;
      c[co + i * 4 + 3] = alpha;
    }
    this.n++;
  }
  /** A straight piece from one world point to another (x, y in yards). */
  seg(x0: number, y0: number, x1: number, y1: number, w: number, color: number, alpha = 1) {
    const ax = x0 - HALF;
    const az = -y0;
    const bx = x1 - HALF;
    const bz = -y1;
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const nx = (-(bz - az) / len) * w * 0.5;
    const nz = ((bx - ax) / len) * w * 0.5;
    this.quad(ax - nx, az - nz, ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, color, alpha);
  }
  path(pts: [number, number][], w: number, color: number, alpha = 1, dash = 0) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1] as [number, number];
      const [x1, y1] = pts[i] as [number, number];
      if (!dash) {
        this.seg(x0, y0, x1, y1, w, color, alpha);
        continue;
      }
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let d = 0; d < len; d += dash * 2) {
        const a = d / len;
        const b = Math.min(1, (d + dash) / len);
        this.seg(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, w, color, alpha);
      }
    }
  }
  arrow(x0: number, y0: number, x1: number, y1: number, size: number, color: number, alpha = 1) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    const tx = x1 + ux * size;
    const ty = y1 + uy * size;
    const lx = x1 - uy * size * 0.7;
    const ly = y1 + ux * size * 0.7;
    const rx = x1 + uy * size * 0.7;
    const ry = y1 - ux * size * 0.7;
    this.quad(lx - HALF, -ly, tx - HALF, -ty, tx - HALF, -ty, rx - HALF, -ry, color, alpha);
  }
  end() {
    this.geo.setDrawRange(0, this.n * 6);
    (this.geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }
  dispose() {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** Glowing points in the air: the ball's trail, sparks off a big hit, pyro and fireworks. One draw call. */
class Sparks {
  points: THREE.Points;
  private N = 900;
  private pos: Float32Array;
  private col: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private grav: Float32Array;
  private base: Float32Array;
  private next = 0;
  private tmp = new THREE.Color();
  constructor() {
    this.pos = new Float32Array(this.N * 3).fill(-9999);
    this.col = new Float32Array(this.N * 3);
    this.base = new Float32Array(this.N * 3);
    this.vel = new Float32Array(this.N * 3);
    this.life = new Float32Array(this.N);
    this.max = new Float32Array(this.N).fill(1);
    this.grav = new Float32Array(this.N);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    const [cv, c] = canvasOf(64, 64);
    const gr = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.3, "rgba(255,255,255,0.5)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, map: texOf(cv, 1), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life: number, grav: number) {
    const i = this.next;
    this.next = (this.next + 1) % this.N;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.tmp.setHex(color, THREE.SRGBColorSpace);
    this.base.set([this.tmp.r, this.tmp.g, this.tmp.b], i * 3);
    this.life[i] = this.max[i] = life;
    this.grav[i] = grav;
  }
  /** A ball of sparks thrown out in every direction. */
  burst(x: number, y: number, z: number, count: number, speed: number, color: number, life: number, grav: number) {
    for (let k = 0; k < count; k++) {
      const a = hash(k, this.next + 3) * Math.PI * 2;
      const u = hash(k + 31, this.next + 7) * 2 - 1;
      const r = Math.sqrt(1 - u * u);
      const sp = speed * (0.45 + hash(k + 5, this.next) * 0.75);
      this.emit(x, y, z, Math.cos(a) * r * sp, u * sp, Math.sin(a) * r * sp, color, life * (0.6 + hash(k, 9) * 0.6), grav);
    }
  }
  step(dt: number) {
    for (let i = 0; i < this.N; i++) {
      const l = this.life[i] as number;
      if (l <= 0) continue;
      const nl = l - dt;
      this.life[i] = nl;
      const o = i * 3;
      if (nl <= 0) {
        this.pos[o + 1] = -9999;
        continue;
      }
      this.vel[o + 1] = (this.vel[o + 1] as number) - (this.grav[i] as number) * dt;
      const drag = 1 - Math.min(0.9, dt * 1.6);
      for (let k = 0; k < 3; k++) {
        this.vel[o + k] = (this.vel[o + k] as number) * drag;
        this.pos[o + k] = (this.pos[o + k] as number) + (this.vel[o + k] as number) * dt;
      }
      const f = Math.min(1, (nl / (this.max[i] as number)) * 1.6);
      for (let k = 0; k < 3; k++) this.col[o + k] = (this.base[o + k] as number) * f;
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the stage

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 0.5, 0.5, 600);
  private fieldGroup = new THREE.Group();
  private fieldMat: THREE.MeshLambertMaterial;
  private stadium!: Stadium;
  private hype = 0;
  private sun: THREE.DirectionalLight;
  private slow = 0;
  private quality = 0;
  private dpr = 2;
  private kitKey = "";
  private sim: PlaySim | null = null;
  private rigs = new Map<string, Rig>();
  private rigGroup = new THREE.Group();
  private mats: { a: TeamMats; b: TeamMats } | null = null;
  private shadowMat: THREE.MeshBasicMaterial;
  private glove = new THREE.MeshLambertMaterial({ color: 0xf1f2f4 });
  private shoe = new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.05, metalness: 0.9, envMapIntensity: 2 });
  private mask = new THREE.MeshStandardMaterial({ color: 0xd9dee6, roughness: 0.3, metalness: 0.7 });
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private sparks: Sparks;
  private rimLight: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private flash = 0;
  private rush = 0;
  /** Players who are heating up (a star's ability just fired): seconds of flames left. */
  private hot = new Map<string, number>();
  private waves: { x: number; y: number; t: number; col: number }[] = [];
  private flashColor = new THREE.Color(0xffffff);
  private show: { t: number; x: number; y: number; n: number } | null = null;
  private ball: THREE.Group;
  private ballShadow: THREE.Mesh;
  private ribbons = new Ribbons();
  private rings: THREE.Mesh[] = [];
  private ringN = 0;
  private w = 390;
  private h = 700;
  private cam = { fx: HALF, fy: 0, back: 26, height: 18, ahead: 12, lift: 0, side: 1, set: false, orbit: 0, lookUp: 0 };
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private spin = 0;
  /** The chain crew's two markers on the sideline, and the officials. They follow the line of scrimmage, not the play. */
  private sticks: THREE.Group[] = [];
  private refs: THREE.Group[] = [];
  /** Defenders who really went to the ground this down (a dive that missed, a tackle made). */
  private laid = new Set<string>();
  ok = true;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x05070d);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.fog = new THREE.Fog(0x0a1020, 150, 420);
    // Night game: cool light from the sky and the stands, warm white floodlights from two sides.
    this.hemi = new THREE.HemisphereLight(0xb9c8ff, 0x173d22, 0.78);
    this.scene.add(this.hemi);
    // A cold light from past the play, so helmets and shoulders get a bright edge against the grass.
    this.rimLight = new THREE.DirectionalLight(0x9fc4ff, 1.0);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);
    // Something for shiny helmets and visors to reflect.
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pm.dispose();
    // Glow around anything bright: floodlights, LED boards, white paint under the lights.
    try {
      const comp = new EffectComposer(this.renderer);
      comp.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.5, 5.6);
      comp.addPass(this.bloom);
      comp.addPass(new OutputPass());
      this.composer = comp;
    } catch {
      this.composer = null;
    }
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    sun.shadow.camera.updateProjectionMatrix();
    this.sun = sun;
    this.scene.add(sun);
    this.scene.add(sun.target);
    const fill = new THREE.DirectionalLight(0xb7ccff, 0.95);
    fill.position.set(60, 45, -40);
    this.scene.add(fill);

    this.fieldMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false });
    this.scene.add(this.fieldGroup);
    this.buildStadium();
    this.scene.add(this.ribbons.mesh);
    this.scene.add(this.rigGroup);
    this.buildCrew();
    this.sparks = new Sparks();
    this.scene.add(this.sparks.points);

    // The ball: a brown spindle with white stripes.
    this.ball = new THREE.Group();
    const skin = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshPhongMaterial({ color: 0x8a4b22, shininess: 30 }));
    skin.scale.set(1, 1, 1.75);
    this.ball.add(skin);
    for (const z of [-0.17, 0.17]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.018, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      band.position.z = z;
      this.ball.add(band);
    }
    const laces = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    laces.position.y = 0.17;
    this.ball.add(laces);
    this.ball.scale.setScalar(PS * 1.15);
    this.scene.add(this.ball);
    this.ballShadow = new THREE.Mesh(G().shadow, this.shadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.renderOrder = 1;
    this.scene.add(this.ballShadow);
  }

  /** Everything that never moves: turf, aprons, walls, stands, lights, goalposts. Positions are absolute yards (0 = own goal line). */
  private buildStadium() {
    const fg = this.fieldGroup;
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W, 120), this.fieldMat);
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(0, 0, -50);
    turf.receiveShadow = true;
    fg.add(turf);
    // The apron around the field, then the concrete out to the walls.
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W + 20, 142), new THREE.MeshLambertMaterial({ color: 0x1d5830 }));
    apron.receiveShadow = true;
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, -0.02, -50);
    fg.add(apron);
    // Goalposts.
    const yellow = new THREE.MeshLambertMaterial({ color: 0xffd21f, emissive: 0x4a3a00 });
    for (const far of [true, false]) {
      const z = far ? -110 : 10;
      const post = new THREE.Group();
      const cyl = (r: number, len: number) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), yellow);
      const base = cyl(0.14, 3.4);
      base.position.set(0, 1.7, far ? -1.2 : 1.2);
      post.add(base);
      const neck = cyl(0.12, 1.3);
      neck.rotation.x = Math.PI / 2;
      neck.position.set(0, 3.35, far ? -0.6 : 0.6);
      post.add(neck);
      const bar = cyl(0.11, 6.2);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 3.35, 0);
      post.add(bar);
      for (const sx of [-3.1, 3.1]) {
        const up = cyl(0.09, 10);
        up.position.set(sx, 8.35, 0);
        post.add(up);
      }
      post.position.set(0, 0, z);
      fg.add(post);
    }
    // Pylons.
    const orange = new THREE.MeshLambertMaterial({ color: 0xff7a1a, emissive: 0x401800 });
    const pyl = new THREE.BoxGeometry(0.25, 0.8, 0.25);
    for (const a of [0, 100, -10, 110])
      for (const sx of [-HALF, HALF]) {
        const p = new THREE.Mesh(pyl, orange);
        p.position.set(sx, 0.4, -a);
        fg.add(p);
      }
    this.stadium = buildStadium();
    fg.add(this.stadium.group);
  }

  /** Down markers with the crew holding them, and three officials in stripes. */
  private buildCrew() {
    const orange = new THREE.MeshLambertMaterial({ color: 0xff6a1a, emissive: 0x3a1400 });
    const black = new THREE.MeshLambertMaterial({ color: 0x15171b });
    const skin = new THREE.MeshLambertMaterial({ color: 0xc68e6a });
    const [cv, c] = canvasOf(64, 16);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? "#111318" : "#f4f5f7";
      c.fillRect(i * 8, 0, 8, 16);
    }
    const stripes = new THREE.MeshLambertMaterial({ map: texOf(cv, 1) });
    const cap = new THREE.MeshLambertMaterial({ color: 0xf4f5f7 });
    const person = (shirt: THREE.Material, hat: THREE.Material) => {
      const g = new THREE.Group();
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.y = y;
        m.castShadow = true;
        g.add(m);
      };
      add(new THREE.BoxGeometry(0.42, 1.0, 0.3), black, 0.5);
      add(new THREE.CapsuleGeometry(0.3, 0.6, 3, 10), shirt, 1.55);
      add(new THREE.SphereGeometry(0.21, 10, 8), skin, 2.32);
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10), hat, 2.47);
      g.scale.setScalar(PS * 0.92);
      return g;
    };
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6), orange);
      pole.position.y = 2.1;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.12), orange);
      box.position.y = 4.4;
      const holder = person(orange, cap);
      holder.position.set(-0.9, 0, 0.2);
      g.add(pole, box, holder);
      this.sticks.push(g);
      this.scene.add(g);
    }
    for (let i = 0; i < 3; i++) {
      const r = person(stripes, i === 0 ? cap : black);
      this.refs.push(r);
      this.scene.add(r);
    }
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const pr = this.quality >= 1 ? Math.min(dpr, 1.5) : dpr;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(pr);
    this.composer?.setSize(w, h);
  }

  private lastKit: Kit | null = null;
  private applyKit(kit: Kit) {
    this.lastKit = kit;
    const key = JSON.stringify(kit);
    if (key === this.kitKey) return false;
    this.kitKey = key;
    this.fieldMat.map?.dispose();
    this.fieldMat.map = texOf(paintField(kit), Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    this.fieldMat.needsUpdate = true;
    this.stadium.setKit(kit);
    // Uniforms. "a" wears the colors, "b" wears white with a helmet that can't be mistaken for a's.
    const pantsA = lum(kit.oc2) > 0.75 ? "#e9eaee" : shade(kit.oc2, 0.9);
    const stripeA = lum(kit.oc2) > 0.6 ? kit.oc : kit.oc;
    this.mats = {
      a: teamMats(kit.oc, kit.oc2, pantsA, stripeA),
      b: teamMats("#f4f5f7", kit.dc, shade(kit.dc, 0.85), lum(kit.dc) > 0.6 ? "#20242c" : "#f4f5f7"),
    };
    return true;
  }

  private rebuildRigs(sim: PlaySim, kit: Kit) {
    for (const r of this.rigs.values()) {
      this.rigGroup.remove(r.root);
      this.rigGroup.remove(r.shadow);
      r.dispose();
    }
    this.rigs.clear();
    if (!this.mats) return;
    for (const e of sim.ents) {
      const colors = kit.swap ? e.side === "d" : e.side === "o";
      const rig = new Rig(e, colors ? this.mats.a : this.mats.b, this.shadowMat, this.glove, this.shoe, this.mask);
      this.rigs.set(e.id, rig);
      this.rigGroup.add(rig.root);
      this.rigGroup.add(rig.shadow);
    }
  }

  private ring(x: number, y: number, r: number, color: number, alpha: number, fill = false) {
    let m = this.rings[this.ringN];
    if (!m) {
      m = new THREE.Mesh(G().ring, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 3;
      this.rings.push(m);
      this.scene.add(m);
    }
    this.ringN++;
    m.geometry = fill ? G().disc : G().ring;
    m.visible = true;
    m.position.set(x - HALF, 0.06 + this.ringN * 0.0008, -y);
    m.scale.set(r, r, 1);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.setHex(color, THREE.SRGBColorSpace);
    mat.opacity = alpha;
  }

  /** Tell the stage what just happened in the play, so bodies react. */
  events(sim: PlaySim, events: string[]) {
    for (const ev of events) {
      const car = sim.carrier();
      const rig = (id: string | undefined | null) => (id ? this.rigs.get(id) : undefined);
      if (ev === "td") {
        const kit = this.lastKit;
        const mine = sim.result?.defTd ? (kit?.swap ? kit.oc : "#ffffff") : (kit?.swap ? "#ffffff" : (kit?.oc ?? "#ffffff"));
        this.flashColor.set(mine);
        this.flash = 1;
        this.show = { t: 0, x: sim.ball.x, y: sim.result?.defTd ? -sim.o.los - 2 : 102 - sim.o.los, n: 0 };
        this.stadium.celebrate("TOUCHDOWN", mine);
        this.sparks.burst(sim.ball.x - HALF, 1.5, -sim.ball.y, 60, 12, 0xffd21f, 0.9, 14);
      } else if (ev === "pick" || ev === "fumble") {
        this.flashColor.set("#ffffff");
        this.flash = 0.7;
        this.stadium.celebrate(ev === "pick" ? "INTERCEPTION" : "FUMBLE", "#e33d3d");
        this.sparks.burst(sim.ball.x - HALF, 1.5, -sim.ball.y, 30, 9, 0xffffff, 0.5, 10);
      } else if (ev === "sack") {
        this.stadium.celebrate("SACK", "#e33d3d");
        this.sparks.burst(sim.qb.x - HALF, 1.2, -sim.qb.y, 26, 8, 0xffffff, 0.45, 10);
      } else if (ev === "truck" || ev === "broken") this.sparks.burst(sim.ball.x - HALF, 1.4, -sim.ball.y, 22, 8, 0xffe27a, 0.4, 10);
      else if (ev.startsWith("star:")) {
        const st = sim.byId.get(ev.slice(5));
        if (st) {
          this.sparks.burst(st.x - HALF, 1.6, -st.y, 28, 7, 0xffd21f, 0.6, 4);
          this.hot.set(st.id, 2.2);
        }
      }
      if (ev === "pass" || ev === "run" || ev === "sack" || ev === "broken" || ev === "truck" || ev === "pick" || ev === "fumble") {
        // Every hit: turf kicked up and a ring that races out across the grass.
        const big = ev !== "pass" && ev !== "run";
        this.sparks.burst(sim.ball.x - HALF, 0.3, -sim.ball.y, big ? 34 : 20, big ? 9 : 6, 0x6fbf62, 0.55, 22);
        this.waves.push({ x: sim.ball.x, y: sim.ball.y, t: 0, col: big ? 0xffffff : 0xdfffe0 });
      }
      if (ev === "juke" || ev === "spin") this.sparks.burst(sim.ball.x - HALF, 0.2, -sim.ball.y, 10, 4, 0x8fd47f, 0.35, 18);
      if (ev === "snag:perfect" || ev === "snag:good") this.sparks.burst(sim.ball.x - HALF, 2.4, -sim.ball.y, 18, 6, 0x9fe8ff, 0.45, 6);
      if (ev === "td" || ev === "pick" || ev === "fumble") this.hype = 1;
      else if (ev === "sack" || ev === "catch" || ev === "broken" || ev === "truck") this.hype = Math.max(this.hype, 0.55);
      if (ev.startsWith("throw:")) rig(sim.qb.id)?.start("throw", 0.42);
      else if (ev === "juke") rig(car?.id)?.start("juke", 0.3, (car?.vx ?? 0) >= 0 ? 1 : -1);
      else if (ev === "truck") rig(car?.id)?.start("truck", 0.5);
      else if (ev === "spin") rig(car?.id)?.start("spin", 0.42, (car?.vx ?? 0) >= 0 ? 1 : -1);
      else if (ev === "dive") rig(car?.id)?.start("dive", 0.6);
      else if (ev === "broken" || ev === "ankles") rig(car?.id)?.start("stumble", 0.5);
      else if (ev === "lunge") {
        rig(sim.userDef)?.start("tackle", 0.6);
        if (sim.userDef) this.laid.add(sim.userDef);
      }
      else if (ev === "swat") rig(sim.userDef)?.start("swat", 0.55);
      else if (ev === "strip") rig(sim.userDef)?.start("shed", 0.4, 1);
      else if (ev === "shed") rig(sim.userDef)?.start("shed", 0.35, 1);
      else if (ev === "pass" || ev === "run" || ev === "sack") {
        rig(sim.result?.by)?.start("tackle", 0.7);
        if (sim.result?.by) this.laid.add(sim.result.by);
      }
      else if (ev === "td") rig(sim.result?.defTd ? sim.ball.held : (sim.result?.target ?? car?.id))?.start("spike", 0.7);
    }
  }

  /** Start a one-off move on one player (the kick scene uses this; plays use `events`). */
  play(id: string, kind: string, dur: number) {
    this.rigs.get(id)?.start(kind, dur);
  }

  /** Move the camera toward where PlayField wants it. */
  aim(want: CamWant, dt: number, snap = false) {
    const c = this.cam;
    const k = snap || !c.set ? 1 : dt * want.speed;
    c.set = true;
    c.fx = ease(c.fx, want.fx, k);
    c.fy = ease(c.fy, want.fy, k);
    c.back = ease(c.back, want.back, snap ? 1 : dt * 2.6);
    c.height = ease(c.height, want.height, snap ? 1 : dt * 2.6);
    c.ahead = ease(c.ahead, want.ahead, snap ? 1 : dt * 2.6);
    c.lift = ease(c.lift, want.lift, snap ? 1 : dt * 6);
    c.side = want.flip ? -1 : 1;
    c.orbit = ease(c.orbit, want.orbit ?? 0, snap ? 1 : dt * 2.2);
    c.lookUp = ease(c.lookUp, want.lookUp ?? 0, snap ? 1 : dt * 3);
  }

  /** World (yards, height) → screen pixels. The third number is pixels per yard at that spot; the fourth is false when it's behind the camera. */
  project(x: number, y: number, z = 0): [number, number, number, boolean] {
    const v = this.v.set(x - HALF, z, -y);
    const d = v.distanceTo(this.camera.position);
    v.project(this.camera);
    const ppy = (this.h / (2 * Math.tan((this.camera.fov * Math.PI) / 360))) / Math.max(1, d);
    return [(v.x * 0.5 + 0.5) * this.w, (-v.y * 0.5 + 0.5) * this.h, ppy, v.z < 1 && v.z > -1];
  }

  /** Screen pixels → the spot on the grass under them. A touch above the horizon lands far downfield. */
  unproject(px: number, py: number): [number, number] {
    this.v2.set((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1, 0.5);
    this.ray.setFromCamera(new THREE.Vector2(this.v2.x, this.v2.y), this.camera);
    const hit = this.ray.ray.intersectPlane(this.ground, this.v);
    if (!hit) {
      const d = this.ray.ray.direction;
      return [this.camera.position.x + d.x * 200 + HALF, -(this.camera.position.z + d.z * 200)];
    }
    return [hit.x + HALF, -hit.z];
  }

  /** Top of a player's helmet on screen (for his name). */
  headOf(id: string): [number, number, number, boolean] | null {
    const r = this.rigs.get(id);
    if (!r) return null;
    const p = r.headTop(this.v2);
    return this.project(p.x + HALF, -p.z, p.y);
  }

  frame(sim: PlaySim, kit: Kit, o: Overlay, dt: number) {
    const kitChanged = this.applyKit(kit);
    if (kitChanged || sim !== this.sim || this.rigs.size !== sim.ents.length) {
      this.sim = sim;
      this.laid.clear();
      this.rebuildRigs(sim, kit);
    }
    this.fieldGroup.position.z = sim.o.los;
    const onD = o.side === "d";
    this.hype = Math.max(0, this.hype - dt * 0.35);
    this.stadium.tick(o.clock, this.hype);
    // The floodlight (and its shadows) follows the play.
    this.sun.target.position.set(this.cam.fx - HALF, 0, -this.cam.fy);
    this.sun.position.set(this.cam.fx - HALF - 26, 62, -this.cam.fy + 30);
    // A phone that can't keep up gets a lighter picture: fewer pixels first, then no cast shadows.
    this.slow = dt > 0.034 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 2.5 && this.quality < 2) {
      this.quality++;
      this.slow = 0;
      if (this.quality === 1) this.resize(this.w, this.h, this.dpr);
      else {
        // Last resort: no cast shadows and no glow pass.
        this.sun.castShadow = false;
        this.composer = null;
        this.renderer.setPixelRatio(Math.min(this.dpr, 1.25));
      }
    }

    // Camera.
    const c = this.cam;
    const aspect = this.w / this.h;
    // A tall phone gets a tall field of view so the width of the field still fits.
    const hf = aspect < 1 ? 54 : 82;
    const vf = clamp((2 * Math.atan(Math.tan((hf * Math.PI) / 360) / aspect) * 180) / Math.PI, 30, 96);
    const punch = o.punch ?? 0;
    // Speed rush: in the open field the view widens a touch the faster the man with the ball is going. Kept small and
    // slow (it was 11% and came on in a third of a second once a runner got outside and up to speed, which read as
    // the camera changing angle mid-run), and never on a quarterback scramble, which keeps the passing view.
    const fast = (sim.phase === "run" || sim.phase === "ret") && !sim.result && !sim.scramble ? sim.carrier() : undefined;
    const rush = fast ? clamp((Math.hypot(fast.vx, fast.vy) - 5.6) / 3, 0, 1) : 0;
    this.rush = ease(this.rush, rush, dt * 1.2);
    this.camera.fov = vf * (1 - punch * 0.05) * (1 + this.rush * 0.03);
    this.camera.aspect = aspect;
    const swing = Math.abs(c.orbit) > 0.01;
    const panX = swing ? c.fx - HALF : (c.fx - HALF) * 0.55;
    const sx = o.shake > 0.2 ? Math.sin(o.clock * 90) * o.shake * 0.03 : 0;
    const sy = o.shake > 0.2 ? Math.cos(o.clock * 70) * o.shake * 0.03 : 0;
    this.camera.position.set(panX + sx + Math.sin(c.orbit) * c.back, c.height + sy, -(c.fy - c.side * Math.cos(c.orbit) * c.back));
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(panX * 1.0, c.lookUp, -(c.fy + c.side * c.ahead));
    if (Math.abs(c.lift) > 0.5) this.camera.setViewOffset(this.w, this.h, 0, c.lift, this.w, this.h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);

    // Chain crew on the near sideline; officials on both ends of the line and one behind the offense.
    const [s0, s1] = this.sticks as [THREE.Group, THREE.Group];
    s0.position.set(-HALF - 2.6, 0, 0);
    s1.visible = o.toGo > 0 && sim.o.los + o.toGo < 100;
    s1.position.set(-HALF - 2.6, 0, -o.toGo);
    const [r0, r1, r2] = this.refs as [THREE.Group, THREE.Group, THREE.Group];
    // The back judge stands deep, off to one side of the middle.
    r0.position.set(11, 0, -Math.min(27, 108 - sim.o.los));
    r0.rotation.y = Math.PI;
    r1.position.set(-HALF - 1.4, 0, -0.2);
    r1.rotation.y = -Math.PI / 2;
    r2.position.set(HALF + 1.4, 0, -0.2);
    r2.rotation.y = Math.PI / 2;

    // Players.
    const party = !!sim.result?.td;
    const partySide = sim.result?.defTd ? "d" : "o";
    for (const e of sim.ents) {
      const rig = this.rigs.get(e.id);
      if (!rig) continue;
      const has = sim.ball.held === e.id && !sim.ball.air;
      rig.update(e, sim, dt, o.clock, has, party && e.side === partySide, this.laid.has(e.id), o.fx?.acts.get(e.id));
    }

    // Ball.
    const b = sim.ball;
    this.spin += dt * 26;
    const holder = b.held && !b.air ? this.rigs.get(b.held) : undefined;
    if (holder && sim.phase !== "pre" && sim.phase !== "motion") {
      this.ball.position.copy(holder.hand);
      this.ball.rotation.set(0.3, holder.root.rotation.y, 0);
      this.ballShadow.visible = false;
    } else if (b.air) {
      const a = b.air;
      const zh = 1.6 * PS * 0.75 + b.z * 1.15;
      this.ball.position.set(b.x - HALF, zh, -b.y);
      const k = clamp(a.t / a.dur, 0, 1);
      // Nose along the flight path: up on the way out, down on the way in.
      const yaw = Math.atan2(a.x1 - a.x0, a.y1 - a.y0);
      const climb = (1 - 2 * k) * Math.min(0.9, (a.peak * 2.3) / Math.max(4, Math.hypot(a.x1 - a.x0, a.y1 - a.y0)));
      this.ball.rotation.order = "YXZ";
      this.ball.rotation.set(climb, -yaw, this.spin);
      this.ballShadow.visible = true;
      this.ballShadow.position.set(b.x - HALF, 0.04, -b.y);
      const s = 0.9 + Math.min(1.2, b.z * 0.08);
      this.ballShadow.scale.set(s, s, 1);
    } else {
      // On the ground: at the spot before the snap, or loose.
      this.ball.position.set(b.x - HALF, 0.17 * PS * 1.15, -b.y);
      this.ball.rotation.set(0, 0, 0);
      this.ballShadow.visible = true;
      this.ballShadow.position.set(b.x - HALF, 0.04, -b.y);
      this.ballShadow.scale.set(0.8, 0.8, 1);
    }

    // Paint on the grass.
    const rb = this.ribbons;
    rb.begin();
    this.ringN = 0;
    // The broadcast lines: a bright core with a soft glow either side.
    const tv = (y: number, col: number) => {
      rb.seg(0, y, FIELD_W, y, 1.5, col, 0.1);
      rb.seg(0, y, FIELD_W, y, 0.8, col, 0.22);
      rb.seg(0, y, FIELD_W, y, 0.3, col, 0.95);
    };
    tv(0, 0x4aa3ff);
    if (o.toGo > 0 && sim.o.los + o.toGo < 100) tv(o.toGo, 0xffd21f);
    const pre = sim.phase === "pre";
    if (pre && !onD) this.routes(sim);
    const me = onD && sim.userDef ? sim.byId.get(sim.userDef) : undefined;
    if (me && (pre || sim.phase === "motion" || sim.phase === "live")) {
      // Your job on defense: the man you have, or the zone you own.
      const man = me.man ? sim.byId.get(me.man) : me.pose === "rush" || me.role.startsWith("DL") || (sim.o.look === "blitz" && me.role === "LB1") ? sim.qb : undefined;
      const zone = sim.o.look === "zone" || sim.o.look === "deep" ? ZONES[sim.o.look][me.role] : undefined;
      if (man) {
        rb.path([[me.x, me.y], [man.x, man.y]], 0.22, 0x78c8ff, 0.9, 0.8);
        this.ring(man.x, man.y, 1.9, 0x78c8ff, 0.9);
      } else if (zone) {
        this.ring(zone[0], zone[1], zone[2] ? 5.5 : 4.5, 0x78c8ff, 0.75);
        this.ring(zone[0], zone[1], zone[2] ? 5.2 : 4.2, 0x78c8ff, 0.12, true);
      }
    }
    // Open / contested / covered under each receiver while the quarterback has it.
    if (sim.phase === "live" && !onD) {
      for (const r of sim.targets) {
        const ring = sim.rings[r.id] ?? 1;
        const R = 1.9 + (ring === 2 ? Math.sin(o.clock * 7) * 0.12 : 0);
        if (ring === 2) this.ring(r.x, r.y, R * 0.95, RING_COL[ring], 0.28, true);
        this.ring(r.x, r.y, R, RING_COL[ring], ring === 0 ? 0.6 : 0.95);
      }
    }
    // Where the ball is coming down.
    if (b.air) {
      const k = 1 - clamp(b.air.t / b.air.dur, 0, 1);
      if (onD) this.ring(b.air.x1, b.air.y1, 1.0 + k * 1.2, 0xffffff, 0.9);
      else {
        // The catch: a gold target where the ball comes down and a white ring closing onto it. Tap as they meet.
        const left = Math.max(0, b.air.dur - b.air.t);
        const now = left <= 0.5;
        this.ring(b.air.x1, b.air.y1, 1.6, now ? 0x3ddc84 : 0xffd21f, 1);
        this.ring(b.air.x1, b.air.y1, 1.5, now ? 0x3ddc84 : 0xffd21f, now ? 0.45 : 0.15, true);
        this.ring(b.air.x1, b.air.y1, 1.6 + left * 4.2, 0xffffff, 0.95);
      }
      if (onD) {
        this.ring(b.air.x1, b.air.y1, 2.3 + k * 2.2, 0xffd21f, 0.95);
        this.ring(b.air.x1, b.air.y1, 2.2 + k * 2.2, 0xffd21f, 0.18, true);
        if (me) rb.path([[me.x, me.y], [b.air.x1, b.air.y1]], 0.22, 0xffd21f, 0.9, 0.8);
      }
    }
    // On defense: the man with the ball is the target.
    const bc = onD && !sim.result && sim.phase !== "ret" ? sim.carrier() : undefined;
    if (bc) {
      this.ring(bc.x, bc.y, 1.9 + Math.sin(o.clock * 9) * 0.15, 0xff5a4a, 0.95);
      if (me) rb.path([[me.x, me.y], [bc.x, bc.y]], 0.2, 0xff5a4a, 0.8, 0.8);
    }
    // Who you're controlling.
    const mine = onD ? (sim.phase === "done" ? undefined : me) : sim.phase === "live" ? sim.qb : sim.phase === "run" || sim.phase === "ret" ? sim.carrier() : undefined;
    if (mine) {
      this.ring(mine.x, mine.y, 1.5, onD ? 0x5ad1ff : 0xffffff, 0.95);
      this.ring(mine.x, mine.y, 1.4, onD ? 0x5ad1ff : 0xffffff, 0.16, true);
    }
    // Stars: a thin gold ring at their feet.
    if (sim.phase !== "done") for (const e of sim.ents) if (e.ab) this.ring(e.x, e.y, 1.22, 0xffd21f, 0.7);
    // The slingshot's landing spot.
    if (o.aim && sim.phase === "live") {
      const lob = o.aim.kind === "lob";
      const rr = 1.1 + (1 - o.aim.settle) * 1.6;
      this.ring(o.aim.x, o.aim.y, rr, lob ? 0xffffff : 0xffd640, 0.95);
      this.ring(o.aim.x, o.aim.y, rr * 0.92, lob ? 0xffffff : 0xffd640, 0.2, true);
      const on = o.aim.on ? sim.byId.get(o.aim.on) : undefined;
      if (on) this.ring(on.x, on.y, 2.4, 0xffffff, 1);
    }
    // Shockwaves from hits.
    this.waves = this.waves.filter((wv) => (wv.t += dt) < 0.5);
    for (const wv of this.waves) this.ring(wv.x, wv.y, 0.8 + wv.t * 14, wv.col, (1 - wv.t / 0.5) * 0.8);
    // Arrows marching along the line to gain, pointing the way you're going.
    if (o.toGo > 0 && sim.o.los + o.toGo < 100 && sim.phase !== "done") {
      for (let x = 1.5 + ((o.clock * 2.2) % 4); x < FIELD_W - 1; x += 4) rb.arrow(x, o.toGo - 0.9, x, o.toGo + 0.2, 0.7, 0xffd21f, 0.5);
    }
    for (let i = this.ringN; i < this.rings.length; i++) (this.rings[i] as THREE.Mesh).visible = false;
    rb.end();

    // Effects in the air: the ball's glow, sparks, fireworks.
    if (b.air) this.sparks.emit(b.x - HALF + (hash(Math.floor(o.clock * 240), 3) - 0.5) * 0.2, this.ball.position.y, -b.y, 0, 0, 0, b.air.kind === "bullet" ? 0xffc84a : 0xcfe4ff, 0.32, 0);
    const run = (sim.phase === "run" || sim.phase === "ret") && !sim.result ? sim.carrier() : undefined;
    if (run && Math.hypot(run.vx, run.vy) > 6.4 && hash(Math.floor(o.clock * 60), 9) > 0.45) this.sparks.emit(run.x - HALF, 0.4, -run.y, 0, 0.6, 0, 0xffffff, 0.3, 0);
    if (this.show) {
      const sh = this.show;
      sh.t += dt;
      // Fireworks over the stands and pyro at the back of the end zone, for four seconds.
      while (sh.n < sh.t * 3.2 && sh.n < 13) {
        const k = sh.n++;
        const fx = (hash(k, 71) - 0.5) * 90;
        // All round the bowl, so whichever way the camera is facing there are some in the sky.
        const fz = -sh.y + (k % 2 ? 1 : -1) * (34 + hash(k, 13) * 30);
        const col = [this.flashColor.getHex(), 0xffd21f, 0xffffff, 0xff5a4a][k % 4] as number;
        this.sparks.burst(fx, 44 + hash(k, 5) * 22, fz, 70, 26, col, 1.5, 9);
      }
      if (sh.t < 2.6) for (const px of [-HALF + 2, HALF - 2]) for (let i = 0; i < 2; i++) this.sparks.emit(px, 0.5, -sh.y - 4, (hash(sh.n + i, sh.t * 90) - 0.5) * 3, 17 + hash(i, sh.t * 60) * 9, (hash(i + 5, sh.t * 70) - 0.5) * 3, i ? 0xffd21f : 0xfff3c0, 0.75, 16);
      if (sh.t > 4.6) this.show = null;
    }
    // Heating up: flames licking off a star whose ability just fired.
    for (const [id, left] of this.hot) {
      const e = sim.byId.get(id);
      if (!e || left <= 0) {
        this.hot.delete(id);
        continue;
      }
      this.hot.set(id, left - dt);
      for (let i = 0; i < 2; i++) {
        const a = hash(Math.floor(o.clock * 120) + i, 91) * Math.PI * 2;
        this.sparks.emit(e.x - HALF + Math.cos(a) * 0.5, 0.6 + hash(i, Math.floor(o.clock * 90)) * 2.2, -e.y + Math.sin(a) * 0.5, 0, 3.2, 0, i ? 0xff7a1a : 0xffd21f, 0.4, -2);
      }
    }
    // Phone flashes twinkling round the bowl all night, and a wave of them when something happens.
    const tw = 0.25 + this.hype * 2.2;
    for (let i = 0; i < 3; i++) {
      if (hash(Math.floor(o.clock * 60) + i * 17, 23) > tw * 0.35) continue;
      const t = hash(Math.floor(o.clock * 60), i + 31);
      const up = 4 + hash(Math.floor(o.clock * 60), i + 57) * 40;
      const sideX = (hash(Math.floor(o.clock * 60), i + 5) > 0.5 ? 1 : -1) * (HALF + 12 + up * 1.05);
      const endOn = hash(Math.floor(o.clock * 60), i + 77) > 0.7;
      const absY = -30 + t * 160;
      if (endOn) this.sparks.emit((t - 0.5) * 90, up, -(sim.o.los > 50 ? -22 - up : 122 + up) + sim.o.los, 0, 0, 0, 0xffffff, 0.14, 0);
      else this.sparks.emit(sideX, up, -(absY - sim.o.los), 0, 0, 0, 0xffffff, 0.14, 0);
    }
    this.sparks.step(dt);
    // The lights jump on a score or a turnover, then settle.
    this.flash = Math.max(0, this.flash - dt * 1.1);
    this.hemi.intensity = 0.78 + this.flash * 1.5;
    this.hemi.color.setHex(0xcfdcff).lerp(this.flashColor, this.flash * 0.7);
    if (this.bloom) this.bloom.strength = 0.32 + this.flash * 0.35 + this.hype * 0.1;
    this.rimLight.target.position.set(this.cam.fx - HALF, 1, -this.cam.fy);
    this.rimLight.position.set(this.cam.fx - HALF + 14, 26, -(this.cam.fy + this.cam.side * 46));

    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  /** The play art before the snap: routes, the run path, motion, who's blocking. */
  private routes(sim: PlaySim) {
    const rb = this.ribbons;
    const run = sim.runPath();
    if (run.length > 1) {
      rb.path(run, 0.42, 0xffe259, 0.95);
      const [a, b] = [run[run.length - 2] as [number, number], run[run.length - 1] as [number, number]];
      rb.arrow(a[0], a[1], b[0], b[1], 1.1, 0xffe259, 0.95);
    }
    if (sim.mover && sim.motion) {
      rb.path([[sim.mover.sx, sim.mover.sy], [sim.motion.to[0], sim.motion.to[1]]], 0.28, 0x78c8ff, 0.95, 0.5);
      this.ring(sim.motion.to[0], sim.motion.to[1], 0.5, 0x78c8ff, 0.95, true);
    }
    for (const r of sim.skill) {
      if (r === sim.runner || sim.targets.includes(r)) continue;
      rb.seg(r.x, r.y + 0.6, r.x, r.y + 1.6, 0.22, 0xffffff, 0.75);
      rb.seg(r.x - 0.7, r.y + 1.6, r.x + 0.7, r.y + 1.6, 0.22, 0xffffff, 0.75);
    }
    for (const r of sim.targets) {
      const path = sim.routePath(r);
      if (path.length < 2) continue;
      const first = r.role === sim.o.play.read;
      const col = first ? 0xffe259 : 0xffffff;
      rb.path(path, first ? 0.4 : 0.3, col, first ? 0.95 : 0.8);
      const [a, b] = [path[path.length - 2] as [number, number], path[path.length - 1] as [number, number]];
      if (sim.routes[r.role as keyof typeof sim.routes]?.end === "sit") this.ring(b[0], b[1], 0.55, col, 0.95, true);
      else rb.arrow(a[0], a[1], b[0], b[1], first ? 1.0 : 0.85, col, first ? 0.95 : 0.85);
    }
  }

  dispose() {
    for (const r of this.rigs.values()) r.dispose();
    this.ribbons.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry && !Object.values(G()).includes(m.geometry as never)) m.geometry.dispose();
    });
    this.fieldMat.map?.dispose();
    this.stadium.dispose();
    this.renderer.dispose();
    // Give the graphics context back now: phones only allow a handful at once, and every down's field and every kick makes one.
    this.renderer.forceContextLoss();
  }
}

/** Can this phone draw the 3D field at all? */
export function canStage(): boolean {
  try {
    const cv = document.createElement("canvas");
    return !!(cv.getContext("webgl2") || cv.getContext("webgl"));
  } catch {
    return false;
  }
}
