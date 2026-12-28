import { BODY } from "./walk-map";
// The barriers, taken from the things themselves: every solid face of what stands, between a shin's height and a head's, laid on the
// ground as squares of half a foot, and the squares joined into boxes. What one sees blocks; what one does not see does not.
// (People move and are not asked here; drawn.ts has them.)
import * as THREE from "three";
import type { Box2, Ground } from "./walk-map";

export const CELL = 0.5;
/** Lower than this one steps over (kerbs, paint); higher than this one walks under (awnings, balconies, wires). */
export const SHIN = 1,
  HEAD = 5.5;

type P = readonly [number, number, number];
type Area = { x0: number; x1: number; z0: number; z1: number };

/** A face cut to what lies above (or below) a height. */
function cut(face: P[], h: number, keepAbove: boolean): P[] {
  const out: P[] = [];
  for (let i = 0; i < face.length; i++) {
    const a = face[i]!,
      b = face[(i + 1) % face.length]!;
    const [ia, ib] = [keepAbove ? a[1] >= h : a[1] <= h, keepAbove ? b[1] >= h : b[1] <= h];
    if (ia) out.push(a);
    if (ia !== ib) {
      const k = (h - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * k, h, a[2] + (b[2] - a[2]) * k]);
    }
  }
  return out;
}

export class Ground2 {
  readonly nx: number;
  readonly nz: number;
  readonly taken: Uint8Array;
  constructor(readonly area: Area) {
    this.nx = Math.ceil((area.x1 - area.x0) / CELL);
    this.nz = Math.ceil((area.z1 - area.z0) / CELL);
    this.taken = new Uint8Array(this.nx * this.nz);
  }
  private mark(x: number, z: number) {
    const i = Math.floor((x - this.area.x0) / CELL),
      j = Math.floor((z - this.area.z0) / CELL);
    if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) this.taken[j * this.nx + i] = 1;
  }
  /** One face of a thing: what of it is between shin and head stands on these squares. */
  face(a: P, b: P, c: P): void {
    const lo = Math.min(a[1], b[1], c[1]),
      hi = Math.max(a[1], b[1], c[1]);
    if (hi < SHIN || lo > HEAD) return;
    const f = cut(cut([a, b, c], SHIN, true), HEAD, false);
    if (f.length < 2) return;
    // Its edges (a wall seen from above is only a line) ...
    for (let i = 0; i < f.length; i++) {
      const p = f[i]!,
        q = f[(i + 1) % f.length]!;
      const n = Math.max(1, Math.ceil((Math.hypot(q[0] - p[0], q[2] - p[2]) / CELL) * 2));
      for (let k = 0; k <= n; k++) this.mark(p[0] + ((q[0] - p[0]) * k) / n, p[2] + ((q[2] - p[2]) * k) / n);
    }
    // ... and its middle, for a flat lid at bench height.
    const xs = f.map((p) => p[0]),
      zs = f.map((p) => p[2]);
    // (Only the squares of this ground: a far hill's face is hundreds of feet wide, and going over all of it held one picture 0.2 s.)
    const A = this.area;
    for (let z = Math.floor(Math.max(A.z0, Math.min(...zs)) / CELL) * CELL + CELL / 2; z <= Math.min(A.z1 + CELL, Math.max(...zs)); z += CELL)
      for (let x = Math.floor(Math.max(A.x0, Math.min(...xs)) / CELL) * CELL + CELL / 2; x <= Math.min(A.x1 + CELL, Math.max(...xs)); x += CELL) {
        let inside = false;
        for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
          const p = f[i]!,
            q = f[j]!;
          if (p[2] > z !== q[2] > z && x < ((q[0] - p[0]) * (z - p[2])) / (q[2] - p[2]) + p[0]) inside = !inside;
        }
        if (inside) this.mark(x, z);
      }
  }
  /** The taken squares as few boxes: each row's runs, and like runs of neighbouring rows joined. */
  boxes(name = "a thing"): Box2[] {
    const out: Box2[] = [];
    let open = new Map<string, Box2>();
    const { x0, z0 } = this.area;
    for (let j = 0; j < this.nz; j++) {
      const next = new Map<string, Box2>();
      for (let i = 0; i < this.nx; i++) {
        if (!this.taken[j * this.nx + i]) continue;
        const from = i;
        while (i + 1 < this.nx && this.taken[j * this.nx + i + 1]) i++;
        const key = `${from}:${i}`;
        const was = open.get(key);
        const box = was ?? { name, x0: x0 + from * CELL, x1: x0 + (i + 1) * CELL, z0: z0 + j * CELL, z1: z0 + j * CELL };
        box.z1 = z0 + (j + 1) * CELL;
        if (!was) out.push(box);
        next.set(key, box);
      }
      open = next;
    }
    return out;
  }
}

/** A face one sees as a thing: not a shadow on the ground, not a glow, not glass thinner than half. */
const solid = (m: THREE.Material): boolean =>
  m.visible && !/Shadow/.test(m.type) && m.blending !== THREE.AdditiveBlending && !(m.transparent && !m.alphaTest && m.opacity < 0.6) && !(!m.depthWrite && !m.alphaTest);

