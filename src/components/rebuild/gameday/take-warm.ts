/**
 * Every kind of paint a takeover's picture is made of (take-marks.ts, take-show.ts, the see-through runner), and the lane a runner sees (lane-light.ts), ready before the snap. They used to be built in the very picture that first showed one: 152 ms on
 * a Mac in Safari's engine, right at the big moment. First the shaders, beside the picture; then each is drawn once, one a picture, as a triangle without any size: only then has the graphics chip really
 * finished with it. Kept as long as the stage: a paint nobody holds any more is thrown away and built again.
 */
import * as THREE from "three";
import { LaneLight } from "./lane-light";

/** One for each kind. Nothing can be seen of them. */
export function takePaints(): THREE.Group {
  const all = new THREE.Group(), g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Array(9).fill(0), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(6).fill(0), 2));
  const faded = g.clone().setAttribute("color", new THREE.Float32BufferAttribute(new Array(12).fill(1), 4));
  const seen = { transparent: true, depthWrite: false, depthTest: false };
  // Clods of turf.
  const clods = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ depthTest: false }), 1);
  clods.setColorAt(0, new THREE.Color(1, 1, 1));
  all.add(
    // Bands, rings, stars, walls; those that fade along themselves; the see-through man and the furrow.
    new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...seen, side: THREE.DoubleSide, toneMapped: false })),
    new THREE.Mesh(faded, new THREE.MeshBasicMaterial({ ...seen, side: THREE.DoubleSide, toneMapped: false, vertexColors: true })),
    new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...seen })),
    clods,
    new LaneLight().mesh,
  );
  for (const o of all.children) (o.visible = false), (o.frustumCulled = false);
  return all;
}

export class TakeWarm {
  readonly group = takePaints();
  private built = false;
  private at = 0;
  /** `into`: what the scene is drawn into first (built for the screen it would be built again). */
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, into: THREE.WebGLRenderTarget | null) {
    scene.add(this.group);
    const was = r.getRenderTarget();
    r.setRenderTarget(into);
    const ready = r.compileAsync(this.group, camera, scene);
    r.setRenderTarget(was);
    // (A phone that never says when a paint is built doesn't keep the rest waiting.)
    void Promise.race([ready, new Promise((ok) => setTimeout(ok, 1500))]).catch(() => undefined).then(() => (this.built = true));
  }
  get done(): boolean {
    return this.at > this.group.children.length;
  }
  /** Before each picture: the next one is drawn, the last one put away. */
  step(): void {
    if (!this.built || this.done) return;
    this.group.children.forEach((o, i) => (o.visible = i === this.at));
    this.at++;
  }
  dispose(): void {
    this.group.removeFromParent();
    for (const o of this.group.children as THREE.Mesh[]) o.geometry.dispose(), (o.material as THREE.Material).dispose(), (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose();
  }
}
