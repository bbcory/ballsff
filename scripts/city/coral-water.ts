/**
 * City · the bay at the end of Coral Street. The street looks straight at the moon and the arena, so the open sea's light (corner-ground.ts `sea`) turned the
 * whole water white after dark. Here the water stays navy, and each light over it lies on it as one long broken streak toward whoever looks. By day bands of
 * swell, clear teal near and blue far. One plane, one draw, as the sea it stands in for.
 */
import * as THREE from "three";
import type { Keep } from "@/components/park/courts/kit";
import { SEA_TILT } from "./corner-ground";

export interface Streak {
  /** Where the light is (x, z), how wide its streak is (radians, as one sees it), its color. */
  at: [number, number];
  wide: number;
  c: THREE.Color;
}
export const STREAKS = 7;

export function bay(o: { n: { value: number }; t: { value: number }; sun: THREE.Vector3; sunC: THREE.Color; streaks: Streak[]; tint?: { value: THREE.Vector3 } }, keep: Keep): THREE.Mesh {
  const g = keep(new THREE.PlaneGeometry(9000, 5200, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -2600));
  const s = Array.from({ length: STREAKS }, (_, i) => o.streaks[i] ?? { at: [0, -1e6] as [number, number], wide: 0.001, c: new THREE.Color(0, 0, 0) });
  const m = keep(
    new THREE.ShaderMaterial({
      uniforms: { n: o.n, t: o.t, sun: { value: o.sun }, sunC: { value: o.sunC }, tint: o.tint ?? { value: new THREE.Vector3(1, 1, 1) }, sA: { value: s.map((x) => new THREE.Vector3(x.at[0], x.at[1], x.wide)) }, sC: { value: s.map((x) => x.c) } },
      vertexShader: `varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform float n; uniform float t; uniform vec3 sun; uniform vec3 sunC; uniform vec3 tint; uniform vec3 sA[${STREAKS}]; uniform vec3 sC[${STREAKS}];
      varying vec3 vW;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        vec2 to = vW.xz - cameraPosition.xz;
        float d = length(to), far = 1.0 - exp(-d * 0.0011);
        // Swell: long low bands across, the wider the nearer; seen from low down they are what tells one it is water. (By the log of the distance: as many of them far out as near.)
        float row = log(d) * 26.0;
        float swell = vn(vec2(vW.x * 0.012 + t * 0.05, row + t * 0.22)) * 0.6 + vn(vec2(vW.x * 0.045 - t * 0.09, row * 2.3 + t * 0.4)) * 0.4;
        vec3 day = mix(vec3(0.03, 0.3, 0.36), vec3(0.16, 0.42, 0.62), far) * (0.78 + 0.5 * swell);
        // The low sun on it: a path of glints under it, and a few all over.
        float under = dot(normalize(to), normalize(sun.xz));
        day += sunC * (pow(max(under, 0.0), 40.0) * 0.1 + 0.02) * smoothstep(0.62, 0.86, swell);
        vec3 night = mix(vec3(0.008, 0.018, 0.045), vec3(0.016, 0.03, 0.07), far) * (0.7 + 0.6 * swell);
        // Every light over the water: one streak from under it toward the eye, broken by the swell, a little torn at its sides.
        for (int i = 0; i < ${STREAKS}; i++) {
          vec2 l = sA[i].xy - cameraPosition.xz;
          float a = atan(to.x, -to.y) - atan(l.x, -l.y) + (swell - 0.5) * sA[i].z * 1.6;
          float k = exp(-a * a / (sA[i].z * sA[i].z)) * step(d, length(l)) * smoothstep(0.42, 0.66, swell) * mix(0.35, 1.0, far);
          night += sC[i] * k;
        }
        gl_FragColor = vec4(mix(day * tint, night, n), 1.0);
      }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(0, -3, -214);
  mesh.rotation.x = SEA_TILT;
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return mesh;
}