/** Everything standing under `root`, onto the ground. */
export function standing(root: THREE.Object3D, ground: Ground2): void {
  const steps = standingSteps(root, ground);
  while (!steps.next().done);
}
/** The same a few thousand faces at a time. */
function* standingSteps(root: THREE.Object3D, ground: Ground2): Generator<void, void> {
  const meshes: (THREE.InstancedMesh & THREE.SkinnedMesh)[] = [];
  let since = 0;
  root.updateMatrixWorld(true);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    one = new THREE.Matrix4(),
    all = new THREE.Matrix4();
  root.traverseVisible((o) => void meshes.push(o as THREE.InstancedMesh & THREE.SkinnedMesh));
  for (const mesh of meshes) {
    if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.geometry.attributes['aWho']) continue;
    // (What walks off: street-life.ts.)
    let moves = false;
    for (let q: THREE.Object3D | null = mesh; q && !moves; q = q.parent) moves = !!q.userData["moves"];
    if (moves) continue;
    const m = Array.isArray(mesh.material) ? mesh.material[0]! : mesh.material;
    const pos = mesh.geometry.attributes['position'];
    if (!pos || !(mesh.userData['stands'] || solid(m))) continue;
    const ix = mesh.geometry.index;
    const n = ix ? ix.count : pos.count;
    for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
      all.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(k, one);
        all.multiply(one);
      }
      for (let i = 0; i + 2 < n; i += 3) {
        for (let c = 0; c < 3; c++) v[c]!.fromBufferAttribute(pos as THREE.BufferAttribute, ix ? ix.getX(i + c) : i + c).applyMatrix4(all);
        ground.face([v[0]!.x, v[0]!.y, v[0]!.z], [v[1]!.x, v[1]!.y, v[1]!.z], [v[2]!.x, v[2]!.y, v[2]!.z]);
        if (++since >= 16) (since = 0), yield;
      }
    }
  }
}

/** A stretch of the ground's edge with nothing standing along it, as a line just beyond where he stops. */
export type Bare = { x0: number; z0: number; x1: number; z1: number };

/** The road on into the next street: he crosses before he reaches the end there, so it stays open. */
const WAY = 12;

export function bareEdges(g: Ground2, b: { x0: number; x1: number; z0: number; z1: number }, open: boolean): Bare[] {
  const at = (x: number, z: number) => {
    const i = Math.floor((x - g.area.x0) / CELL),
      j = Math.floor((z - g.area.z0) / CELL);
    return i >= 0 && j >= 0 && i < g.nx && j < g.nz && g.taken[j * g.nx + i] === 1;
  };
  const out: Bare[] = [];
  const edges = [
    { from: b.z0, to: b.z1, pt: (t: number, o: number) => [b.x0 - o, t] as const, road: false },
    { from: b.z0, to: b.z1, pt: (t: number, o: number) => [b.x1 + o, t] as const, road: false },
    { from: b.x0, to: b.x1, pt: (t: number, o: number) => [t, b.z0 - o] as const, road: false },
    { from: b.x0, to: b.x1, pt: (t: number, o: number) => [t, b.z1 + o] as const, road: open },
  ];
  for (const e of edges) {
    let start: number | null = null;
    const close = (end: number) => {
      if (start !== null && end - start >= 2) {
        const [x0, z0] = e.pt(start, BODY),
          [x1, z1] = e.pt(end, BODY);
        out.push({ x0, z0, x1, z1 });
      }
      start = null;
    };
    for (let t = e.from; t < e.to; t += CELL) {
      let shut = e.road && Math.abs(t + CELL / 2) < WAY;
      for (let o = -1.5; o <= 3 && !shut; o += CELL) shut = at(...e.pt(t + CELL / 2, o));
      if (shut) close(t);
      else start ??= t;
    }
    close(e.to);
  }
  return out;
}

/** A rail with posts along each such stretch, all of them one draw: where he stops, one sees why. */
function rail(root: THREE.Object3D, bare: Bare[]): void {
  const parts: THREE.Matrix4[] = [];
  const put = (x: number, y: number, z: number, w: number, h: number, d: number) => parts.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  for (const l of bare) {
    const [dx, dz] = [l.x1 - l.x0, l.z1 - l.z0],
      long = Math.hypot(dx, dz),
      posts = Math.max(1, Math.round(long / 6));
    for (let i = 0; i <= posts; i++) put(l.x0 + (dx * i) / posts, 1.8, l.z0 + (dz * i) / posts, 0.35, 3.6, 0.35);
    for (const y of [2, 3.5]) put(l.x0 + dx / 2, y, l.z0 + dz / 2, Math.abs(dx) || 0.16, 0.22, Math.abs(dz) || 0.16);
  }
  if (!parts.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x8b929c }), parts.length);
  parts.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.name = "edge rail";
  root.add(mesh);
}

/** A street's barriers become what stands under `root`, in place of whatever was written down. */
export function takeSolids(root: THREE.Object3D, ground: Ground, open = false): void {
  const steps = solidsSteps(root, ground, open);
  while (!steps.next().done);
}
/** The same with a `rest` between its pieces: for a street that is built while another is walked in. */
export async function takeSolidsSoft(root: THREE.Object3D, ground: Ground, rest: () => Promise<void> | void, open = false): Promise<void> {
  const steps = solidsSteps(root, ground, open);
  while (!steps.next().done) await rest();
}
function* solidsSteps(root: THREE.Object3D, ground: Ground, open: boolean): Generator<void, void> {
  const b = ground.bounds;
  const g = new Ground2({ x0: b.x0 - 4, x1: b.x1 + 4, z0: b.z0 - 4, z1: b.z1 + 4 });
  yield* standingSteps(root, g);
  const boxes = ground.boxes as Box2[];
  boxes.splice(0, boxes.length, ...g.boxes());
  rail(root, bareEdges(g, b, open));
  // (For the check that walks them: BB Players/webkit-test/reach.ts.)
  if (typeof window !== "undefined") ((window as unknown as { MADE?: Ground[] }).MADE ??= []).push(ground);
}
