/**
 * City · light that falls between the houses: where the low sun gets through a gap and lands on the road, one sees its way through the air. Where that is, the street works out by
 * itself, from the very houses its shadows come from (`lanes`, pure). A few soft sheets that lie along the sun, all in one draw; gone after dark, under a gray sky, and with the lamps'
 * cones on a slow phone (pace.ts).
 */
import * as THREE from "three";
import type { Keep } from "@/components/park/courts/kit";
import { AIRU, airy } from "./air";

export interface Lane {
  x: number;
  z: number;
  /** How wide the light lies along the street (feet). */
  wide: number;
}
/** Where sun lies on the road between two shades: `lit` says it for one spot of ground. Walked down the street in steps; the widest gaps first, never two close together. */
export function lanes(lit: (x: number, z: number) => boolean, from: number, to: number, xs: readonly number[] = [-7, 0, 7], most = 4): Lane[] {
  const found: Lane[] = [], step = 2;
  for (const x of xs) {
    let since: number | null = null, shade = false;
    for (let z = from; z >= to; z -= step) {
      if (lit(x, z)) {
        if (shade && since === null) since = z;
        continue;
      }
      if (since !== null) {
        const wide = since - z;
        // (A gap: not a chink between two poles, and not open sun.)
        if (wide >= 6 && wide <= 44) found.push({ x, z: (since + z) / 2, wide });
      }
      since = null;
      shade = true;
    }
  }
  const out: Lane[] = [];
  for (const l of found.sort((a, b) => b.wide - a.wide || b.z - a.z)) if (out.length < most && out.every((o) => Math.abs(o.z - l.z) > (o.wide + l.wide) / 2 + 6)) out.push(l);
  return out;
}

/** The sheets themselves: three to a lane, one behind the other, each soft at its edges, strongest half way up. */
export function shafts(list: readonly Lane[], sun: THREE.Vector3, keep: Keep): THREE.Mesh | null {
  if (!list.length) return null;
  const [pos, uv] = [[] as number[], [] as number[]], across = new THREE.Vector3(-sun.z, 0, sun.x).normalize(), up = sun.clone().normalize(), v = new THREE.Vector3();
  for (const l of list) {
    const wide = Math.max(5, l.wide * Math.abs(across.z) * 1.1), long = 34 / Math.max(0.2, up.y);
    for (const [k, off] of [-0.3, 0, 0.3].entries()) {
      const mid = [l.x + sun.x * off * 8, l.z + off * l.wide] as const, w = wide * (0.42 + 0.12 * ((k * 2) % 3));
      const at = (s: number, h: number) => (v.set(mid[0], 0.2, mid[1]).addScaledVector(across, s * w * 0.5).addScaledVector(up, h * long), [v.x, v.y, v.z]);
      for (const [s, h] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as const) pos.push(...at(s, h)), uv.push(s, h);
    }
  }
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { ...AIRU },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      // (Nothing right before the eye: he walks through them.)
      fragmentShader: `uniform float uAir; uniform vec3 uAirWarm; varying vec2 vUv; varying vec3 vW;
      void main() {
        float side = 1.0 - vUv.x * vUv.x;
        float k = side * side * smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y)) * smoothstep(10.0, 34.0, distance(vW, cameraPosition));
        gl_FragColor = vec4(uAirWarm * k * uAir * 0.11, 1.0);
      }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  airy.add(mesh);
  keep({ dispose: () => void airy.delete(mesh) });
  return mesh;
}
