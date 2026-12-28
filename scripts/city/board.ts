/**
 * City · the skateboard itself: a deck with a kick at both ends and a hollow along its middle, two trucks, four wheels that turn. Two draws, about
 * 1500 triangles. Its middle stands on the ground at the group's own place, its nose toward +z. Feet. (How he rides it: board-body.ts.)
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Keep = <T extends { dispose(): void }>(o: T) => T;
export const BOARD = {
  /** End to end, across, and how high the grip lies over the ground. */
  long: 3.3,
  wide: 0.86,
  top: 0.44,
  /** Where the axles are (from the middle), and how big a wheel is. */
  axle: 0.96,
  wheel: 0.125,
} as const;
const { long, wide, top, axle, wheel } = BOARD;
/** How high the grip is at `z` along it and `x` across it (from the middle): the kicks at the ends, the hollow in the middle. */
export function gripAt(x: number, z: number): number {
  const over = Math.max(0, Math.abs(z) - 1.12), kick = over * 0.36 * Math.min(1, over / 0.16 + 0.35);
  return top + kick + 0.035 * (x / (wide / 2)) ** 2;
}
/** Half as wide as it is there: round at both ends. */
const half = (z: number) => {
  const r = wide / 2, end = Math.abs(z) - (long / 2 - r * 1.15);
  return end <= 0 ? r : r * Math.sqrt(Math.max(0, 1 - (end / (r * 1.15)) ** 2));
};
export interface Look { grip: string; under: string; stripe: string; wheels: string; edge: string }
export const FIRST: Look = { grip: "#25272e", under: "#e8735a", stripe: "#f3e6cc", wheels: "#f4efe2", edge: "#d9a866" };

function deck(look: Look): THREE.BufferGeometry {
  const [grip, under, stripe, edge] = [look.grip, look.under, look.stripe, look.edge].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const N = 26, M = 6, T = 0.055, pos: number[] = [], col: number[] = [];
  const zs = Array.from({ length: N + 1 }, (_, i) => -Math.cos((i / N) * Math.PI) * 0.5 + 0).map((k) => k * long * 0.999);
  const p = (i: number, j: number, low: boolean): [number, number, number] => {
    const z = zs[i]!, x = (j / M) * 2 - 1, w = half(z) * x;
    return [w, gripAt(w, z) - (low ? T : 0), z];
  };
  const tri = (a: number[], b: number[], c: number[], k: THREE.Color) => (pos.push(...a, ...b, ...c), col.push(...[k, k, k].flatMap((q) => [q.r, q.g, q.b])));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const [a, b, c, d] = [p(i, j, false), p(i, j + 1, false), p(i + 1, j + 1, false), p(i + 1, j, false)];
      // (A stripe of the underside's color across the grip at each end: a black deck is lost on a dark road, under his arm.)
      const far = Math.abs(zs[i]! + zs[i + 1]!) / 2, on = far > 0.5 && far < 0.86 ? under : grip;
      tri(a, d, c, on), tri(a, c, b, on);
      const [e, f, g, h] = [p(i, j, true), p(i, j + 1, true), p(i + 1, j + 1, true), p(i + 1, j, true)];
      const k = Math.abs(zs[i]! + zs[i + 1]!) / 2 < 0.42 ? stripe : under;
      tri(e, g, h, k), tri(e, f, g, k);
    }
    for (const j of [0, M]) {
      const [a, b, c, d] = [p(i, j, false), p(i + 1, j, false), p(i + 1, j, true), p(i, j, true)];
      j ? (tri(a, b, c, edge), tri(a, c, d, edge)) : (tri(a, c, b, edge), tri(a, d, c, edge));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const painted = (g0: THREE.BufferGeometry, c: string, m?: THREE.Matrix4) => {
  const g = g0.index ? g0.toNonIndexed() : g0;
  if (m) g.applyMatrix4(m);
  g.deleteAttribute("uv");
  const k = new THREE.Color(c);
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute("position").count }, () => [k.r, k.g, k.b]).flat(), 3));
  return g;
};
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

