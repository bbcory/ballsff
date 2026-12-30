/**
 * Career, a receiver's takeovers (rebuild/play/takes/rec.ts): one picture each that says which of them it was without its name, for about half a second. A ring at his feet can't: on a phone it is a line.
 * Never two at once, never over the ball: they stand round him, over his helmet, at his feet or on the grass. Made when they are first needed, then only moved. Picture only: no rule asks anything here.
 */
import * as THREE from "three";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import { SHOWS } from "./draw";

/** 0 → 1 as it comes, 1 while it stands, → 0 as it goes. `age` = seconds since the moment. */
export const swell = (age: number, all: number = SHOWS): number => (age < 0 || age >= all ? 0 : Math.min(1, age / 0.09) * Math.min(1, (all - age) / 0.2));

const GOLD = 0xffc21f, WHITE = 0xf7fbff, BLUE = 0x59c2ff, ORANGE = 0xff8a1f, STEEL = 0xb9c4d2, RED = 0xe8323c;
type Mat = THREE.MeshBasicMaterial;
/** Flat colour, over the field and the men behind it. `deep` = behind whoever stands in front of it. */
const paint = (color: number, opacity = 1, deep = false): Mat => {
  const m = new THREE.MeshBasicMaterial({ transparent: true, opacity, depthTest: deep, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  m.color.setHex(color, THREE.SRGBColorSpace);
  m.userData["full"] = opacity;
  return m;
};
const put = (on: THREE.Object3D, g: THREE.BufferGeometry, m: Mat, x = 0, y = 0, z = 0): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.renderOrder = 8;
  o.frustumCulled = false;
  on.add(o);
  return o;
};
const flat = (pts: [number, number][], thick = 0.16): THREE.BufferGeometry => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);

/** Make Them Miss: a whirlwind. Three bands wound round him, narrow at his feet and wide over his head, open enough that he is seen in it. */
export function whirl(bands = 3, turns = 1.1, steps = 44): THREE.BufferGeometry {
  const at: number[] = [], col: number[] = [], idx: number[] = [];
  for (let b = 0; b < bands; b++) for (let i = 0; i <= steps; i++) {
    const k = i / steps, a = (b / bands + k * turns) * Math.PI * 2, r = 0.6 + 1.35 * k ** 1.3, y = 0.1 + 2.7 * k, wide = 0.26 + 0.34 * k, fade = Math.min(1, k / 0.1) * Math.min(1, (1 - k) / 0.22);
    for (const s of [-1, 1]) (at.push(Math.cos(a) * r, y + s * wide * 0.5, Math.sin(a) * r), col.push(1, 1, 1, fade));
    if (i < steps) {
      const n = (b * (steps + 1) + i) * 2;
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}
/** A curtain of chalk: solid at the grass, gone at its top. */
const curtain = (long: number, high: number): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(long, high, 1, 8).translate(0, high / 2, 0), at = g.getAttribute("position");
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [1, 1, 1, Math.min(1, (1 - at.getY(i) / high) * 1.5)]).flat(), 4));
  return g;
};

/** One step of a picture: where things are, `age` seconds in. */
type Step = (x: { age: number; on: number; me: Ent; him: Ent | undefined; sim: PlaySim }) => void;
interface Picture {
  root: THREE.Object3D;
  mats: Mat[];
  secs?: number;
  step: Step;
}
type Kind = "double" | "spin" | "go" | "sideline" | "backline" | "magnet" | "jump" | "above" | "gap" | "loose" | "chains" | "grip" | "vise" | "house" | "flat" | "haul";

/** What was said (takes/rec.ts) and the picture for it. */
export const pictureOf = (ev: string, what: string | undefined): { kind: Kind; him?: string } | null => {
  if (ev.startsWith("drag:")) return what === "haul" ? { kind: "haul", him: ev.split(":")[2] ?? "" } : null;
  if (!ev.startsWith("take:")) return null;
  const [, kind = "", x = ""] = ev.split(":");
  if (kind === "spin") return x === "won" ? { kind: "spin" } : null;
  return KINDS.has(kind) ? { kind: kind as Kind, ...(x ? { him: x } : {}) } : null;
};
const KINDS: ReadonlySet<string> = new Set<Kind>(["double", "go", "sideline", "backline", "magnet", "jump", "above", "gap", "loose", "chains", "grip", "vise", "house", "flat"]);

export class TakeShow {
  private made = new Map<Kind, Picture>();
  private now: { kind: Kind; at: number; sim: PlaySim; him: string | undefined } | null = null;
  constructor(
    private scene: THREE.Scene,
    /** Half the field: the drawing's middle. */
    private half: number,
    private wide: number,
    /** The see-through runner (stage3d.ts `ghost`), already in the scene. */
    private runner: () => THREE.Group,
  ) {}

