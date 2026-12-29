/**
 * City · the sky over Coral Street. By day blue with a few big clouds that have an edge, a lit side and a cool belly; after dark deep navy, a little lighter
 * only right at the horizon, the clouds hardly there. The clouds are one small picture of how thick they are, worked out once; the edge comes from it as it
 * is drawn, soft and round at any size. One ball, one draw, drawn after everything solid (it only fills what is left).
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
  // (The noise's dots, worked out once each: every dot of the cloud asks for twelve of them.)
  const lattice = [0, 1, 2].map((k) => {
    const round = 28 * 2 ** k, high = Math.ceil(6.4 * 2 ** k) + 8, l = new Float64Array(round * high);
    for (let v = 5; v < high; v++) for (let u = 0; u < round; u++) l[v * round + u] = hash(u, v, k);
    return l;
  });
  const noise = (x: number, y: number, round: number, k: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)], f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
    const l = lattice[k]!, u = i % round, u2 = (i + 1) % round, row = j * round;
    return (l[row + u]! * (1 - a) + l[row + u2]! * a) * (1 - b) + (l[row + round + u]! * (1 - a) + l[row + round + u2]! * a) * b;
  };
  // Heaps of round puffs on a flat foot, ten of them round the sky, high in the middle and low at the ends; a little noise frays their edge. (Degrees: across, and up.)
  const [ACROSS, UP] = [360 / w, 36 / h], puffs: [number, number, number, number][] = [];
  for (let c = 0; c < 10; c++) {
    const [mid, foot, wide, n] = [c * 36 + hash(c, 1, 9) * 20, 7 + hash(c, 2, 9) * 15, 6 + hash(c, 3, 9) * 7, 9 + Math.floor(hash(c, 4, 9) * 5)];
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n - 0.5 + (hash(c, i, 5) - 0.5) * 0.1, r = wide * (0.44 - 0.5 * Math.abs(k)) * (0.65 + 0.7 * hash(c, i, 6));
      puffs.push([mid + k * wide * 2, foot + r * (0.4 + 0.75 * hash(c, i, 7)), r * 1.35, foot]);
    }
  }
  // Each puff over its own patch only (all of them asked about every dot was a tenth of a second of the street's building).
  const sums = new Float64Array(w * h), feet = new Float64Array(w * h);
  for (const [px, py, r, low] of puffs) {
    const rr = Math.abs(r), [y0, y1] = [Math.max(0, Math.floor((py - rr) / UP) - 1), Math.min(h - 1, Math.ceil((py + rr) / UP) + 1)];
    const [x0, x1] = [Math.floor((px - rr) / ACROSS) - 1, Math.ceil((px + rr) / ACROSS) + 1];
    for (let y = y0; y <= y1; y++)
      for (let xx = x0; xx <= x1; xx++) {
        const x = ((xx % w) + w) % w, at = y * w + x;
        const dx = ((((x + 0.5) * ACROSS - px) % 360) + 540) % 360 - 180, dy = (y + 0.5) * UP - py, d = (dx * dx + dy * dy) / (r * r);
        if (d < 1) (sums[at] = Math.max(sums[at]!, 1 - Math.sqrt(d))), (feet[at] = Math.max(feet[at]!, low));
      }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sum = sums[y * w + x]!, foot = feet[y * w + x]!;
      if (!sum || !y) continue;
      const [u, v] = [x / w, y / h];
      let s = 0;
      for (let o = 0, k = 0.52; o < 3; o++, k *= 0.5) s += k * noise(u * 28 * 2 ** o, v * 6.4 * 2 ** o + 5, 28 * 2 ** o, o);
      const flat = Math.min(1, Math.max(0, ((y + 0.5) * UP - foot + 1.6) / 2.4));
      out[y * w + x] = Math.round(255 * Math.min(1, (0.42 + 0.72 * Math.min(0.75, sum)) * (0.35 + 0.65 * flat) + (s - 0.45) * 0.3 * Math.min(1, sum * 4)));
    }
  return out;
}

/** Always the same clouds: painted once, however often the street is built. */
let made: Uint8Array<ArrayBuffer> | null = null;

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
  const map = keep(new THREE.DataTexture((made ??= cloudMap()), CW, CH, THREE.RedFormat));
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
      // (How thick the cloud is here, from sixteen of the small picture's dots and not from four: with four its edge ran in straight lines, a white shard and no cloud.)
      float thick(vec2 q) {
        vec2 s = vec2(384.0, 96.0), p = q * s - 0.5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
        vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, a = w0 + w1, b = 1.0 - a;
        vec2 l = (i - 0.5 + w1 / a) / s, h = (i + 1.5 + w3 / b) / s;
        return (texture2DLodEXT(map, l, 0.0).r * a.x + texture2DLodEXT(map, vec2(h.x, l.y), 0.0).r * b.x) * a.y + (texture2DLodEXT(map, vec2(l.x, h.y), 0.0).r * a.x + texture2DLodEXT(map, h, 0.0).r * b.x) * b.y;
      }
      void main() {
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0);
        vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.17, y)), high, smoothstep(0.1, 0.62, y));
        float a = max(dot(d, orb), 0.0);
        c += orbC * (pow(a, 90.0) * 0.4 + pow(a, 12.0) * 0.1);
        // (Seam on the side one never looks at from the street: behind.)
        vec2 q = vec2(atan(d.x, -d.z) / 6.2831853 + t * (0.00006 + living * 0.00036), y / 0.62);
        // (The same picture again, much finer, frays the edge into puffs.)
        float puff = (thick(q * vec2(5.0, 3.0) + vec2(0.37, 0.21)) - 0.45) * 0.2;
        float k = thick(q) + puff, up = thick(q + vec2(sign(orb.x) * 0.006, 0.06));
        float cut = 1.0 - much, in_ = smoothstep(cut - 0.015, cut + 0.075, k) * smoothstep(0.03, 0.08, y) * (1.0 - smoothstep(0.75, 0.98, q.y));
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
