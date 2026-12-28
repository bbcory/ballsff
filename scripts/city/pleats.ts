import * as THREE from "three";

/**
 * City · a round wall folded like a fan (the arena's and the stadium's bowls): one fold turns to the sun, the next away from it. They stand at the ends of their streets against the light,
 * and a smooth bowl there is one flat sheet of shade. Two triangles a side; it goes into the street's one draw.
 */
export interface Bowl { x: number; z: number; /** How much shallower than wide it is. */ flat: number }
export function pleats(b: Bowl, from: number, to: number, folds: number, [y0, y1]: readonly [number, number], [r0, r1]: readonly [number, number], deep: number): THREE.BufferGeometry {
  const pos: number[] = [], at = (a: number, r: number, y: number) => [b.x + Math.sin(a) * r, y, b.z + Math.cos(a) * r * b.flat] as const, n = folds * 2;
  for (let i = 0; i < n; i++) {
    const [a, c] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n], [p, q] = i % 2 ? [deep, 0] : [0, deep];
    const [A, B, C, D] = [at(a, r0 + p, y0), at(c, r0 + q, y0), at(c, r1 + q, y1), at(a, r1 + p, y1)];
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}
/** By day: which way a fold looks decides its color. (The street's own sun does the rest, sun.ts.) */
export const folded = (sunny: THREE.Color, shady: THREE.Color, foot = 0.8, y0 = 0, tall = 1) => (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color): void => {
  const k = Math.min(1, Math.max(0, n.x * 1.6 + 0.5));
  out.copy(shady).lerp(sunny, k * k * (3 - 2 * k)).multiplyScalar(foot + (1 - foot) * Math.min(1, Math.max(0, (p.y - y0) / tall)));
};
/** After dark: lit from its foot up, as on an evening when something is on. */
export const uplit = (c: THREE.Color, y0: number, tall: number) => (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color): void => {
  const up = Math.min(1, Math.max(0, (p.y - y0) / tall));
  out.copy(c).multiplyScalar((1 - 0.72 * up) * (n.x > 0 ? 1 : 0.62));
};
