/**
 * City · the same shapes in less memory: a street's big draws are built triangle by triangle, every corner written out once for each triangle that uses it. Here corners that are the
 * same in everything (place, light, picture) become one, and the triangles say which. Nothing looks different; less is sent to the chip, and it works out fewer corners. Feet.
 */
import * as THREE from "three";

const words = (a: THREE.BufferAttribute): [Uint32Array | Uint16Array | Uint8Array, number] => {
  const t = a.array, per = (t.BYTES_PER_ELEMENT * a.itemSize) as number;
  if (per % 4 === 0 && t.byteOffset % 4 === 0) return [new Uint32Array(t.buffer, t.byteOffset, t.byteLength / 4), per / 4];
  return t.BYTES_PER_ELEMENT === 2 ? [new Uint16Array(t.buffer, t.byteOffset, t.length), a.itemSize] : [new Uint8Array(t.buffer, t.byteOffset, t.byteLength), per];
};

/** One of them; does nothing to what has an index already or would not get smaller. Rests between its steps. */
export async function tight(g: THREE.BufferGeometry, rest: () => Promise<void> | void = () => undefined): Promise<void> {
  const pos = g.getAttribute("position") as THREE.BufferAttribute | undefined;
  if (!pos || g.index || pos.count < 900) return;
  const names = Object.keys(g.attributes), all = names.map((k) => g.getAttribute(k) as THREE.BufferAttribute), n = pos.count;
  if (all.some((a) => !a.isBufferAttribute || (a as unknown as THREE.InstancedBufferAttribute).isInstancedBufferAttribute || a.count !== n)) return;
  const w = all.map(words), size = 2 ** Math.ceil(Math.log2(n * 1.6)), table = new Int32Array(size).fill(-1), first = new Uint32Array(n), index = new Uint32Array(n);
  let made = 0;
  for (let i = 0; i < n; i++) {
    if (i % 12000 === 11999) await rest();
    let h = 2166136261;
    for (const [a, k] of w) for (let j = i * k; j < (i + 1) * k; j++) h = Math.imul(h ^ a[j]!, 16777619), (h ^= h >>> 15);
    for (let s = (h >>> 0) % size; ; s = (s + 1) % size) {
      const m = table[s]!;
      if (m < 0) {
        table[s] = made;
        first[made] = i;
        index[i] = made++;
        break;
      }
      const f = first[m]!;
      if (w.every(([a, k]) => { for (let j = 0; j < k; j++) if (a[f * k + j] !== a[i * k + j]) return false; return true; })) {
        index[i] = m;
        break;
      }
    }
  }
  const per = all.reduce((s, a) => s + a.itemSize * a.array.BYTES_PER_ELEMENT, 0);
  if (made * per + n * 4 > n * per * 0.92) return;
  for (const [q, name] of names.entries()) {
    await rest();
    const a = all[q]!, k = a.itemSize;
    // (Light by day, by night and its glow: half the bits are plenty for a color. A fourth number, unused, keeps them in step for the chip.)
    if (/^a(Day|Night|Glow)$/.test(name) && a.array instanceof Float32Array && k === 3) {
      const to = new Uint16Array(made * 4);
      for (let i = 0; i < made; i++) for (let j = 0; j < 3; j++) to[i * 4 + j] = THREE.DataUtils.toHalfFloat(Math.min(6e4, a.array[first[i]! * 3 + j]!));
      g.setAttribute(name, new THREE.Float16BufferAttribute(to, 4));
      continue;
    }
    const to = new (a.array.constructor as new (l: number) => typeof a.array)(made * k);
    for (let i = 0; i < made; i++) for (let j = 0; j < k; j++) to[i * k + j] = a.array[first[i]! * k + j]!;
    g.setAttribute(name, new THREE.BufferAttribute(to, k, a.normalized));
  }
  g.setIndex(new THREE.BufferAttribute(made < 65536 ? new Uint16Array(index) : index, 1));
}

/** Everything drawn under `root` that nothing changes later. */
export async function tighten(root: THREE.Object3D, rest: () => Promise<void> | void = () => undefined): Promise<void> {
  const seen = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if ((o as THREE.Mesh).isMesh && g && !g.attributes["skinIndex"]) seen.add(g);
  });
  for (const g of seen) await tight(g, rest);
}
