/**
 * City · a rounded body drawn through a few slices along z, as a car's is: each slice says how wide it is on either side, where its foot is and
 * where its top. Between them the skin is smooth. Open underneath, closed at both ends. Feet.
 */
import * as THREE from "three";

export type Slice = readonly [z: number, half: number, foot: number, top: number];
/** `round`: 1 a half circle, near 0 a box. `lean`: how much narrower it is at the top (a share). */
export function loft(slices: readonly Slice[], round = 0.42, across = 10, lean = 0): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = [], n = across + 1;
  for (const [z, half, foot, top] of slices)
    for (let i = 0; i < n; i++) {
      const t = (Math.PI * i) / across;
      const [c, s] = [Math.cos(t), Math.max(0, Math.sin(t))], up = Math.pow(s, round);
      pos.push(-Math.sign(c) * Math.pow(Math.abs(c), round) * half * (1 - lean * up), foot + (top - foot) * up, z);
    }
  for (let j = 0; j + 1 < slices.length; j++) for (let i = 0; i < across; i++) {
    const [p, q] = [j * n + i, (j + 1) * n + i];
    ix.push(p, q, p + 1, p + 1, q, q + 1);
  }
  // The two ends, each a fan about its middle.
  for (const [j, flip] of [[0, false], [slices.length - 1, true]] as const) {
    const [z, , foot, top] = slices[j]!, m = pos.length / 3;
    pos.push(0, foot + (top - foot) * 0.45, z);
    for (let i = 0; i < across; i++) flip ? ix.push(m, j * n + i + 1, j * n + i) : ix.push(m, j * n + i, j * n + i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
