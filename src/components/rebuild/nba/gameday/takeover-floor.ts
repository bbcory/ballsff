/**
 * Rebuild NBA · Gameday — what a takeover with its own thing shows on the floor (play/takeovers `sights`): a lit stretch, a line, lit places, rings, the man to
 * throw it to. Only the picture. Made the first time there is something to show; a game without one never makes it. Feet, as the rules have them.
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Sight } from "@/lib/rebuild/nba/play/takeovers/base";

const GRAY = new THREE.Color(0xcfd6dd), GOLD = new THREE.Color(0xffc83a), DARK = new THREE.Color(0x05070d);
/** Over the wood and the paint on it, under the rings the game itself puts down. */
const UP = 0.028;
type Flat = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

/** From an arc `r` round the rim to the line `far` feet from the baseline, side to side. */
function stretch(r: number, far: number): THREE.BufferGeometry {
  const half = CT.w / 2, a = r > half ? Math.acos(half / r) : 0, s = new THREE.Shape();
  for (let i = 0; i <= 40; i++) {
    const q = a + ((Math.PI - 2 * a) * i) / 40, [x, y] = [CT.rimX + Math.cos(q) * r, CT.rimY + Math.sin(q) * r];
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
  }
  s.lineTo(CT.rimX - half, far);
  s.lineTo(CT.rimX + half, far);
  return new THREE.ShapeGeometry(s, 1);
}
/** A band `w` wide along that arc, as far as the floor goes. */
function arc(r: number, w: number): THREE.BufferGeometry {
  const half = CT.w / 2, a = r > half ? Math.acos(half / r) : 0;
  return new THREE.RingGeometry(r - w / 2, r + w / 2, 64, 1, a, Math.PI - 2 * a).translate(CT.rimX, CT.rimY, 0);
}

/** A soft beam from above: brightest in its middle at the floor, gone at its sides and its top (added light: black is nothing). It stands across the floor, toward whoever looks from midcourt. */
function beam(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(6.4, 15, 12, 8).translate(0, 7.5, 0), p = g.attributes["position"]!, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) / 15, wide = 3.2 * (1 - up * 0.45), side = Math.min(1, Math.abs(p.getX(i)) / wide);
    c.fill((1 - up) ** 1.4 * Math.cos((side * Math.PI) / 2) ** 2, i * 3, i * 3 + 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

/** What trails behind a man, off the glow the game already has (fx3d.ts): nothing new to draw. */
export interface Trailer {
  root: { position: THREE.Vector3 };
  handAt(out: THREE.Vector3, right?: boolean): THREE.Vector3;
}
/** Seconds between two, and how fast a hand has to go to leave one (feet a second). */
const EVERY = 0.024, QUICK = 11;
export class Trails {
  private at = 0;
  private was = [new THREE.Vector3(), new THREE.Vector3()];
  private of = -1;
  private now = new THREE.Vector3();
  show(list: readonly Sight[], color: THREE.Color, rigs: readonly Trailer[], fx: { spawn(kind: "glow", x: number, y: number, z: number, color: number, s0: number, s1: number, T: number, a?: number): void }, dt: number) {
    const s = list.find((q) => q.k === "trail"), rig = s?.k === "trail" ? rigs[s.e] : undefined;
    if (s?.k !== "trail" || !rig) return void (this.of = -1);
    this.at += dt;
    if (this.at < EVERY) return;
    const c = color.getHex(), gone = this.at;
    this.at = 0;
    // (His feet: a stripe on the floor, below.)
    if (s.of === "feet") return;
    this.was.forEach((was, k) => {
      const p = rig.handAt(this.now, k === 1);
      // (His arms hanging leave nothing: it is the swipe one sees.)
      if (this.of === s.e && p.distanceTo(was) > QUICK * gone) for (const q of [0, 0.5]) fx.spawn("glow", p.x + (was.x - p.x) * q, p.y + (was.y - p.y) * q, p.z + (was.z - p.z) * q, c, 0.9, 0.2, 0.3, 0.7);
      was.copy(p);
    });
    this.of = s.e;
  }
}

/** Where he has been this last second: a stripe of light on the floor, wide at his heels and gone at its end. */
const LONG = 34, STEP = 0.03;
class Stripe {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private at: [number, number][] = [];
  private since = 0;
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = [], c = new Float32Array(LONG * 8).fill(1);
    for (let i = 0; i < LONG; i++) {
      // (How much of it is there, not how bright: added light of a cold color turns pink on the wood.)
      c[i * 8 + 3] = c[i * 8 + 7] = 0.9 * (1 - i / (LONG - 1)) ** 1.2;
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LONG * 6), 3));
    g.setAttribute("color", new THREE.BufferAttribute(c, 4));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  /** `on`: he leaves one just now; else what there is runs out behind him. */
  step(on: { x: number; y: number } | null, color: THREE.Color, dt: number) {
    this.since += dt;
    if (on && !this.at.length) this.at.push([on.x, on.y]);
    if (this.since >= STEP) {
      this.since = 0;
      if (on) this.at.unshift([on.x, on.y]);
      if (!on || this.at.length > LONG) this.at.pop();
    } else if (on) this.at[0] = [on.x, on.y];
    this.mesh.visible = this.at.length > 1;
    if (!this.mesh.visible) return;
    const p = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, n = this.at.length;
    let [ax, ay] = [0, 1];
    for (let i = 0; i < LONG; i++) {
      const [x, y] = this.at[Math.min(i, n - 1)]!, [u, v] = this.at[Math.min(i + 1, n - 1)]!, d = Math.hypot(x - u, y - v), w = 1.5 * (1 - i / LONG) ** 0.6;
      if (d > 0.02) [ax, ay] = [(y - v) / d, (u - x) / d];
      p.setXYZ(i * 2, x + ax * w, 0.012, y + ay * w);
      p.setXYZ(i * 2 + 1, x - ax * w, 0.012, y - ay * w);
    }
    p.needsUpdate = true;
    this.mesh.material.color.copy(color);
  }
}

