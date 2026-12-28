/**
 * In the games the two or three curly heads nearest the camera wear small round curls; everybody else keeps the bigger ones, which from
 * across the floor look the same and cost a sixth. Both sets are built with the man; only which of the two is drawn changes, from one
 * picture to the next.
 */
import * as THREE from "three";

/** At most this many at once. */
export const NEAR_CURLS = 3;
/** And only while he stands at least this tall in the picture (a share of its height): smaller, nobody could tell. */
export const TALL = 0.2;

export interface Head {
  tall: number;
  close: boolean;
  seen: number;
}

/** Who gets the small ones in the next picture: the biggest in the last one. Who has them now keeps them until another is clearly bigger. */
export function choose(heads: Head[]): void {
  const rank = (h: Head) => h.tall * (h.close ? 1.15 : 1);
  [...heads].sort((a, b) => rank(b) - rank(a)).forEach((h, i) => (h.close = i < NEAR_CURLS && h.tall >= TALL));
}

const floors = new WeakMap<THREE.WebGLRenderer, { frame: number; last: number; heads: Head[] }>();

/** Watches `mesh` and hands it `fine` while he is one of the near ones. */
export function nearCurls(mesh: THREE.Mesh, coarse: THREE.BufferGeometry, fine: THREE.BufferGeometry): void {
  const head: Head = { tall: 0, close: false, seen: -1 };
  const was = mesh.onBeforeRender.bind(mesh);
  const at = new THREE.Vector3();
  const eye = new THREE.Vector3();
  mesh.onBeforeRender = (...args) => {
    was(...args);
    const [r, , camera] = args as unknown as [THREE.WebGLRenderer, THREE.Scene, THREE.PerspectiveCamera];
    const frame = r.info.render.frame;
    let floor = floors.get(r);
    if (!floor) floors.set(r, (floor = { frame, last: -1, heads: [] }));
    if (frame !== floor.frame) {
      choose(floor.heads);
      [floor.last, floor.frame, floor.heads] = [floor.frame, frame, []];
    }
    // (One who was out of the picture starts over.)
    if (head.seen !== floor.last && head.seen !== frame) head.close = false;
    head.seen = frame;
    const high = at.setFromMatrixColumn(mesh.matrixWorld, 1).length() * 6.5;
    const far = at.setFromMatrixPosition(mesh.matrixWorld).distanceTo(eye.setFromMatrixPosition(camera.matrixWorld));
    head.tall = (high * camera.projectionMatrix.elements[5]!) / (2 * Math.max(far, 0.01));
    floor.heads.push(head);
    mesh.geometry = head.close ? fine : coarse;
  };
}
