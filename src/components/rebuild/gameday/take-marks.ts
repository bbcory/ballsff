/**
 * Takeovers of the runner and the defense, each with one picture that fills its moment for about half a second and that somebody knows without reading the name (a ring at his feet is gone on a phone):
 * the wings he opens over a man, the dirt that flies as he drags one along, the wave that goes through the crowd he broke, the two of him that a second juke leaves behind, the light that falls where the
 * passer is about to throw. Drawn over
 * everybody, never over the whole field, and only while it happens. Picture only: nothing here is asked by the rules.
 */
import * as THREE from "three";
import type { PlaySim } from "@/lib/rebuild/play/sim";

/** Seconds each of them stays. */
export const LASTS = { wings: 0.85, wave: 0.5, twin: 0.75, furrow: 0.9, shove: 0.6 } as const;
/** How big the wings are: seen from the game's own height, on a phone. */
const WIDE = 1.5;
const CLODS = 110;
/** How much of a mark is left, `t` of its seconds in: all of it at first, then it goes. */
export const left = (t: number, lasts: number, hold = 0.45): number => (t >= lasts ? 0 : t <= lasts * hold ? 1 : 1 - (t - lasts * hold) / (lasts * (1 - hold)));

type Spot = { x: number; y: number; z: number };
const glow = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