export class TakeoverFloor {
  private stripe: Stripe | null = null;
  private group = new THREE.Group();
  private made = new Map<string, Flat>();
  private near = new Map<string, number>();
  constructor(scene: THREE.Scene, private wx: (x: number) => number, private wz: (y: number) => number) {
    scene.add(this.group);
  }
  /** One flat thing, made once; `a`: how strong it is now. It comes and goes softly. */
  private flat(key: string, geo: () => THREE.BufferGeometry, color: THREE.Color, a: number, dt: number): Flat {
    let m = this.made.get(key);
    if (!m) {
      // (Drawn in the rules' feet and laid down: x across, y down the floor.)
      const g = geo().rotateX(Math.PI / 2);
      m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.renderOrder = 2;
      this.made.set(key, m);
      this.group.add(m);
    }
    const was = this.near.get(key) ?? 0, now = was + (a - was) * Math.min(1, dt * 7);
    this.near.set(key, now);
    this.seen.add(key);
    m.material.color.copy(color);
    m.material.opacity = now;
    m.visible = now > 0.004;
    return m;
  }
  private seen = new Set<string>();
  /** Light from above on one man. (Made and faded like the flat things, only that it stands.) */
  private light(key: string, x: number, y: number, color: THREE.Color, a: number, dt: number) {
    let m = this.made.get(key);
    if (!m) {
      m = new THREE.Mesh(beam(), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexColors: true }));
      m.renderOrder = 3;
      this.made.set(key, m);
      this.group.add(m);
    }
    const was = this.near.get(key) ?? 0, now = was + (a - was) * Math.min(1, dt * 7);
    this.near.set(key, now);
    this.seen.add(key);
    m.material.color.copy(color);
    m.material.opacity = now;
    m.visible = now > 0.004;
    m.position.set(x, 0, y);
  }
  /** Every picture. `color`: his takeover's own. */
  show(list: readonly Sight[], color: THREE.Color, men: readonly { x: number; y: number }[], clock: number, dt: number) {
    this.seen.clear();
    this.group.position.set(this.wx(0), UP, this.wz(0));
    this.group.scale.set(this.wx(1) - this.wx(0), 1, this.wz(1) - this.wz(0));
    const beat = 0.5 + 0.5 * Math.sin(clock * 3.2);
    const run = list.find((s) => s.k === "trail" && s.of === "feet"), him = run?.k === "trail" ? (men[run.e] ?? null) : null;
    if (him && !this.stripe) this.group.add((this.stripe = new Stripe()).mesh);
    this.stripe?.step(him, color, dt);
    // (Somebody it is about: the floor around goes a little darker, and there is light on him.)
    if (list.some((s) => s.k === "man")) this.flat("dim", () => new THREE.PlaneGeometry(CT.w, CT.half + 6).translate(CT.w / 2, CT.half / 2, 0), DARK, 0.34, dt).position.y = -0.006;
    list.forEach((s, i) => {
      if (s.k === "zone") {
        const on = s.at > 0;
        this.flat(`zone${s.r}`, () => stretch(s.r, CT.half), color, on ? 0.3 + beat * 0.07 : 0.13, dt);
        this.flat(`zoneIn${s.r}`, () => arc(s.r, 0.34), color, on ? 0.95 : 0.5, dt).position.y = 0.004;
        this.flat("zoneOut", () => new THREE.PlaneGeometry(CT.w, 0.34).translate(CT.w / 2, CT.half - 0.17, 0), color, on ? 0.95 : 0.5, dt).position.y = 0.004;
      } else if (s.k === "line") {
        this.flat(`line${s.r.toFixed(1)}`, () => arc(s.r, 0.5), color, 0.45 + 0.5 * s.at, dt);
      } else if (s.k === "spot") {
        this.flat(`spot${i}`, () => new THREE.CircleGeometry(1, 36), color, 0.24 + beat * 0.08, dt).position.set(s.x, 0, s.y);
        this.flat(`spotEdge${i}`, () => new THREE.RingGeometry(0.9, 1, 40), color, 0.95, dt).position.set(s.x, 0.004, s.y);
        for (const k of [`spot${i}`, `spotEdge${i}`]) this.made.get(k)!.scale.set(s.r, 1, s.r);
      } else if (s.k === "ring") {
        const c = s.sure ? GOLD : GRAY;
        const [a, b] = [this.flat(`ring${i}`, () => new THREE.RingGeometry(0.72, 1, 44), c, s.sure ? 0.95 : 0.6, dt), this.flat(`close${i}`, () => new THREE.RingGeometry(0.93, 1, 44), c, s.sure ? 0.95 : 0.4, dt)];
        a.position.set(s.x, 0, s.y);
        b.position.set(s.x, 0.004, s.y);
        a.scale.set(s.r, 1, s.r);
        b.scale.set(s.r * (2.1 - 1.1 * s.at), 1, s.r * (2.1 - 1.1 * s.at));
      } else if (s.k === "man") {
        const p = men[s.e];
        if (!p) return;
        const m = this.flat(`man${s.e}`, () => new THREE.RingGeometry(1.35, 2, 40), color, s.how === "glow" ? 0.75 + beat * 0.25 : 0.6, dt);
        m.position.set(p.x, 0.004, p.y);
        m.scale.setScalar(1 + beat * 0.08);
        this.light(`light${s.e}`, p.x, p.y, color, s.how === "glow" ? 0.85 + beat * 0.15 : 0.75, dt);
      }
    });
    // (What isn't there any more goes the way it came.)
    for (const [k, m] of this.made) if (!this.seen.has(k)) {
      const now = (this.near.get(k) ?? 0) * Math.max(0, 1 - dt * 5);
      this.near.set(k, now);
      m.material.opacity = now;
      m.visible = now > 0.004;
    }
  }
  /** Nothing left to show or to fade. */
  get still(): boolean {
    return !this.stripe?.mesh.visible && ![...this.made.values()].some((m) => m.visible);
  }
  dispose() {
    this.group.removeFromParent();
    for (const m of this.made.values()) (m.geometry.dispose(), m.material.dispose());
    this.made.clear();
    if (this.stripe) (this.stripe.mesh.geometry.dispose(), this.stripe.mesh.material.dispose());
  }
}