  said(sim: PlaySim, ev: string) {
    const p = pictureOf(ev, sim.o.take?.what);
    if (!p || (this.now?.sim === sim && sim.t - this.now.at < SHOWS)) return;
    this.hide();
    this.now = { kind: p.kind, at: sim.t, sim, him: p.him };
  }
  private hide() {
    if (this.now) this.made.get(this.now.kind)!?.root && (this.made.get(this.now.kind)!.root.visible = false);
    this.now = null;
  }
  /** Every frame, after the men stand where they stand. */
  step(sim: PlaySim) {
    const n = this.now;
    if (!n) return;
    const me = sim.o.take && sim.byId.get(sim.o.take.by), age = sim.t - n.at, all = this.made.get(n.kind)?.secs ?? SHOWS;
    if (n.sim !== sim || !me || age >= all || age < 0) return this.hide();
    let p = this.made.get(n.kind);
    if (!p) this.made.set(n.kind, (p = this.make(n.kind)));
    const on = swell(age, p.secs);
    p.root.visible = true;
    for (const m of p.mats) m.opacity = (m.userData["full"] as number ?? 1) * on;
    p.step({ age, on, me, him: n.him ? sim.byId.get(n.him) : undefined, sim });
  }
  private at(o: THREE.Object3D, x: number, y: number, up = 0) {
    o.position.set(x - this.half, up, -y);
  }
  /** The see-through runner as `Picture`: running on the spot he is put. */
  private ghost(color: number, opacity: number): { g: THREE.Group; mat: Mat; run: (age: number) => void } {
    const g = this.runner(), { mat, legs, arms } = g.userData as { mat: Mat; legs: THREE.Object3D[]; arms: THREE.Object3D[] };
    mat.color.setHex(color, THREE.SRGBColorSpace);
    mat.userData["full"] = opacity;
    return { g, mat, run: (age) => {
      const swing = Math.sin(age * 17) * 0.9;
      legs.forEach((leg, i) => ((leg.rotation.x = i ? -swing : swing), (leg.children[1]!.rotation.x = 0.35 + Math.max(0, i ? -swing : swing) * 1.3)));
      arms.forEach((arm, i) => (arm.rotation.x = i ? swing : -swing));
    } };
  }

