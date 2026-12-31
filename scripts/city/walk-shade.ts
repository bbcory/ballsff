/**
 * City · trial (try=shadow): a soft dark oval under whoever walks. The standers have their dark painted into the ground; a walker had none and slid
 * over the road like a sticker. One draw of two triangles each, no picture: the softness is worked out in the shader. Fainter after dark.
 */
import * as THREE from "three";
import type { Keep } from "@/components/park/courts/kit";
import type { Under } from "./rain";
import { wholeAt } from "./ghost";

/** How dark it is right at the feet, by day and in full night. */
export const [BY_DAY, BY_NIGHT] = [0.42, 0.2] as const;
/** Across and along, feet, of one of full size. */
export const [WIDE, LONG] = [2.1, 1.7] as const;

export class WalkShade {
  readonly mesh: THREE.InstancedMesh;
  private readonly much: THREE.InstancedBufferAttribute;
  private readonly o = new THREE.Object3D();
  constructor(readonly max: number, keep: Keep, n: { value: number }) {
    const g = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    g.setAttribute("aMuch", (this.much = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1)));
    const m = keep(
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        uniforms: { n },
        vertexShader: `attribute float aMuch; varying vec2 vAt; varying float vMuch;
        void main() { vAt = position.xz * 2.0; vMuch = aMuch; vec4 q = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          q = instanceMatrix * q;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * q; }`,
        fragmentShader: `uniform float n; varying vec2 vAt; varying float vMuch;
        void main() { float a = (1.0 - smoothstep(0.15, 1.0, length(vAt))) * vMuch * mix(${BY_DAY.toFixed(2)}, ${BY_NIGHT.toFixed(2)}, n); gl_FragColor = vec4(0.04, 0.05, 0.11, a); }`,
      }),
    );
    this.mesh = new THREE.InstancedMesh(g, m, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    keep({ dispose: () => this.mesh.dispose() });
  }
  /** Once a picture. */
  tick(all: readonly Under[]): void {
    let n = 0;
    for (const u of all.slice(0, this.max)) {
      if (u.away) continue;
      this.o.position.set(u.x, u.y + 0.04, u.z);
      this.o.rotation.y = u.turn;
      this.o.scale.set(WIDE * u.size, 1, LONG * u.size);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(n, this.o.matrix);
      this.much.setX(n++, wholeAt(u.x, u.z));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = this.much.needsUpdate = true;
  }
}
