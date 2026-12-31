/**
 * City · a street that is not standing yet: a striped barrier across the way and somebody in a bright jacket beside it, who lifts it the moment the street
 * stands. Nobody is held by a wall he can't see (Cory's rule). One gate per way, made the first time it is needed and carried into whichever picture
 * he stands in; where the way is open when he first gets there, there is none.
 */
import * as THREE from "three";
import { People } from "@/components/park/courts/kit";

/** A way out: the line he is held at runs across `axis` at `at`, from `from` to `to` the other way; he walks over it toward `side` of that axis. */
export interface Way {
  axis: "x" | "z";
  at: number;
  side: 1 | -1;
  from: number;
  to: number;
  y?: number;
}
/** As high as it stands open (radians), and how long the lifting takes (seconds). */
export const [UP, LIFT] = [1.42, 0.9] as const;
/** How far it has come up, 0 to 1, a moment on. */
export const lifted = (was: number, open: boolean, dt: number): number => Math.max(0, Math.min(1, was + ((open ? 1 : -1) * dt) / LIFT));
/** Where along the barrier (from its middle) the worker stands for somebody at `at`: 3.4 ft to one side, to the other where that runs out. */
export const beside = (at: number, half: number): number => (at + 3.4 <= half - 1 ? at + 3.4 : at - 3.4);
/** From the first to the last spot along the line where somebody can stand just before it. Nothing free: as wide as the road. */
export function across(free: (x: number, z: number) => boolean, way: Pick<Way, "axis" | "at" | "side">, from = -40, to = 45): [number, number] {
  let [a, b] = [Infinity, -Infinity];
  for (let s = from; s <= to; s += 0.25) {
    const line = way.at - way.side * 0.4;
    if (way.axis === "z" ? free(s, line) : free(line, s)) [a, b] = [Math.min(a, s), Math.max(b, s)];
  }
  return a < b ? [a - 0.8, b + 0.8] : [-12, 12];
}

interface Gate {
  group: THREE.Group;
  arms: [THREE.Group, THREE.Group];
  man: People;
  half: number;
  up: number;
  night: boolean;
}
const gates = new Map<string, Gate | null>();
let cube: THREE.BoxGeometry | null = null;

function make(way: Way, night: boolean): Gate {
  const dim = night ? 0.6 : 1;
  const paint = (c: string) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(dim) });
  const [red, white, dark] = [paint("#d8442c"), paint("#f4f1e8"), paint("#1d2430")];
  const box = (into: THREE.Group, m: THREE.Material, w: number, h: number, d: number, x: number, y: number) => {
    const o = new THREE.Mesh((cube ??= new THREE.BoxGeometry(1, 1, 1)), m);
    o.scale.set(w, h, d);
    o.position.set(x, y, 0);
    into.add(o);
  };
  const half = (way.to - way.from) / 2, mid = way.from + half;
  const group = new THREE.Group();
  // (In the gate's own measure: x along the line, z the way he walks.)
  group.position.set(way.axis === "z" ? mid : way.at + way.side * 0.9, way.y ?? 0, way.axis === "z" ? way.at + way.side * 0.9 : mid);
  group.rotation.y = way.axis === "z" ? (way.side > 0 ? 0 : Math.PI) : (way.side * Math.PI) / 2;
  const arms = [-1, 1].map((end) => {
    box(group, dark, 0.7, 3.4, 0.7, end * half, 1.7);
    const arm = new THREE.Group();
    arm.position.set(end * half, 3.1, 0);
    const parts = Math.max(2, Math.round(half / 1.6)), long = half / parts;
    for (let i = 0; i < parts; i++) box(arm, i % 2 ? white : red, long, 0.55, 0.25, -end * long * (i + 0.5), 0);
    group.add(arm);
    return arm;
  }) as [THREE.Group, THREE.Group];
  const light = {
    key: new THREE.Vector4(-0.4, 0.8, -0.5, 0), keyC: new THREE.Color("#fff2dc").multiplyScalar(dim), reach: 100, shade: new THREE.Color(night ? "#2a3350" : "#7d86a6"),
    rim: new THREE.Color("#ffd9a0").multiplyScalar(dim * 0.5), haze: new THREE.Color("#9fb4d0"), thick: 0, fade: [0.5, 1] as [number, number],
  };
  // (Behind the barrier, side-on, so a face shows from either way; where along it: beside whoever walks up, below.)
  const man = new People([{ x: 0, y: 0, z: 1.3, turn: -Math.PI / 2, shirt: new THREE.Color("#d6ee3a"), legs: new THREE.Color("#27324f"), k: 0.3, pose: 0, size: 1.05 }], light, (o) => o, 3);
  group.add(man.group);
  return { group, arms, man, half, up: 0, night };
}

/** One picture of one way out. `open`: the street beyond stands. */
export function gate(key: string, scene: THREE.Scene, way: () => Way, open: boolean, night: boolean, dt: number, him: { x: number; z: number }): void {
  let g = gates.get(key), made = false;
  if (g && g.night !== night) (g.group.removeFromParent(), (g = undefined));
  // (Not wanted: the way was open all the while.)
  if (!g) {
    if (open) return;
    gates.set(key, (g = make(way(), night))), (made = true);
    g.group.updateMatrixWorld(true);
  }
  // (A step to the side of him and never before him; still once he is close.)
  const at = g.group.worldToLocal(new THREE.Vector3(him.x, 0, him.z));
  if (made || at.z < -5) g.man.group.position.x = beside(at.x, g.half);
  g.up = lifted(g.up, open, dt);
  g.man.u.t.value += dt;
  const rise = UP * g.up * g.up * (3 - 2 * g.up);
  [g.arms[0].rotation.z, g.arms[1].rotation.z] = [rise, -rise];
  if (g.group.parent !== scene) scene.add(g.group);
}
/** Taken away: the next one is made anew, down or not at all. */
export function ungate(key: string): void {
  gates.get(key)?.group.removeFromParent();
  gates.delete(key);
}
