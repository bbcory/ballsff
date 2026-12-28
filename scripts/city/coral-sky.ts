/**
 * City · the sky over Coral Street. By day blue with a few big clouds that have an edge, a lit side and a cool belly; after dark deep navy, a little lighter
 * only right at the horizon, the clouds hardly there. The clouds are one small picture of how thick they are, worked out once; the edge is cut from it as it
 * is drawn, so it stays crisp at any size. One ball, one draw, drawn after everything solid (it only fills what is left).
 */
import * as THREE from "three";
import type { Keep } from "@/components/park/courts/kit";
import { LIVING } from "./living";

const [CW, CH] = [384, 96];
/** How thick the clouds are, all round and up: goes round without a seam. Always the same ones. */
export function cloudMap(w = CW, h = CH): Uint8Array<ArrayBuffer> {
  const hash = (x: number, y: number, k: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x: number, y: number, round: number, k: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)], [f, g] = [x - i, y - j], [a, b] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
    const at = (u: number, v: number) => hash(((u % round) + round) % round, v, k);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [x / w, y / h];
      let s = 0;
      for (let o = 0, k = 0.52; o < 4; o++, k *= 0.5) s += k * noise(u * 14 * 2 ** o, v * 3.2 * 2 ** o + 5, 14 * 2 ** o, o);
      // (None right on the horizon, fewer straight up: a belt of them over the bay.)
      const belt = Math.min(1, v / 0.12) * (1 - 0.55 * v);
      out[y * w + x] = Math.round(255 * Math.min(1, s * belt * 1.12));
    }
  return out;
}

export interface SkyLook {
  low: THREE.Color;
  mid: THREE.Color;
  high: THREE.Color;
  orb: [number, number, number];
  orbC: THREE.Color;
  /** The clouds' lit side and their belly; how much of the sky they take (0 to 1). */
  lit: THREE.Color;
  belly: THREE.Color;
  much: number;
}

/** `o` is kept: whoever goes through the day moves its colors and `orb` (town-day.ts) and the sky follows. `disc`: the sun or moon itself (0 = none), and how big (its cosine). */
export function coralSky(o: SkyLook, t: { value: number }, keep: Keep, disc: { value: number } = { value: 0 }, big: { value: number } = { value: 0.99985 }): THREE.Mesh {
  const orb = new THREE.Vector3(...o.orb).normalize();
  const map = keep(new THREE.DataTexture(cloudMap(), CW, CH, THREE.RedFormat));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.MirroredRepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  const m = keep(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { t, living: { value: LIVING }, map: { value: map }, low: { value: o.low }, mid: { value: o.mid }, high: { value: o.high }, orb: { value: orb }, disc, big, orbC: { value: o.orbC }, lit: { value: o.lit }, belly: { value: o.belly }, much: { get value() { return o.much; } } },
      vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform float t; uniform float living; uniform sampler2D map; uniform vec3 low; uniform vec3 mid; uniform vec3 high; uniform vec3 orb; uniform float disc; uniform float big; uniform vec3 orbC; uniform vec3 lit; uniform vec3 belly; uniform float much; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0);
        vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.17, y)), high, smoothstep(0.1, 0.62, y));
        float a = max(dot(d, orb), 0.0);
        c += orbC * (pow(a, 90.0) * 0.4 + pow(a, 12.0) * 0.1);
        // (Seam on the side one never looks at from the street: behind.)
        vec2 q = vec2(atan(d.x, -d.z) / 6.2831853 + t * (0.00006 + living * 0.00036), y / 0.62);
        // (The same picture again, much finer, frays the edge into puffs.)
        float puff = (texture2DLodEXT(map, q * vec2(5.0, 3.0) + vec2(0.37, 0.21), 0.0).r - 0.45) * 0.2;
        float k = texture2DLodEXT(map, q, 0.0).r + puff, up = texture2DLodEXT(map, q + vec2(sign(orb.x) * 0.006, 0.06), 0.0).r;
        float cut = 1.0 - much, in_ = smoothstep(cut, cut + 0.02, k) * smoothstep(0.03, 0.08, y) * (1.0 - smoothstep(0.75, 0.98, q.y));
        // Its lit side is the one with less cloud between it and the sun.
        c = mix(c, mix(belly, lit, smoothstep(-0.08, 0.1, k - up)) + orbC * pow(a, 12.0) * 0.12, in_ * 0.94);
        c += vec3(1.0, 0.98, 0.94) * disc * smoothstep(big, 1.0 - (1.0 - big) * 0.9, dot(d, orb)) * (1.0 - in_ * 0.85);
        // (Living: a few birds over the bay, wheeling slowly, each beating its own time.)
        float az = atan(d.x, -d.z);
        if (living > 0.5 && y > 0.05 && y < 0.42 && abs(az) < 0.5) {
          float bird = 0.0;
          for (int i = 0; i < 6; i++) {
            float f = float(i);
            vec2 at = vec2(0.22 * sin(t * 0.05 + f * 0.33) + f * 0.03 - 0.08, 0.2 + 0.04 * sin(t * 0.08 + f * 1.9) + mod(f, 2.0) * 0.022);
            vec2 e = (vec2(az, y) - at) / (0.0062 + 0.0009 * mod(f, 3.0));
            float wing = e.y - abs(e.x) * 0.5 * sin(t * 4.6 + f * 2.4) - 0.22 * (1.0 - abs(e.x));
            bird = max(bird, step(abs(e.x), 1.0) * smoothstep(0.55, 0.15, abs(wing)));
          }
          // (Far off, so hazy; gone after dark, when the sky itself is nearly black.)
          c = mix(c, c * 0.4, bird * (1.0 - in_ * 0.3) * smoothstep(0.05, 0.12, dot(high, vec3(0.3, 0.6, 0.1))));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`.replaceAll("texture2DLodEXT", "textureLod"),
      glslVersion: null,
    }),
  );
  const mesh = new THREE.Mesh(keep(new THREE.SphereGeometry(900, 24, 12)), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.onBeforeRender = () => void orb.set(...o.orb).normalize();
  return mesh;
}
