/**
 * City · fewer draws for the same picture. On a slow phone two thirds of a picture's work is starting draws, and next to nothing is moving people. So: everybody's
 * dark on the ground is one draw, and whoever is out of sight (walking, half the street is behind you) is neither moved nor drawn.
 */
import * as THREE from "three";
import { wholeAt } from "./ghost";

/** All the shadows made by `shadowOf` under this group, drawn at once. They stay where they are and can be moved and hidden as before: `sync` before each picture. */
export class Shades {
  private readonly all: THREE.Mesh[] = [];
  private readonly one: THREE.InstancedMesh | null = null;
  constructor(under: THREE.Object3D) {
    under.traverse((o) => void (o.userData["shade"] && this.all.push(o as THREE.Mesh)));
    const first = this.all[0];
    if (!first) return;
    this.one = new THREE.InstancedMesh(first.geometry, first.material, this.all.length);
    this.one.renderOrder = first.renderOrder;
    this.one.frustumCulled = false;
    this.one.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const m of this.all) m.layers.disableAll();
    under.add(this.one);
  }
  get many() {
    return this.all.length;
  }
  sync() {
    if (!this.one) return;
    let n = 0;
    for (const m of this.all) {
      let seen = true;
      for (let o: THREE.Object3D | null = m; o && o !== this.one.parent; o = o.parent) seen &&= o.visible;
      if (!seen) continue;
      m.updateWorldMatrix(false, false);
      // (Somebody who fades away takes it along.)
      const e = m.matrixWorld.elements, k = wholeAt(e[12]!, e[14]!);
      if (k <= 0) continue;
      this.one.setMatrixAt(n++, k < 1 ? both.copy(m.matrixWorld).scale(size.setScalar(k)) : m.matrixWorld);
    }
    this.one.count = n;
    this.one.instanceMatrix.needsUpdate = true;
  }
  gone() {
    this.one?.dispose();
  }
}

const size = new THREE.Vector3();
const look = new THREE.Frustum(), both = new THREE.Matrix4(), ball = new THREE.Sphere();
/** The way this camera looks, for `inSight`. Once a picture. */
export function looking(cam: THREE.PerspectiveCamera) {
  cam.updateMatrixWorld();
  look.setFromProjectionMatrix(both.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
}
/** A walker's steps, spared when he is far off: past 40 feet his limbs move every third picture. (Where he is moves every picture.) */
export function spared(step: (dt: number, speed: number) => void) {
  let [owed, n] = [0, 0];
  return (dt: number, speed: number, far: number) => {
    owed += dt;
    if (++n < (far > 40 ? 3 : 1)) return;
    step(owed, speed);
    [owed, n] = [0, 0];
  };
}
/** Could any of somebody who stands there be seen? `wide`: how far whatever belongs to him reaches (feet). With room to spare: the camera turns before the next look. */
export const inSight = (at: THREE.Vector3, cam: THREE.PerspectiveCamera, wide = 5): boolean => {
  ball.center.set(at.x, at.y + 3, at.z);
  ball.radius = wide + 1.5 + 0.08 * ball.center.distanceTo(cam.position);
  return look.intersectsSphere(ball);
};
