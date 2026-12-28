// People never move the camera: whoever stands between it and him thins away (a fine weave of holes) and is whole again behind him.
import { softly } from "./soft";
import * as THREE from "three";

/** Where the middle of him is (x, y, z), and whether it counts (w). One for all the people's paint. */
export const GHOST = { value: new THREE.Vector4(0, 0, 0, 0) };
export const ghostAt = (x: number, y: number, z: number): void => void GHOST.value.set(x, y + 3.2, z, 1);
export const ghostOff = (): void => void (GHOST.value.w = 0);

export const GHOST_HEAD = "uniform vec4 uGhost;";
/** Nearer the camera than this (feet) is gone altogether, wherever it is in the picture: somebody right beside it filled a quarter of the screen. */
export const BESIDE = 5.5;
/** `q`: the point being painted, as the camera sees it. Right beside the camera: gone. Two feet or more nearer than him, and over him in the picture: thinned. */
export const ghostBody = (q: string, /** For a person: his middle, so that he goes or stays whole (judged point by point, one who stood across the line was cut through). */ who = q): string => `
    if (uGhost.w > 0.5) {
      vec3 gq = ${q}; vec3 gh = (viewMatrix * vec4(uGhost.xyz, 1.0)).xyz;
      if (length(${who}) < ${BESIDE.toFixed(1)}) discard;
      if (-gq.z < -gh.z - 2.0) {
        vec2 off = abs(gq.xy * (gh.z / gq.z) - gh.xy);
        float over = (1.0 - smoothstep(1.7, 2.8, off.x)) * (1.0 - smoothstep(3.6, 4.8, off.y)) * smoothstep(2.0, 3.0, -gh.z + gq.z);
        // (Quickly and wholly gone, holes at the rim only: what was left of somebody was a sprinkle of dots over him.)
        if (smoothstep(0.1, 0.3, over) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
      }
    }`;

const done = new WeakSet<THREE.Material>();
/** A body of the full kind (standard paint) thins too. Never his own. */
export function ghostly(root: THREE.Object3D): void {
  // (Whoever is made for a street stands in its light too, dark corners and all: soft.ts.)
  softly(root);
  root.traverse((o) => {
    for (const mat of [(o as THREE.Mesh).material].flat()) {
      if (!(mat instanceof THREE.MeshStandardMaterial) || done.has(mat)) continue;
      done.add(mat);
      const [was, key] = [mat.onBeforeCompile, mat.customProgramCacheKey()];
      mat.onBeforeCompile = function (sh, r) {
        was.call(this, sh, r);
        sh.uniforms["uGhost"] = GHOST;
        sh.vertexShader = "varying vec3 vMid;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n  vMid = (viewMatrix * vec4(modelMatrix[3].xyz + vec3(0.0, 3.2, 0.0), 1.0)).xyz;");
        sh.fragmentShader = GHOST_HEAD + "\nvarying vec3 vMid;\n" + sh.fragmentShader.replace("void main() {", "void main() {" + ghostBody("-vViewPosition", "vMid"));
      };
      mat.customProgramCacheKey = () => key + "ghost";
      mat.needsUpdate = true;
    }
  });
}
