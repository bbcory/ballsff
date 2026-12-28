/**
 * City · Lou under the lamp at his own counter: he is the first one everybody talks to, so his face is the brightest thing in the stand,
 * by day and after dark. No light is added to the scene (that would cost every picture): his own paint gives back more, warm, and most of
 * all his skin.
 */
import * as THREE from "three";

export function warmFace(root: THREE.Object3D, night: boolean): void {
  const [skin, rest] = night ? [0.62, 0.3] : [0.5, 0.22];
  root.traverse((o) => {
    for (const m of [(o as THREE.Mesh).material].flat() as (THREE.MeshStandardMaterial | undefined)[]) {
      if (!m || m.userData["lamp"]) continue;
      m.userData["lamp"] = true;
      const [was, key] = [m.onBeforeCompile.bind(m), m.customProgramCacheKey()];
      m.onBeforeCompile = (sh, r) => {
        was(sh, r);
        // (A painted body says which of it is skin; anything else he has on takes the lesser light.)
        const much = sh.fragmentShader.includes("isSkin") ? `mix( ${rest.toFixed(2)}, ${skin.toFixed(2)}, step( 0.5, isSkin ) )` : rest.toFixed(2);
        sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", `outgoingLight += diffuseColor.rgb * vec3( 1.0, 0.74, 0.44 ) * ${much};\n#include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => `${key}+lamp${night ? "n" : "d"}`;
    }
  });
}