export interface Board {
  root: THREE.Group;
  /** Deck, trucks and wheels as he tips them: `roll` + to the board's left, `pitch` + nose up (over the back wheels), `far` rolled so far (feet). */
  tip(roll: number, pitch: number, far: number, /** Round its own length, as a kickflip has it. What stands on the grip doesn't go along. */ flip?: number): void;
  /** Out of the street and into his hands: its middle (at the wheels' foot) and how it is turned, as `root`'s parent has it. */
  put(at: THREE.Vector3, turn: THREE.Quaternion): void;
  /** What stands on the grip moves with this. */
  deck: THREE.Object3D;
}
export function makeBoard(keep: Keep, look: Look = FIRST): Board {
  const root = new THREE.Group(), pivot = new THREE.Group(), plate = new THREE.Group();
  const steel = "#aeb4bd", dark = "#3a3f48";
  const parts = [deck(look)];
  for (const s of [-1, 1]) {
    const z = s * axle;
    parts.push(painted(new THREE.BoxGeometry(0.3, 0.05, 0.42), dark, at(0, top - 0.085, z)));
    // (The hanger leans in toward the middle, as a truck's does.)
    parts.push(painted(new THREE.CylinderGeometry(0.05, 0.075, 0.2, 8), steel, at(0, top - 0.18, z - s * 0.05, s * 0.45)));
    parts.push(painted(new THREE.BoxGeometry(0.46, 0.08, 0.09), steel, at(0, wheel + 0.02, z)));
    parts.push(painted(new THREE.CylinderGeometry(0.024, 0.024, 0.86, 8), steel, at(0, wheel, z, 0, 0, Math.PI / 2)));
    // Four bolts through the grip over each truck.
    for (const x of [-0.09, 0.09]) for (const d of [-0.12, 0.12]) parts.push(painted(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 6), steel, at(x, gripAt(x, z) + 0.004, z + d)));
  }
  const body = new THREE.Mesh(keep(mergeGeometries(parts)!), keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide })));
  for (const p of parts) p.dispose();
  // A wheel: rubber with rounded shoulders, a core of another colour with a gap in it, so that one sees it turn.
  const tread = new THREE.LatheGeometry([[0.045, -0.085], [0.1, -0.085], [wheel, -0.055], [wheel, 0.055], [0.1, 0.085], [0.045, 0.085]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  const wheels = mergeGeometries([painted(tread, look.wheels, at(0, 0, 0, 0, 0, Math.PI / 2)), painted(new THREE.CylinderGeometry(0.05, 0.05, 0.15, 10), look.under, at(0, 0, 0, 0, 0, Math.PI / 2)), painted(new THREE.BoxGeometry(0.174, 0.07, 0.022), dark, at(0, 0.055, 0))])!;
  const four = new THREE.InstancedMesh(keep(wheels), body.material, 4);
  four.frustumCulled = false;
  body.castShadow = body.receiveShadow = four.castShadow = true;
  keep({ dispose: () => four.dispose() });
  // (Tipped up it stands on its back wheels: they are the hinge.)
  pivot.position.set(0, wheel, -axle);
  plate.position.set(0, -wheel, axle);
  pivot.add(plate);
  // (A flip turns what one sees, about the middle of the deck; his feet wait over it where it was.)
  const flips = new THREE.Group(), inner = new THREE.Group(), stand = new THREE.Object3D(), mid = top - 0.12;
  flips.position.y = mid, (inner.position.y = -mid);
  flips.add(inner), inner.add(body, four);
  plate.add(flips, stand);
  root.add(pivot);
  const m = new THREE.Matrix4(), spin = new THREE.Matrix4();
  const tip = (roll: number, pitch: number, far: number, flip = 0) => {
    flips.rotation.z = -flip;
    pivot.rotation.set(-pitch, 0, 0);
    // (Leaning turns the deck over the axles; the wheels stay flat on the ground and steer a little.)
    body.rotation.z = -roll;
    body.position.set(Math.sin(roll) * 0.2, 0, 0);
    stand.position.copy(body.position), stand.quaternion.copy(body.quaternion);
    let i = 0;
    for (const s of [-1, 1]) for (const x of [-1, 1]) {
      spin.makeRotationX(far / wheel);
      m.makeRotationY(s * roll * 0.5).multiply(new THREE.Matrix4().makeTranslation(x * 0.34, 0, 0)).setPosition(Math.cos(s * roll * 0.5) * x * 0.34, wheel, s * axle - Math.sin(s * roll * 0.5) * x * 0.34).multiply(spin);
      four.setMatrixAt(i++, m);
    }
    four.instanceMatrix.needsUpdate = true;
  };
  tip(0, 0, 0);
  return { root, tip, deck: stand, put: (p, t) => (root.position.copy(p), root.quaternion.copy(t), root.updateMatrixWorld(true)) };
}
