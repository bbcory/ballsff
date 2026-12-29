/**
 * City · a figure's lists and the joining of its corners, without the rubbish: one set of numbers used again for every figure, and three.js's
 * mergeVertices done without a word of text for each corner (that was 900 MB of the page's memory a crossing). The same result to the digit.
 */
import * as THREE from "three";

/** A list of numbers that keeps its room when it is emptied. */
export class Nums {
  a = new Float64Array(3072);
  length = 0;
  private room(n: number) {
    if (this.length + n <= this.a.length) return;
    const more = new Float64Array(Math.max(this.a.length * 2, this.length + n));
    more.set(this.a);
    this.a = more;
  }
  push(x: number) {
    this.room(1);
    this.a[this.length++] = x;
  }
  push3(x: number, y: number, z: number) {
    this.room(3);
    this.a[this.length++] = x, this.a[this.length++] = y, this.a[this.length++] = z;
  }
  /** As floats, in a list of its own. */
  floats(): Float32Array {
    return new Float32Array(this.a.subarray(0, this.length));
  }
}

let slots = new Int32Array(4096), first = new Int32Array(2048), keys = new Float64Array(2048 * 12);

/** `list`: the attributes of an unindexed shape, in their order. The answer is mergeVertices(loose, tolerance)'s. */
export function weld(list: readonly (readonly [string, Float32Array, number])[], count: number, tolerance: number): THREE.BufferGeometry {
  const t = Math.max(tolerance, Number.EPSILON), times = Math.pow(10, Math.log10(1 / t)), add = t * 0.5 * times;
  const wide = list.reduce((n, [, , size]) => n + size, 0);
  let room = 4096;
  while (room < count * 2) room *= 2;
  if (slots.length < room) slots = new Int32Array(room);
  if (first.length < count) first = new Int32Array(count * 2);
  if (keys.length < (count + 1) * wide) keys = new Float64Array((count + 1) * wide * 2);
  slots.fill(0, 0, room);
  const index = new Array<number>(count);
  let made = 0;
  for (let i = 0; i < count; i++) {
    // (The corner's numbers, cut off where three.js cuts them off, laid where the next new one would go.)
    const base = made * wide;
    let k = base, h = 0;
    for (const [, a, size] of list)
      for (let j = 0; j < size; j++) {
        const v = Math.trunc(a[i * size + j]! * times + add);
        keys[k++] = v;
        h = Math.imul(h ^ v, 0x01000193);
      }
    let at = (h ^ (h >>> 15)) & (room - 1);
    for (;;) {
      const had = slots[at]! - 1;
      if (had < 0) {
        slots[at] = made + 1;
        first[made] = i;
        index[i] = made++;
        break;
      }
      let same = true;
      for (let j = 0; j < wide && same; j++) same = Object.is(keys[had * wide + j], keys[base + j]) || keys[had * wide + j] === keys[base + j];
      if (same) {
        index[i] = had;
        break;
      }
      at = (at + 1) & (room - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, size] of list) {
    const out = new Float32Array(made * size);
    for (let n = 0; n < made; n++) for (let j = 0, from = first[n]! * size; j < size; j++) out[n * size + j] = a[from + j]!;
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  g.setIndex(index);
  return g;
}
