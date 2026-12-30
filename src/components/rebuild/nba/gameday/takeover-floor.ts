/**
 * Rebuild NBA · Gameday — what a takeover with its own thing shows on the floor (play/takeovers `sights`): a lit stretch, a line, lit places, rings, the man to
 * throw it to. Only the picture. Made the first time there is something to show; a game without one never makes it. Feet, as the rules have them.
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Sight } from "@/lib/rebuild/nba/play/takeovers/base";

const UPWARD = new THREE.Vector3(0, 1, 0), CHEST = 4.3;
const GRAY = new THREE.Color(0xcfd6dd), GOLD = new THREE.Color(0xffc83a), DARK = new THREE.Color(0x05070d), WHITE = new THREE.Color(0xffffff), GLASS = new THREE.Color(0xff7a1a);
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

/**
 * Where something has been: a stripe of light behind it, widest at its head and gone at its end. On the floor, or (`up`) standing on edge as well, so that it is
 * seen from every side: behind a ball in the air.
 */
class Stripe {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private at: [number, number, number][] = [];
  private since = 0;
  constructor(private long: number, private every: number, private wide: number, private up = false) {
    const g = new THREE.BufferGeometry(), idx: number[] = [], sides = up ? 2 : 1, c = new Float32Array(long * 8 * sides).fill(1);
    for (let q = 0; q < sides; q++)
      for (let i = 0; i < long; i++) {
        const v = (q * long + i) * 2;
        // (How much of it is there, not how bright: added light of a cold color turns pink on the wood.)
        c[v * 4 + 3] = c[v * 4 + 7] = 0.92 * (1 - i / (long - 1)) ** 1.1;
        if (i) idx.push(v - 2, v - 1, v, v, v - 1, v + 1);
      }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(long * 6 * sides), 3));
    g.setAttribute("color", new THREE.BufferAttribute(c, 4));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, toneMapped: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  /** `on`: it leaves one just now; else what there is runs out behind it. */
  step(on: readonly [number, number, number] | null, color: THREE.Color, dt: number) {
    this.since += dt;
    if (on && !this.at.length) this.at.push([...on]);
    if (this.since >= this.every) {
      this.since = 0;
      if (on) this.at.unshift([...on]);
      if (!on || this.at.length > this.long) this.at.pop();
      if (!on) this.at.pop();
    } else if (on) this.at[0] = [...on];
    this.mesh.visible = this.at.length > 1;
    if (!this.mesh.visible) return;
    const p = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, n = this.at.length;
    let [ax, az] = [1, 0];
    for (let i = 0; i < this.long; i++) {
      const [x, y, z] = this.at[Math.min(i, n - 1)]!, [u, , w] = this.at[Math.min(i + 1, n - 1)]!, d = Math.hypot(x - u, z - w), r = this.wide * (1 - (i / this.long) * (this.up ? 0.9 : 0.35));
      if (d > 0.02) [ax, az] = [(z - w) / d, (u - x) / d];
      p.setXYZ(i * 2, x + ax * r, y, z + az * r);
      p.setXYZ(i * 2 + 1, x - ax * r, y, z - az * r);
      if (this.up) (p.setXYZ((this.long + i) * 2, x, y + r, z), p.setXYZ((this.long + i) * 2 + 1, x, y - r, z));
    }
    p.needsUpdate = true;
    this.mesh.material.color.copy(color);
  }
  clear() {
    this.at.length = 0;
    this.since = 0;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
/** A floor that has given way: jagged lines out from the middle, thinner as they go. The same one every time. */
function crack(): THREE.BufferGeometry {
  const p: number[] = [], bit = (x: number, y: number, u: number, v: number, a: number, b: number) => {
    const d = Math.hypot(u - x, v - y) || 1, [ax, ay] = [(v - y) / d, (x - u) / d];
    p.push(x + ax * a, y + ay * a, 0, x - ax * a, y - ay * a, 0, u + ax * b, v + ay * b, 0, u + ax * b, v + ay * b, 0, x - ax * a, y - ay * a, 0, u - ax * b, v - ay * b, 0);
  };
  const w = (k: number) => { const n = Math.sin(k * 127.1) * 43758.5453; return n - Math.floor(n); };
  for (let i = 0; i < 9; i++) {
    let [x, y, a] = [0, 0, (i / 9) * Math.PI * 2 + w(i) * 0.4];
    const parts = 4, len = 0.75 + w(i + 20) * 0.6;
    for (let j = 0; j < parts; j++) {
      a += (w(i * 7 + j) - 0.5) * 1.1;
      const [u, v] = [x + Math.cos(a) * len, y + Math.sin(a) * len], k = 0.13 * (1 - j / parts);
      bit(x, y, u, v, k, k * 0.6);
      if (j === 1) bit(u, v, u + Math.cos(a + 0.9) * len, v + Math.sin(a + 0.9) * len, k * 0.6, 0.01);
      [x, y] = [u, v];
    }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
}

export class TakeoverFloor {
  private stripe: Stripe | null = null;
  private comet: Stripe | null = null;
  private shade: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private shaded = 0;
  private hot = new THREE.Color();
  private see = new THREE.Vector3();
  private group = new THREE.Group();
  private made = new Map<string, Flat>();
  /** Their shapes: one for all the men, places and rings that look alike. */
  private shapes = new Map<string, THREE.BufferGeometry>();
  private shape(key: string, geo: () => THREE.BufferGeometry): THREE.BufferGeometry {
    // (How far out a line or a lit stretch lies is in its name.)
    const name = /^(zone|line)/.test(key) ? key : key.replace(/\d+$/, "");
    let g = this.shapes.get(name);
    if (!g) this.shapes.set(name, (g = geo()));
    return g;
  }
  private near = new Map<string, number>();
  constructor(scene: THREE.Scene, private wx: (x: number) => number, private wz: (y: number) => number) {
    scene.add(this.group);
  }
  /** One flat thing, made once; `a`: how strong it is now. It comes and goes softly. */
  private flat(key: string, geo: () => THREE.BufferGeometry, color: THREE.Color, a: number, dt: number): Flat {
    let m = this.made.get(key);
    if (!m) {
      // (Drawn in the rules' feet and laid down: x across, y down the floor.)
      const g = this.shape(key, () => geo().rotateX(Math.PI / 2));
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
  /** Everything a touch darker, but what is lit after it (the beams, the lines, the rings). */
  private dim(a: number, cam: THREE.Camera, dt: number) {
    this.shaded += (a - this.shaded) * Math.min(1, dt * 8);
    if (this.shaded < 0.004 && !this.shade) return;
    const shade = this.shader();
    shade.visible = this.shaded > 0.004;
    shade.material.opacity = this.shaded;
    shade.quaternion.copy(cam.quaternion);
    shade.position.set(0, 0, -2.5).applyQuaternion(cam.quaternion).add(cam.position);
  }
  private shader() {
    if (!this.shade) {
      this.shade = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), new THREE.MeshBasicMaterial({ color: 0x03050b, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
      this.shade.renderOrder = 1;
      this.shade.frustumCulled = false;
      this.group.parent?.add(this.shade);
    }
    return this.shade;
  }
  /** Made ahead, and not seen yet (takeover-ready.ts): all that these will ever show. Gives back what is new. */
  prepare(list: readonly Sight[], cam: THREE.Camera): THREE.Object3D[] {
    const had = new Set<THREE.Object3D>(this.all());
    const men = Array.from({ length: 10 }, (_, i) => ({ x: 25, y: 20 + i * 5 }));
    for (const s of list) this.show([s], WHITE, men, 0, 0, cam, new THREE.Vector3(0, 5, 0));
    if (list.some((s) => (s.k === "man" && s.how === "glow") || s.k === "fall" || s.k === "pic" || s.k === "comet")) this.shader();
    for (const t of [this.stripe, this.comet]) t?.clear();
    for (const k of this.made.keys()) this.near.set(k, 0);
    const all = this.all();
    for (const m of all) m.visible = false;
    return all.filter((m) => !had.has(m));
  }
  private all(): THREE.Object3D[] {
    return [...this.made.values(), ...[this.stripe?.mesh, this.comet?.mesh, this.shade].filter((m) => !!m)];
  }
  /** Light from above on one man. (Made and faded like the flat things, only that it stands.) */
  private light(key: string, x: number, y: number, color: THREE.Color, a: number, dt: number) {
    let m = this.made.get(key);
    if (!m) {
      m = new THREE.Mesh(this.shape(key, beam), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexColors: true }));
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
  show(list: readonly Sight[], color: THREE.Color, men: readonly { x: number; y: number }[], clock: number, dt: number, cam: THREE.Camera, ball: THREE.Vector3) {
    this.seen.clear();
    this.group.position.set(this.wx(0), UP, this.wz(0));
    this.group.scale.set(this.wx(1) - this.wx(0), 1, this.wz(1) - this.wz(0));
    const beat = 0.5 + 0.5 * Math.sin(clock * 3.2);
    const run = list.find((s) => s.k === "trail" && s.of === "feet"), him = run?.k === "trail" ? men[run.e] : undefined;
    // (As wide as he is, and long enough to reach back to where the drive began.)
    if (him && !this.stripe) this.group.parent?.add((this.stripe = new Stripe(64, 0.035, 1.7)).mesh);
    this.stripe?.step(him ? [this.wx(him.x), UP + 0.012, this.wz(him.y)] : null, color, dt);
    const fly = list.some((s) => s.k === "comet");
    if (fly && !this.comet) this.group.parent?.add((this.comet = new Stripe(26, 0.018, 0.62, true)).mesh);
    this.comet?.step(fly ? [ball.x, ball.y, ball.z] : null, GOLD, dt);
    this.dim(list.some((s) => (s.k === "man" && s.how === "glow") || s.k === "fall" || (s.k === "pic" && s.at < 1)) ? 0.34 : fly ? 0.2 : 0, cam, dt);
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
      } else if (s.k === "ring" && s.glass) {
        // (Glass Cleaner: the place lit as a diamond, early. No other takeover lights that shape.)
        const c = GLASS;
        // (And a shaft of light over it, so it is found from the other end of the floor.)
        this.flat(`shaft${i}`, () => new THREE.PlaneGeometry(0.8, 11).translate(0, 5.5, 0).rotateX(-Math.PI / 2), c, s.sure ? 0.85 : 0.6, dt).position.set(s.x, 0, s.y);
        const [fill, edge, close] = [
          this.flat(`pane${i}`, () => new THREE.CircleGeometry(1, 4), c, s.sure ? 0.85 : 0.65, dt),
          this.flat(`paneEdge${i}`, () => new THREE.RingGeometry(0.8, 1, 4), WHITE, 0.95, dt),
          this.flat(`paneIn${i}`, () => new THREE.RingGeometry(0.9, 1, 4), c, 0.85, dt),
        ];
        const wide = s.r * 1.6;
        for (const [m, k, up] of [[fill, wide, 0], [edge, wide, 0.004], [close, wide * (2.1 - 1.1 * s.at), 0.006]] as const) (m.position.set(s.x, up, s.y), m.scale.set(k, 1, k));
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
        if (s.how !== "glow") return;
        this.light(`light${s.e}`, p.x, p.y, GOLD, 1, dt);
        const o = s.from === undefined ? undefined : men[s.from], far = o ? Math.hypot(p.x - o.x, p.y - o.y) : 0;
        if (!o || far < 4) return;
        const l = this.flat(`way${s.e}`, () => new THREE.PlaneGeometry(1, 0.3).translate(0.5, 0, 0), GOLD, 0.95, dt);
        l.position.set(o.x + ((p.x - o.x) * 1.8) / far, 0.008, o.y + ((p.y - o.y) * 1.8) / far);
        l.rotation.y = Math.atan2(-(p.y - o.y), p.x - o.x);
        l.scale.set(far - 3.8, 1, 1);
      } else if (s.k === "comet") {
        // (Level with the rim: it closes as the ball gets there.)
        const m = this.flat("catch", () => new THREE.RingGeometry(0.8, 1, 48), GOLD, 1, dt), k = 1.6 + 3 * (1 - s.at);
        m.position.set(s.x, CT.rimH + 0.5 - UP, s.y);
        m.scale.set(k, 1, k);
      } else if (s.k === "fall") {
        const p = men[s.e];
        if (!p) return;
        // (It lies where he sits. The ring of dust goes out once, the crack stays as long as he does.)
        const m = this.flat(`crack${s.e}`, crack, DARK, 0.9, dt), k = Math.min(1, 0.4 + s.at / 9), q = this.flat(`dust${s.e}`, () => new THREE.RingGeometry(0.8, 1, 44), GOLD, Math.max(0, 1 - s.at / 40), dt), w = 1.5 + 5.5 * (1 - (1 - Math.min(1, s.at / 34)) ** 2);
        m.position.set(p.x, 0.006, p.y);
        m.scale.set(k, 1, k);
        q.position.set(p.x, 0.01, p.y);
        q.scale.set(w, 1, w);
        this.light(`light${s.e}`, p.x, p.y, GOLD, 0.9, dt);
      } else if (s.k === "shock") {
        const out = 1 - (1 - s.at) ** 2.4;
        // (White-hot first, then his color; strong until it is nearly out.)
        this.hot.copy(color).lerp(WHITE, Math.max(0, 0.85 - s.at * 1.1));
        for (const [q, late, a] of [[0, 0, 1], [1, 0.16, 0.85]] as const) {
          const m = this.flat(`shock${q}`, () => new THREE.RingGeometry(0.82, 1, 48), this.hot, a * Math.min(1, (1 - s.at) * 2.2), Math.max(dt, 0.12)), w = 0.7 + 5.4 * Math.max(0, out - late);
          // (Standing in the air at their chests, square to whoever looks, and in front of everybody.)
          m.position.set(s.x, CHEST, s.y);
          this.see.copy(cam.position).sub(this.group.position).divide(this.group.scale).sub(m.position).normalize();
          m.quaternion.setFromUnitVectors(UPWARD, this.see);
          m.material.depthTest = false;
          m.renderOrder = 5;
          m.scale.set(w, 1, w);
        }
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
    return !this.stripe?.mesh.visible && !this.comet?.mesh.visible && !this.shade?.visible && ![...this.made.values()].some((m) => m.visible);
  }
  dispose() {
    this.group.removeFromParent();
    for (const m of this.made.values()) m.material.dispose();
    for (const g of this.shapes.values()) g.dispose();
    this.made.clear();
    this.shapes.clear();
    for (const t of [this.stripe, this.comet]) (t?.mesh.removeFromParent(), t?.dispose());
    if (this.shade) (this.shade.removeFromParent(), this.shade.geometry.dispose(), this.shade.material.dispose());
  }
}
