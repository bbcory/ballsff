/**
 * A takeover's picture (take-show.ts, stage3d.ts `moments`) is there the moment it is needed: its paint is built beside the game while he waits for the snap, then every piece is drawn once where nobody
 * sees it, a few a frame. Built at its moment it cost one long picture on a slow graphics chip, right when something happens. If the moment comes sooner, it is as it was: built then. Picture only.
 */
import * as THREE from "three";

/** Pieces drawn ahead in one picture of the game. */
export const PIECES = 2;

export class TakeReady {
  /** Every piece that has been seen to, by its shape and its paint. */
  private had = new WeakMap<THREE.BufferGeometry, WeakSet<THREE.Material>>();
  private wait: THREE.Mesh[] = [];
  private on: { mesh: THREE.Mesh; mat: THREE.Material; was: number }[] = [];
  private built = false;
  constructor(
    private scene: THREE.Scene,
    /** Builds the paints of these beside the game; done when they are. */
    private build: (these: THREE.Object3D) => Promise<unknown>,
  ) {}

  /** These will be needed soon. Asking again for the same costs nothing. */
  ask(roots: readonly THREE.Object3D[]) {
    const fresh: THREE.Mesh[] = [];
    for (const root of roots) root.traverse((o) => {
      const m = o as THREE.Mesh, mat = m.material as THREE.Material | undefined;
      if (!m.isMesh || !mat || Array.isArray(mat)) return;
      const of = this.had.get(m.geometry) ?? new WeakSet<THREE.Material>();
      if (of.has(mat)) return;
      this.had.set(m.geometry, of.add(mat));
      // (Its own small stand-in: the piece itself stays hidden and where it is.)
      const twin = new THREE.Mesh(m.geometry, mat);
      twin.scale.setScalar(1e-4);
      twin.frustumCulled = false;
      fresh.push(twin);
    });
    if (!fresh.length) return;
    const group = new THREE.Group();
    group.add(...fresh);
    this.built = false;
    const go = () => {
      this.wait.push(...fresh);
      this.built = true;
    };
    void this.build(group).then(go, go);
  }

  /** Once a picture, before it is drawn. `calm` = nothing is going on (before the snap): only then. */
  step(calm: boolean) {
    for (const x of this.on) (x.mesh.removeFromParent(), (x.mat.opacity = x.was));
    this.on = [];
    if (!calm || !this.built) return;
    for (const mesh of this.wait.splice(0, PIECES)) {
      const mat = mesh.material as THREE.Material;
      // (Two pieces of one paint: what it was is what the first of them found.)
      this.on.push({ mesh, mat, was: this.on.find((x) => x.mat === mat)?.was ?? mat.opacity });
      mat.opacity = 0;
      this.scene.add(mesh);
    }
  }
  get left() {
    return this.wait.length + this.on.length;
  }
  dispose() {
    this.step(false);
    this.wait = [];
  }
}