export class TakeMarks {
  readonly group = new THREE.Group();
  /** Where he was, newest last (scene). */
  private was: (Spot & { t: number; face: number })[] = [];
  private clock = 0;
  private wings: { mesh: THREE.Group; t: number; mats: THREE.MeshBasicMaterial[] } | null = null;
  private waves: { mesh: THREE.Group; t: number; mats: THREE.MeshBasicMaterial[] }[] = [];
  private beam: { mesh: THREE.Group; mats: THREE.MeshBasicMaterial[]; a: number } | null = null;
  private shoves: { mesh: THREE.Group; t: number; mats: THREE.MeshBasicMaterial[]; kind: "fan" | "arrow"; far: number }[] = [];
  private twins: { mesh: THREE.Group; t: number; mat: THREE.MeshBasicMaterial }[] = [];
  private clods: THREE.InstancedMesh;
  private bits = Array.from({ length: CLODS }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 0, r: 0, life: 0 }));
  private next = 0;
  private furrow: { from: Spot; to: Spot; t: number; on: boolean; mesh: THREE.Mesh } | null = null;
  private tmp = new THREE.Object3D();
  private seed = 7;

  constructor(private readonly half: number, private readonly twin: () => { mesh: THREE.Group; mat: THREE.MeshBasicMaterial }) {
    this.clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.27, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2a1c0c, depthTest: false }), CLODS);
    // (Light, and over everybody: dark ones drown in a crowd.)
    this.clods.renderOrder = 7;
    const dirt = [0xb98247, 0x8f5f2e, 0xc79a62, 0x6fae45, 0xa8713a].map((c) => new THREE.Color(c));
    for (let i = 0; i < CLODS; i++) this.clods.setColorAt(i, dirt[i % dirt.length]!);
    this.clods.frustumCulled = false;
    this.clods.visible = false;
    this.group.add(this.clods);
    this.group.renderOrder = 7;
  }
  /** (Its own numbers: the same down looks the same twice.) */
  private rnd() {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  said(sim: PlaySim, ev: string, at?: (id: string) => Spot | undefined) {
    const what = sim.o.take?.what, now = this.was[this.was.length - 1];
    if (!what || !now) return;
    if (what === "reel" && ev === "hurdle" && sim.carrier()?.id === sim.o.take!.by) this.fly();
    if (what === "wreck" && ev.startsWith("pile:")) this.wave(now);
    if (what === "frenzy" && ev === "frenzy") this.leave(now);
    if (what === "freight" && ev.startsWith("drag:")) this.plough(now);
    if ((what === "bully" || what === "reroute") && ev.startsWith("shove:")) {
      const man = at?.(ev.split(":")[2] ?? "");
      if (man) this.shove(now, man, what === "bully" ? "fan" : "arrow");
    }
  }

  /** Up he goes: two wings open on his back, where the camera looks. Three rows of feathers each, the outer ones the longest. */
  private fly() {
    this.end("wings");
    const mesh = new THREE.Group(), mats = [glow(0xff9d00, 0.9), glow(0xffd21f, 0.95), glow(0xfff6c9, 0.95)];
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      mats.forEach((mat, row) => {
        const n = 6 - row, long = [3.1, 2.3, 1.5][row]!;
        for (let i = 0; i < n; i++) {
          // (A feather: slim, round at its end, turned from nearly straight up to nearly straight down.)
          const k = i / (n - 1), l = long * (1 - k * 0.5), shape = new THREE.Shape();
          shape.moveTo(0, -0.12);
          shape.quadraticCurveTo(l * 0.7, -0.36, l, 0);
          shape.quadraticCurveTo(l * 0.7, 0.3, 0, 0.12);
          const f = new THREE.Mesh(new THREE.ShapeGeometry(shape, 5), mat);
          f.rotation.z = 0.95 - k * 1.35;
          f.position.set(0.1 + k * 0.05, 0.15 - k * 0.45, row * 0.02);
          f.renderOrder = 7 + row;
          f.frustumCulled = false;
          wing.add(f);
        }
      });
      wing.scale.x = side;
      mesh.add(wing);
    }
    this.group.add(mesh);
    this.wings = { mesh, t: 0, mats };
  }
  /** Through the crowd: a thick ring on the ground and one standing up, both running outward from him. */
  private wave(at: Spot) {
    const mesh = new THREE.Group(), mats = [glow(0xff8a1f, 0.95), glow(0xfff0c8, 0.95), glow(0xffb347, 0.8)];
    const flat = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 48), mats[0]), thin = new THREE.Mesh(new THREE.RingGeometry(0.9, 0.97, 48), mats[1]), up = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40, 1, 0, Math.PI), mats[2]);
    for (const m of [flat, thin]) (m.rotation.x = -Math.PI / 2), (m.position.y = 0.12), (m.renderOrder = 7);
    up.renderOrder = 7;
    mesh.add(flat, thin, up);
    mesh.position.set(at.x, 0, at.z);
    this.group.add(mesh);
    this.waves.push({ mesh, t: 0, mats });
  }
  /** Two of him, left standing where his jukes went: one on each side of the way he came. */
  private leave(now: Spot) {
    const back = (secs: number) => [...this.was].reverse().find((p) => this.clock - p.t >= secs) ?? this.was[0]!;
    [back(0.16), back(0.34)].forEach((p, i) => {
      const { mesh, mat } = this.twin(), side = (i ? -1 : 1) * 1.15;
      mat.color.setHex(i ? 0xff4fd8 : 0x35e0ff, THREE.SRGBColorSpace);
      mesh.position.set(p.x + side, 0, p.z + 0.25 * i);
      mesh.rotation.y = Math.atan2(now.x - p.x, now.z - p.z) + (i ? 0.5 : -0.5);
      mesh.visible = true;
      this.group.add(mesh);
      this.twins.push({ mesh, mat, t: 0 });
    });
  }
  /** Bully: three red waves out of his hands, against the man and past him. Reroute: a thick violet arrow from the middle of the field that ends at the man and sends him aside. */
  private shove(from: Spot, man: Spot, kind: "fan" | "arrow") {
    const mesh = new THREE.Group(), mats: THREE.MeshBasicMaterial[] = [], [dx, dz] = [man.x - from.x, man.z - from.z], m = Math.hypot(dx, dz) || 1;
    if (kind === "fan") {
      for (let i = 0; i < 3; i++) {
        const mat = glow([0xff3b2f, 0xff9a5c, 0xffffff][i]!, 0.95), w = new THREE.Mesh(new THREE.RingGeometry(0.76 + i * 0.04, 1, 28, 1, -0.95, 1.9), mat);
        w.renderOrder = 7;
        mats.push(mat);
        mesh.add(w);
      }
      mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-dz, dx));
      mesh.position.set(from.x, 1, from.z);
    } else {
      const side = Math.sign(dx) || 1, a = new THREE.Shape();
      for (const [i, p] of ([[0, -0.55], [3, -0.55], [3, -1.4], [5.2, 0], [3, 1.4], [3, 0.55], [0, 0.55]] as const).entries()) i ? a.lineTo(p[0], p[1]) : a.moveTo(p[0], p[1]);
      for (const [col, k] of [[0xffffff, 1.14], [0x9b4dff, 1]] as const) {
        const mat = glow(col, 0.95), w = new THREE.Mesh(new THREE.ShapeGeometry(a), mat);
        w.scale.setScalar(k);
        w.position.x = (1 - k) * 2.6;
        w.renderOrder = col === 0xffffff ? 7 : 8;
        mats.push(mat);
        mesh.add(w);
      }
      mesh.rotation.set(-Math.PI / 2, 0, side > 0 ? 0 : Math.PI);
      mesh.position.set(man.x - side * 5.6, 0.15, man.z);
    }
    this.group.add(mesh);
    this.shoves.push({ mesh, t: 0, mats, kind, far: m });
  }
  /** Sees Everything: light falls from above on the place, before the ball is even on its way. */
  private light(at: Spot | null, dt: number) {
    if (!at && !this.beam) return;
    const b = (this.beam ??= (() => {
      const mesh = new THREE.Group(), mats = [glow(0xffd21f, 0), glow(0xffffff, 0), glow(0xffd21f, 0)];
      const wide = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.05, 9, 20, 1, true), mats[0]), core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.35, 9, 12, 1, true), mats[1]), disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 28), mats[2]);
      wide.position.y = core.position.y = 4.5;
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.1;
      for (const m of [wide, core, disc]) m.renderOrder = 6;
      mesh.add(wide, core, disc);
      this.group.add(mesh);
      return { mesh, mats, a: 0 };
    })());
    b.a = Math.max(0, Math.min(1, b.a + (at ? dt * 7 : -dt * 5)));
    if (at) {
      // (It glides there: the passer looks around.)
      const k = b.a < 0.2 ? 1 : 1 - Math.exp(-dt * 9);
      b.mesh.position.x += (at.x - b.mesh.position.x) * k;
      b.mesh.position.z += (at.z - b.mesh.position.z) * k;
    }
    b.mats.forEach((m, i) => (m.opacity = [0.24, 0.3, 0.5][i]! * b.a));
    b.mesh.visible = b.a > 0.01;
  }
  private plough(at: Spot) {
    this.end("furrow");
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x3b2612, transparent: true, opacity: 0.9, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.06;
    mesh.renderOrder = 4;
    this.group.add(mesh);
    this.furrow = { from: { ...at }, to: { ...at }, t: 0, on: true, mesh };
  }
  private clod(at: Spot, ux: number, uz: number) {
    const b = this.bits[(this.next = (this.next + 1) % CLODS)]!, a = (this.rnd() - 0.5) * 2.2, v = 2.5 + this.rnd() * 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // (Behind them and to both sides, and high: over the heads it can be seen.)
    Object.assign(b, { x: at.x, y: 0.2, z: at.z, vx: (-ux * c + uz * s) * v, vz: (-uz * c - ux * s) * v, vy: 7.5 + this.rnd() * 6, s: 0.55 + this.rnd() * 1, r: this.rnd() * 6, life: 1 });
    this.clods.visible = true;
  }

  /** `him` = his hips as he is drawn (scene), and the way he faces. `toLens` turns what stands up toward the camera. */
  tick(sim: PlaySim, him: (Spot & { face: number }) | null, camera: THREE.Camera, dt: number) {
    this.clock += dt;
    if (him && sim.o.take) {
      this.was.push({ ...him, t: this.clock });
      while (this.was.length > 60) this.was.shift();
    } else this.was = [];
    const a = this.wings;
    if (a) {
      a.t += dt;
      const k = left(a.t, LASTS.wings, 0.6), open = Math.min(1, a.t / 0.14), beat = Math.sin(Math.min(1, a.t / 0.5) * Math.PI * 2) * 0.22;
      if (him) a.mesh.position.set(him.x, him.y + 0.75, him.z);
      a.mesh.rotation.y = Math.atan2(camera.position.x - a.mesh.position.x, camera.position.z - a.mesh.position.z);
      a.mesh.children.forEach((w, i) => {
        const side = i ? 1 : -1;
        w.scale.set(side * WIDE * (0.25 + 0.75 * open), WIDE * (0.4 + 0.6 * open), 1);
        w.rotation.z = side * beat;
      });
      a.mats.forEach((m, i) => (m.opacity = [0.85, 0.92, 0.95][i]! * k));
      if (k <= 0) this.end("wings");
    }
    this.waves = this.waves.filter((w) => {
      w.t += dt;
      const k = left(w.t, LASTS.wave, 0.25), r = 0.8 + 6.2 * (1 - (1 - Math.min(1, w.t / LASTS.wave)) ** 2.2);
      w.mesh.scale.setScalar(r);
      (w.mesh.children[2] as THREE.Mesh).rotation.y = Math.atan2(camera.position.x - w.mesh.position.x, camera.position.z - w.mesh.position.z);
      w.mats.forEach((m, i) => (m.opacity = [0.95, 0.95, 0.7][i]! * k));
      if (k <= 0) this.drop(w.mesh);
      return k > 0;
    });
    this.twins = this.twins.filter((w) => {
      w.t += dt;
      const k = left(w.t, LASTS.twin, 0.4);
      w.mat.opacity = 0.88 * k;
      if (k <= 0) this.group.remove(w.mesh), (w.mesh.visible = false);
      return k > 0;
    });
    this.shoves = this.shoves.filter((w) => {
      w.t += dt;
      const u = Math.min(1, w.t / LASTS.shove), k = left(w.t, LASTS.shove, 0.45);
      if (w.kind === "fan") w.mesh.children.forEach((c, i) => c.scale.setScalar(Math.max(0.3, (w.far + 5.5) * (1 - (1 - u) ** 2) - i * 1.5)));
      else w.mesh.scale.setScalar(0.35 + 0.65 * Math.min(1, w.t / 0.16));
      w.mats.forEach((m) => (m.opacity = 0.95 * k));
      if (k <= 0) this.drop(w.mesh);
      return k > 0;
    });
    const sees = sim.o.take?.what === "sees" && !sim.result ? (sim.ball.air ? ([sim.ball.air.x1, sim.ball.air.y1] as const) : sim.mightLand()) : null;
    this.light(sees ? { x: sees[0] - this.half, y: 0, z: -sees[1] } : null, dt);
    // (An edge rusher's Freight Train: the same earth, out from under the man he drives back.)
    const pulls = sim as unknown as { drag: unknown; drive: { until: number } }, bull = sim.o.take?.what === "bull" && sim.phase === "live" && !!pulls.drive && sim.t < pulls.drive.until;
    if (bull && him && !this.furrow?.on) this.plough(him);
    const f = this.furrow;
    if (f) {
      const on = f.on && !!him && !sim.result && (!!pulls.drag || bull);
      if (f.on && him) f.to = { ...him };
      const [dx, dz] = [f.to.x - f.from.x, f.to.z - f.from.z], m = Math.hypot(dx, dz), face = him?.face ?? 0, [ux, uz] = m > 0.15 ? [dx / m, dz / m] : [Math.sin(face), -Math.cos(face)];
      if (on) for (let i = 0; i < 3; i++) this.clod(f.to, ux, uz);
      else (f.on = false), (f.t += dt);
      f.mesh.position.set((f.from.x + f.to.x) / 2 - ux * 0.5, 0.06, (f.from.z + f.to.z) / 2 - uz * 0.5);
      f.mesh.rotation.z = Math.atan2(-ux, -uz);
      f.mesh.scale.set(0.95, m + 1, 1);
      const k = left(f.t, LASTS.furrow, 0.5);
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * k;
      if (k <= 0) this.end("furrow");
    }
    if (this.clods.visible) {
      let some = false;
      this.bits.forEach((b, i) => {
        if (b.life > 0) {
          b.vy -= 15 * dt;
          (b.x += b.vx * dt), (b.y += b.vy * dt), (b.z += b.vz * dt), (b.r += dt * 9);
          if (b.y < 0.06 && b.vy < 0) (b.y = 0.06), (b.vx *= 0.8), (b.vz *= 0.8), (b.vy = 0), (b.life -= dt * 2.5);
          some = true;
        }
        this.tmp.position.set(b.x, b.life > 0 ? b.y : -9, b.z);
        this.tmp.rotation.set(b.r, b.r * 0.7, 0);
        this.tmp.scale.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 1.6) : 0.001);
        this.tmp.updateMatrix();
        this.clods.setMatrixAt(i, this.tmp.matrix);
      });
      this.clods.instanceMatrix.needsUpdate = true;
      this.clods.visible = some;
    }
  }
  private drop(o: THREE.Object3D) {
    this.group.remove(o);
    o.traverse((x) => {
      const m = x as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose(), (m.material as THREE.Material).dispose();
    });
  }
  private end(what: "wings" | "furrow") {
    if (what === "wings" && this.wings) this.drop(this.wings.mesh), (this.wings = null);
    else if (what === "furrow" && this.furrow) this.drop(this.furrow.mesh), (this.furrow = null);
  }
  /** Another down: nothing of the last one is left. */
  clear() {
    this.end("wings");
    this.end("furrow");
    for (const w of [...this.waves, ...this.shoves]) this.drop(w.mesh);
    if (this.beam) this.drop(this.beam.mesh);
    this.beam = null;
    this.shoves = [];
    for (const w of this.twins) this.group.remove(w.mesh);
    [this.waves, this.twins, this.was] = [[], [], []];
    for (const b of this.bits) b.life = 0;
    this.clods.visible = false;
  }
  dispose() {
    this.clear();
    this.clods.geometry.dispose();
    (this.clods.material as THREE.Material).dispose();
    this.clods.dispose();
  }
}
