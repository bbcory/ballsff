/**
 * Career, a receiver's takeovers (rebuild/play/takes/rec.ts): the one picture that says which of them it was, for about half a second, big enough for a phone and only round him.
 * A ring at his feet can't do that: on a phone it is a line. Every one of them is made once and only moved after that.
 */
import * as THREE from "three";
import type { PlaySim } from "@/lib/rebuild/play/sim";

/** Seconds a picture stands, all of it. */
export const SHOWS = 0.6;
/** 0 → 1 as it comes, 1 while it stands, → 0 as it goes. `age` = seconds since the moment. */
export const swell = (age: number, all: number = SHOWS): number => (age < 0 || age >= all ? 0 : Math.min(1, age / 0.09) * Math.min(1, (all - age) / 0.22));

/** Double Move: how long the other one runs, how fast (yards a second), how far to the side of the man who bit (yards), how big, and his badge's blue. */
const TWIN = { secs: 0.8, fast: 10, aside: 2, big: 2.2, color: 0x59c2ff } as const;

/** Make Them Miss: a whirlwind. Three bands wound round him, narrow at his feet and wide over his head, thin enough that he is seen in it. */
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

export class TakeShow {
  private wind: THREE.Mesh | null = null;
  private twin: THREE.Group | null = null;
  constructor(private scene: THREE.Scene, /** Half the field: the drawing's middle. */ private half: number, /** The see-through runner (stage3d.ts `ghost`), already in the scene. */ private runner: () => THREE.Group) {}
  private mesh(g: THREE.BufferGeometry, color: number): THREE.Mesh {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    m.renderOrder = 6;
    this.scene.add(m);
    return m;
  }
  /** Every frame, after the men stand where they stand. */
  step(sim: PlaySim) {
    const me = sim.o.take && sim.byId.get(sim.o.take.by), spun = sim.takeMemo["spunAt"], k = me && spun !== undefined ? swell(sim.t - spun) : 0;
    if (me && k > 0) {
      const m = (this.wind ??= this.mesh(whirl(), 0xf4fbff)), age = sim.t - spun!;
      m.visible = true;
      m.position.set(me.x - this.half, 0, -me.y);
      m.rotation.y = -age * 17;
      m.scale.set(0.75 + 0.35 * k, 0.6 + 0.4 * k, 0.75 + 0.35 * k);
      (m.material as THREE.MeshBasicMaterial).opacity = k;
    } else if (this.wind) this.wind.visible = false;
    // Double Move: there are two of him. The other one runs on where the fake was going, and the man who bit goes with that one.
    const cut = sim.takeMemo["twinAt"], age = cut === undefined ? -1 : sim.t - cut, on = swell(age, TWIN.secs);
    if (on > 0) {
      const g = (this.twin ??= this.runner()), [x, y, dx, dy] = ["twinX", "twinY", "twinDx", "twinDy"].map((n) => sim.takeMemo[n] ?? 0) as [number, number, number, number], side = (sim.takeMemo["twinSide"] ?? 1) * TWIN.aside * Math.min(1, 0.35 + age * 5), far = 0.8 + age * TWIN.fast, swing = Math.sin(age * 17) * 0.9;
      g.visible = true;
      g.position.set(x + dx * far + dy * side - this.half, 0, -(y + dy * far - dx * side));
      g.rotation.y = Math.atan2(dx, -dy);
      g.scale.setScalar(TWIN.big);
      const { mat, legs, arms } = g.userData as { mat: THREE.MeshBasicMaterial; legs: THREE.Object3D[]; arms: THREE.Object3D[] };
      mat.color.setHex(TWIN.color, THREE.SRGBColorSpace);
      mat.opacity = 0.72 * on;
      legs.forEach((leg, i) => ((leg.rotation.x = i ? -swing : swing), (leg.children[1]!.rotation.x = 0.35 + Math.max(0, i ? -swing : swing) * 1.3)));
      arms.forEach((arm, i) => (arm.rotation.x = i ? swing : -swing));
    } else if (this.twin) this.twin.visible = false;
  }
  dispose() {
    for (const m of [this.wind]) if (m) (this.scene.remove(m), m.geometry.dispose(), (m.material as THREE.Material).dispose());
    this.wind = null;
  }
}
