/**
 * City · the plain ones wear their new head only near (figures.ts). Both heads are in the one shape; which of them is drawn is a matter of
 * which corners are listed, so it stays one draw, and whoever is far costs exactly what they cost before. Within NEAR feet of the eye a head
 * changes to the new one, and back only past FAR, so that nobody flips to and fro, and nobody near is ever changed back.
 */
import * as THREE from "three";

export const [NEAR, FAR] = [45, 52];
/** Both heads' (0), the near one's (1), the far one's (2). */
export type Side = 0 | 1 | 2;

/** Lists in `into` the corners to draw: `all` is every corner, `heads` whose each is (who * 4 + side). Returns how many. */
export function listed(all: ArrayLike<number>, heads: ArrayLike<number>, near: readonly boolean[], into: Uint32Array): number {
  let n = 0;
  for (let k = 0; k < all.length; k++) {
    const side = heads[k]! % 4;
    if (!side || (side === 1) === !!near[heads[k]! >> 2]) into[n++] = all[k]!;
  }
  return n;
}
/** Who is near now: `near` as it was, changed in place. True if anybody changed. */
export function who(near: boolean[], far: readonly number[]): boolean {
  let changed = false;
  for (let i = 0; i < near.length; i++) {
    const is = far[i]! < (near[i] ? FAR : NEAR);
    if (is !== near[i]) (near[i] = is), (changed = true);
  }
  return changed;
}

/** Sets `mesh` up with everybody's far head; the answer is to be called with the eye before a picture. */
export function headSwap(mesh: THREE.Mesh, at: readonly THREE.Vector4[], body: readonly THREE.Vector4[]): (camera: THREE.Camera, moves: boolean) => void {
  const g = mesh.geometry, heads = g.userData["heads"] as number[] | undefined;
  if (!heads || !g.index) return () => {};
  const all = Uint32Array.from(g.index.array), into = new Uint32Array(all.length);
  const near = at.map(() => false), far = at.map(() => 0), p = new THREE.Vector3(), eye = new THREE.Vector3();
  const index = new THREE.BufferAttribute(into, 1).setUsage(THREE.DynamicDrawUsage);
  const list = () => {
    g.setDrawRange(0, listed(all, heads, near, into));
    index.needsUpdate = true;
  };
  g.setIndex(index);
  list();
  return (camera) => {
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    eye.setFromMatrixPosition(camera.matrixWorld);
    // (Each from his own numbers: where he stands, and how high; a head is some five of his feet up.)
    at.forEach((a, i) => (far[i] = p.set(a.x, body[i]!.z + 5 * body[i]!.y, a.y).applyMatrix4(mesh.matrixWorld).distanceTo(eye)));
    if (who(near, far)) list();
  };
}