  private make(kind: Kind): Picture {
    const root = new THREE.Group(), stand = (mats: Mat[], step: Step, secs?: number): Picture => (this.scene.add(root), { root, mats, step, ...(secs ? { secs } : {}) });
    switch (kind) {
      // Double Move: there are two of him. The other one runs on where the fake was going, beside the man who bit.
      case "double": {
        const { g, mat, run } = this.ghost(BLUE, 0.75);
        return { root: g, mats: [mat], secs: 0.8, step: ({ age, sim }) => {
          const [x, y, dx, dy, s] = ["twinX", "twinY", "twinDx", "twinDy", "twinSide"].map((n) => sim.takeMemo[n] ?? 0) as [number, number, number, number, number], side = s * 2 * Math.min(1, 0.35 + age * 5), far = 0.8 + age * 10;
          this.at(g, x + dx * far + dy * side, y + dy * far - dx * side);
          g.rotation.y = Math.atan2(dx, -dy);
          g.scale.setScalar(2.2);
          run(age);
        } };
      }
      case "spin": {
        const m = paint(WHITE, 1, true);
        m.vertexColors = true;
        const wind = put(root, whirl(), m);
        return stand([m], ({ age, on, me }) => {
          this.at(root, me.x, me.y);
          wind.rotation.y = -age * 17;
          wind.scale.set(0.75 + 0.35 * on, 0.6 + 0.4 * on, 0.75 + 0.35 * on);
        });
      }
      // Catch and Go: arrows on the grass ahead of him, lit one after the other, the way he goes.
      case "go": {
        const v = flat([[-1.5, -0.7], [0, 0.6], [1.5, -0.7], [1.5, 0.15], [0, 1.45], [-1.5, 0.15]], 0.02), mats = Array.from({ length: 4 }, () => paint(ORANGE));
        mats.forEach((m, i) => (put(root, v, m, 0, 0.09, -(2.2 + i * 2)).rotation.x = -Math.PI / 2));
        return stand(mats, ({ age, on, me }) => {
          this.at(root, me.x, me.y);
          root.rotation.y = -Math.atan2(me.vx, Math.max(0.5, me.vy));
          mats.forEach((m, i) => (m.opacity = on * (0.3 + 0.7 * Math.max(0, 1 - Math.abs(((age * 9) % 4) - i)))));
        }, 0.8);
      }
      // Sideline King: chalk flies up all along the line where he keeps his feet in.
      case "sideline": {
        const m = paint(WHITE, 0.95);
        m.vertexColors = true;
        const w = put(root, curtain(9, 2), m);
        w.rotation.y = Math.PI / 2;
        return stand([m], ({ age, me }) => {
          this.at(root, me.x < this.wide / 2 ? -0.35 : this.wide + 0.35, me.y);
          w.scale.set(0.5 + Math.min(0.5, age * 3), Math.min(1, age * 7), 1);
        });
      }
      // Back Line: the line at the back of the end zone stands up in gold, from side to side.
      case "backline": {
        const m = paint(GOLD, 0.85, true);
        m.vertexColors = true;
        const w = put(root, curtain(this.wide, 3.4), m);
        return stand([m], ({ age, sim }) => {
          this.at(root, this.wide / 2, 110 - sim.o.los);
          w.scale.y = Math.min(1, age * 7);
        });
      }
      // Magnet Hands: a horseshoe magnet over his helmet, open side down.
      case "magnet": {
        const red = paint(RED), tip = paint(WHITE);
        put(root, new THREE.TorusGeometry(0.75, 0.27, 10, 22, Math.PI), red, 0, 0.85, 0);
        for (const x of [-0.75, 0.75]) (put(root, new THREE.CylinderGeometry(0.27, 0.27, 0.45, 12), red, x, 0.62, 0), put(root, new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12), tip, x, 0.22, 0));
        return stand([red, tip], ({ age, on, me }) => {
          this.at(root, me.x, me.y, 3.1 + Math.sin(age * 38) * 0.05);
          root.scale.setScalar(1.2 * (0.6 + 0.4 * on));
        });
      }
      // Jump Ball: a spring under him, squeezed and then long.
      case "jump": {
        const m = paint(GOLD), pts = Array.from({ length: 90 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.32) * 0.75, i / 90, Math.sin(i * 0.32) * 0.75));
        const coil = put(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.13, 7), m);
        return stand([m], ({ age, me }) => {
          this.at(root, me.x, me.y, 0.05);
          coil.scale.y = 0.35 + 1.15 * Math.sin(Math.min(1, age / 0.28) * Math.PI * 0.5);
        });
      }
      // Above Everybody: a crown comes down on his helmet.
      case "above": {
        const m = paint(GOLD), dark = paint(0xd98a00), jewel = paint(RED);
        put(root, new THREE.CylinderGeometry(0.72, 0.62, 0.34, 20, 1, true), dark, 0, 0.17, 0);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2, spike = put(root, new THREE.ConeGeometry(0.3, 0.8, 4), m, Math.sin(a) * 0.68, 0.68, Math.cos(a) * 0.68);
          spike.rotation.y = a;
          put(root, new THREE.SphereGeometry(0.11, 8, 6), jewel, Math.sin(a) * 0.68, 1.12, Math.cos(a) * 0.68);
        }
        return stand([m, dark, jewel], ({ age, me }) => {
          this.at(root, me.x, me.y, 3 + Math.max(0, 0.18 - age) * 9);
          root.rotation.y = age * 2.5;
          root.scale.setScalar(1.25);
        }, 0.8);
      }
      // Separation: a bar between him and his man that gets longer, an arrow at each end.
      case "gap": {
        const m = paint(BLUE), bar = put(root, new THREE.PlaneGeometry(1, 0.5), m), tips = [-1, 1].map((s) => put(root, flat([[0, -0.75], [1, 0], [0, 0.75]], 0.02), m, 0, 0, 0).rotateZ(s < 0 ? Math.PI : 0));
        root.rotation.order = "YXZ";
        return stand([m], ({ me, him }) => {
          if (!him) return void (root.visible = false);
          const dx = him.x - me.x, dy = him.y - me.y, d = Math.max(1.6, Math.hypot(dx, dy)), long = Math.max(0.1, d - 1.6);
          this.at(root, (me.x + him.x) / 2, (me.y + him.y) / 2, 0.1);
          root.rotation.set(-Math.PI / 2, Math.atan2(dy, dx), 0);
          bar.scale.x = long;
          tips.forEach((t, i) => (t.position.x = ((i ? 1 : -1) * long) / 2));
        }, 0.8);
      }
      // Uncoverable: he is a ghost himself, and hands go through him.
      case "loose": {
        const { g, mat, run } = this.ghost(0xd9f4ff, 0.85);
        return { root: g, mats: [mat], secs: 0.7, step: ({ age, me }) => {
          this.at(g, me.x, me.y);
          g.rotation.y = Math.atan2(me.vx, -Math.max(0.3, me.vy));
          g.scale.setScalar(1.5 + 0.5 * Math.sin(Math.min(1, age / 0.3) * Math.PI * 0.5));
          run(age);
        } };
      }
      // Moves the Chains: a chain across the field where the marker is, pulled tight.
      case "chains": {
        const m = paint(GOLD), n = 17, link = new THREE.TorusGeometry(0.42, 0.12, 7, 14).scale(1.45, 1, 1), links = Array.from({ length: n }, (_, i) => {
          const o = put(root, link, m, (i - (n - 1) / 2) * 0.95);
          o.rotation.x = i % 2 ? Math.PI / 2 : 0;
          return o;
        });
        return stand([m], ({ age, me, sim }) => {
          this.at(root, me.x, sim.o.togo ?? me.y, 0.55);
          const slack = Math.max(0, 0.25 - age) * 5;
          links.forEach((o, i) => (o.position.y = Math.sin(i * 1.1 + age * 30) * slack * 0.5));
        }, 0.8);
      }
      // Velcro and Vise Grip: two jaws close on him from the sides.
      case "grip":
      case "vise": {
        const m = paint(kind === "vise" ? STEEL : 0x3fcf7a), back = paint(kind === "vise" ? 0x6d7a8c : 0x1d8f4e), teeth = flat([[0, -0.9], [0.35, -0.75], [0, -0.6], [0.35, -0.45], [0, -0.3], [0.35, -0.15], [0, 0], [0.35, 0.15], [0, 0.3], [0.35, 0.45], [0, 0.6], [0.35, 0.75], [0, 0.9], [-0.4, 0.9], [-0.4, -0.9]], 0.5);
        const jaws = [-1, 1].map((s) => {
          const j = new THREE.Group();
          put(j, teeth, m);
          put(j, new THREE.BoxGeometry(0.3, 2.1, 0.7), back, -0.5, 0, 0);
          if (s > 0) j.rotation.y = Math.PI;
          root.add(j);
          return j;
        });
        return stand([m, back], ({ age, me }) => {
          this.at(root, me.x, me.y, 1.5);
          const far = 1.15 + 1.6 * Math.max(0, 1 - age / 0.14);
          jaws.forEach((j, i) => (j.position.x = i ? far : -far));
        });
      }
      // House Call: a house in the end zone ahead of him, its door open.
      case "house": {
        const wall = paint(GOLD, 0.95, true), roof = paint(RED, 0.95, true);
        put(root, new THREE.ShapeGeometry(((s) => (s.holes.push(new THREE.Path([new THREE.Vector2(-1, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 3), new THREE.Vector2(-1, 3)])), s))(new THREE.Shape([[-3.4, 0], [3.4, 0], [3.4, 4.4], [-3.4, 4.4]].map(([x, y]) => new THREE.Vector2(x, y))))), wall);
        put(root, flat([[-4.4, 4.3], [4.4, 4.3], [0, 8]], 0.1), roof);
        put(root, new THREE.BoxGeometry(0.9, 2, 0.2), roof, 2.2, 6.9, -0.2);
        return stand([wall, roof], ({ age, me, sim }) => {
          this.at(root, Math.min(this.wide - 5, Math.max(5, me.x)), 105 - sim.o.los);
          root.scale.y = Math.min(1, age * 6);
        }, 1);
      }
      // Mismatch: the linebacker's feet are stuck in a block.
      case "flat": {
        const m = paint(0x8d949e, 1, true), top = paint(0xc3c9d1, 1, true);
        put(root, new THREE.BoxGeometry(1.7, 0.95, 1.7), m, 0, 0.48, 0);
        put(root, new THREE.BoxGeometry(1.72, 0.06, 1.72), top, 0, 0.97, 0);
        return stand([m, top], ({ on, him }) => {
          if (!him) return void (root.visible = false);
          this.at(root, him.x, him.y);
          root.scale.setScalar(0.7 + 0.3 * on);
        }, 0.8);
      }
      // Oversized Receiver: a giant of him walks on with the man on his leg.
      case "haul": {
        const { g, mat, run } = this.ghost(ORANGE, 0.6);
        return { root: g, mats: [mat], secs: 0.9, step: ({ age, me }) => {
          this.at(g, me.x, me.y);
          g.rotation.y = Math.PI;
          g.scale.setScalar(1.6 + 1.6 * Math.min(1, age / 0.2));
          run(age * 0.45);
        } };
      }
    }
  }
  dispose() {
    for (const p of this.made.values()) {
      this.scene.remove(p.root);
      p.root.traverse((o) => void ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.dispose());
      for (const m of p.mats) m.dispose();
    }
    this.made.clear();
    this.now = null;
  }
}
