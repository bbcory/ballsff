/**
 * Park · fields — a chain-link fence down both sidelines that rings where it is hit (the Roof uses this; the Lot still
 * has its own copy of the same thing in lot.ts). One draw. Close to the lens it is not drawn.
 */
import * as THREE from "three";
import { canvas, Sheet, type Keep } from "../courts/kit";

export function linkFence(
  g: THREE.Group,
  keep: Keep,
  t: { value: number },
  o: {
    x: number;
    za: number;
    zb: number;
    high: number;
    lite: boolean;
    ink: string;
    /** The link's color at a spot down one side (s = -1 | 1). */
    tone(s: number, z: number): THREE.Color;
  },
) {
  const shake = { uShake: { value: 0 }, uHit: { value: new THREE.Vector2(0, 0) }, uT: t };
  const [lc, l] = canvas(128, 128);
  l.strokeStyle = o.ink;
  l.lineWidth = 9;
  l.lineCap = "round";
  l.beginPath();
  for (const [a, b, d, e] of [
    [-10, 54, 54, -10],
    [-10, 118, 118, -10],
    [10, 138, 138, 10],
    [74, 138, 138, 74],
    [-10, 74, 54, 138],
    [-10, 10, 118, 138],
    [10, -10, 138, 118],
    [74, -10, 138, 54],
  ] as const) {
    l.moveTo(a, b);
    l.lineTo(d, e);
  }
  l.stroke();
  const lt = keep(new THREE.CanvasTexture(lc));
  lt.colorSpace = THREE.SRGBColorSpace;
  lt.wrapS = lt.wrapT = THREE.RepeatWrapping;
  lt.anisotropy = o.lite ? 2 : 4;
  const link = new Sheet();
  const n = Math.ceil((o.za - o.zb) / 6);
  const H3 = (o.high - 0.5) / 3;
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const [p, q] = [o.za + ((o.zb - o.za) * i) / n, o.za + ((o.zb - o.za) * (i + 1)) / n];
      const tone = o.tone(s, (p + q) / 2);
      for (let r = 0; r < 3; r++)
        link.put(
          [s * o.x, 0.5 + r * H3, s > 0 ? q : p],
          [s * o.x, 0.5 + r * H3, s > 0 ? p : q],
          H3,
          [(o.za - p) / 1.5, (r * H3) / 1.5, (o.za - q) / 1.5, ((r + 1) * H3) / 1.5],
          tone.clone().multiplyScalar(0.8 + r * 0.067),
          tone.clone().multiplyScalar(0.867 + r * 0.067),
        );
    }
  const lm = keep(
    new THREE.MeshBasicMaterial({
      map: lt,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  lm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shake);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vNear; uniform float uShake; uniform vec2 uHit; uniform float uT;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          float d = distance(position.xz, uHit);
          float ring = uShake * exp(-d * 0.03) * smoothstep(0.5, 5.0, position.y) * (1.0 - 0.5 * smoothstep(8.0, 12.0, position.y));
          // (Out and back across the line, and a shiver along it, so it shows from in front as well as from the end.)
          transformed.x += ring * sin(uT * 34.0 - d * 0.8) * 1.5;
          transformed.z += ring * sin(uT * 41.0 - d * 1.3) * 0.5;
        }`,
      )
      .replace("#include <project_vertex>", "#include <project_vertex>\nvNear = -mvPosition.z;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vNear;")
      .replace(
        "#include <opaque_fragment>",
        "diffuseColor.a *= smoothstep(2.5, 9.0, vNear);\n#include <opaque_fragment>",
      );
  };
  lm.customProgramCacheKey = () => "park-link-fence";
  const mesh = new THREE.Mesh(keep(link.build()), lm);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  g.add(mesh);
  return shake;
}
