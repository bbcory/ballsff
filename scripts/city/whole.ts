/**
 * City · which of a street's shapes belong together: a bench, a board, a pole, a palm's trunk. The street is a few big draws with everything
 * in them; here each piece is found again (what hangs together or touches) and given a number, so ghost.ts can take it away as one thing when
 * it stands between the camera and him. Houses, rails along the street and whatever else is longer than a few steps have none.
 */
import * as THREE from "three";
import { type Box, GHOSTS, PARKED, pieces } from "./ghost";

/** Longer or wider than this (feet) it isn't one thing one could walk round. */
export const LONGEST = 9;
/** Further out than this nothing ever stands near the camera. */
const OUT = 250;
type B6 = [number, number, number, number, number, number];
const joined = (a: B6, b: B6): B6 => [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.min(a[4], b[4]), Math.max(a[5], b[5])];
/** (A palm's leaves, lamps on a wire, balconies: over his head nothing belongs to what he walks round.) */
const OVER = 11;
const small = (b: B6) => b[1] - b[0] <= LONGEST && b[5] - b[4] <= LONGEST && b[2] < OVER;
/** Hung higher than this (feet) something may belong to a pole; a crown is no wider than this. */
const [HANGS, CROWN] = [7, 32];
const across = (b: B6) => Math.max(b[1] - b[0], b[5] - b[4]);
const mid = (b: B6, i: 0 | 4) => (b[i]! + b[i + 1]!) / 2;
const isPole = (b: B6 | Box) => b[2] < 1.5 && b[3] - b[2] > 8 && Math.max(b[1] - b[0], b[5] - b[4]) < 6;
const touch = (a: B6, b: B6, e = 0.06) => a[0] <= b[1] + e && b[0] <= a[1] + e && a[2] <= b[3] + e && b[2] <= a[3] + e && a[4] <= b[5] + e && b[4] <= a[5] + e;
const root = (up: Int32Array, i: number) => {
  while (up[i] !== i) i = up[i] = up[up[i]!]!;
  return i;
};
/** The shapes that hang together in one of the draws: for each corner the number of its shape, and each shape's box. */
function shapes(g: THREE.BufferGeometry): { of: Int32Array; box: B6[] } {
  const p = g.getAttribute("position"), ix = g.getIndex(), n = p.count, a = p.array as Float32Array;
  const up = new Int32Array(n), same = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    // (The far ends, out in the bay and beyond: nobody gets there.)
    if (Math.abs(a[i * 3]!) > OUT || Math.abs(a[i * 3 + 2]!) > OUT) {
      up[i] = i;
      continue;
    }
    // (Corners on one spot are one, whatever triangle they are of. A sixty-fourth of a foot; the street is under 512 ft each way.)
    const key = (Math.round(a[i * 3]! * 64) + 65536) * 2 ** 34 + (Math.round(a[i * 3 + 1]! * 64) + 32768) * 2 ** 17 + (Math.round(a[i * 3 + 2]! * 64) + 65536), had = same.get(key);
    if (had === undefined) same.set(key, (up[i] = i));
    else up[i] = had;
  }
  const count = ix ? ix.count : n;
  for (let t = 0; t + 2 < count; t += 3) {
    const [i, j, k] = [0, 1, 2].map((c) => root(up, ix ? ix.getX(t + c) : t + c)) as [number, number, number];
    up[j] = i;
    up[root(up, k)] = i;
  }
  const num = new Int32Array(n).fill(-1), of = new Int32Array(n), box: B6[] = [];
  for (let i = 0; i < n; i++) {
    const r = root(up, i);
    if (num[r] === -1) (num[r] = box.length), box.push([1e9, -1e9, 1e9, -1e9, 1e9, -1e9]);
    const b = box[(of[i] = num[r]!)]!, [x, y, z] = [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
    if (x < b[0]) b[0] = x;
    if (x > b[1]) b[1] = x;
    if (y < b[2]) b[2] = y;
    if (y > b[3]) b[3] = y;
    if (z < b[4]) b[4] = z;
    if (z > b[5]) b[5] = z;
  }
  return { of, box };
}
/** What stands about in this street, each piece one thing. After everything is in the group; before its first picture. */
export async function wholes(group: THREE.Object3D, keep: (o: { dispose(): void }) => unknown, rest: () => Promise<void> | void = () => undefined, /** The ground each parked car or cart takes (street-front.ts): all of it goes as one thing, however long. */ parked: readonly { x0: number; x1: number; z0: number; z1: number }[] = []): Promise<number> {
  const all: { g: THREE.BufferGeometry; of: Int32Array; from: number }[] = [], box: B6[] = [];
  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => void ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && ((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms?.["uThings"] && meshes.push(o as THREE.Mesh)));
  for (const m of meshes) {
    await rest();
    const t = performance.now(), s = shapes(m.geometry);
    GHOSTS.ms += performance.now() - t;
    all.push({ g: m.geometry, of: s.of, from: box.length });
    for (const b of s.box) box.push(b);
  }
  await rest();
  const t = performance.now();
  // Those that touch are one thing, as long as together they stay one: a bench's boards, legs and back.
  const up = Int32Array.from(box, (_, i) => i), whole = box.map((b) => [...b] as B6), cells = new Map<string, number[]>(), CELL = 4;
  const stands = parked.map((p) => [p.x0, p.x1, 0, 10, p.z0, p.z1] as B6), parkedAs: number[] = [];
  // (Flat on the ground is the street's; thin but up off it, a mirror's stalk or a door's handle, is the car's: left behind, it hung in the air.)
  const inParked = (b: B6) => stands.findIndex((p) => mid(b, 0) > p[0] - 1 && mid(b, 0) < p[1] + 1 && mid(b, 4) > p[4] - 1 && mid(b, 4) < p[5] + 1 && (b[3] - b[2] > 0.3 || b[2] > 0.5) && b[2] < OVER && across(b) < 16);
  const of_ = box.map(inParked);
  const order = box.map((_, i) => i).filter((i) => of_[i]! < 0 && small(box[i]!)).sort((i, j) => size(box[j]!) - size(box[i]!));
  // (Both joinings below are long: a pause every so many shapes. Nothing reads the numbers before the end.)
  let did = 0;
  for (const i of order) {
    if (!(++did & 63)) await rest();
    const b = box[i]!, seen = new Set<number>();
    for (let x = Math.floor((b[0] - 0.1) / CELL); x <= Math.floor((b[1] + 0.1) / CELL); x++)
      for (let z = Math.floor((b[4] - 0.1) / CELL); z <= Math.floor((b[5] + 0.1) / CELL); z++) {
        const at = `${x} ${z}`, here = cells.get(at) ?? [];
        for (const j of here) {
          if (seen.has(j)) continue;
          seen.add(j);
          const [r, s] = [root(up, i), root(up, j)];
          if (r === s || !touch(b, box[j]!)) continue;
          const both = joined(whole[r]!, whole[s]!);
          if (small(both)) (up[r] = s), (whole[s] = both);
        }
        here.push(i);
        cells.set(at, here);
      }
  }
  // (What lies flat on the ground, and what is up over everything, never stands in the way.)
  const heads = order.filter((i) => root(up, i) === i && whole[i]![3] - whole[i]![2] > 0.5 && Math.max(Math.abs(whole[i]![0]), Math.abs(whole[i]![1]), Math.abs(whole[i]![4]), Math.abs(whole[i]![5])) < OUT);
  for (const p of stands) PARKED.add(p);
  const { first: all_, free } = pieces([...heads.map((i) => whole[i]! as Box), ...stands]);
  const first = all_.slice(0, heads.length);
  parkedAs.push(...all_.slice(heads.length));
  keep({ dispose: free });
  const num = new Map(heads.map((i, k) => [i, first[k]!]));
  // What hangs on a pole or grows on a trunk goes and comes with it: a lamp's head, a basket of flowers, a palm's crown. (The pole alone says
  // when: a crown over the street is never in the way.)
  const poles = heads.filter((i) => isPole(whole[i]!)), hangs = new Map<number, number>();
  const up_ = box.map((_, i) => i).filter((i) => box[i]![2] >= HANGS && across(box[i]!) <= CROWN && !((num.get(root(up, i)) ?? 0) && whole[root(up, i)]![2] < 3));
  for (const p of poles) {
    const n = num.get(p)!, on: B6[] = [whole[p]!], mine = new Set<number>();
    for (let k = 0; k < on.length; k++) {
      if (!(++did & 7)) await rest();
      for (const i of up_) if (!mine.has(i) && !hangs.has(i) && touch(on[k]!, box[i]!, k ? 0.1 : 0.5)) {
        mine.add(i);
        // (From something narrow it goes on, a lamp's arm to its head; a crown takes nothing along.)
        if (across(box[i]!) <= 6 && Math.abs(mid(box[i]!, 0) - mid(whole[p]!, 0)) < 7 && Math.abs(mid(box[i]!, 4) - mid(whole[p]!, 4)) < 7) on.push(box[i]!);
      }
    }
    for (const i of mine) hangs.set(i, n);
  }
  for (const { g, of, from } of all) {
    const a = new Uint16Array(of.length);
    for (let i = 0; i < a.length; i++) a[i] = of_[from + of[i]!]! >= 0 ? parkedAs[of_[from + of[i]!]!]! : hangs.get(from + of[i]!) ?? (small(box[from + of[i]!]!) ? (num.get(root(up, from + of[i]!)) ?? 0) : 0);
    g.setAttribute("aThing", new THREE.BufferAttribute(a, 1));
  }
  GHOSTS.ms += performance.now() - t;
  GHOSTS.things += heads.length;
  return heads.length;
}
const size = (b: B6) => (b[1] - b[0] + 0.1) * (b[3] - b[2] + 0.1) * (b[5] - b[4] + 0.1);
