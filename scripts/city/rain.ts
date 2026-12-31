/**
 * City · a short shower now and then: it clouds over, rains a good minute, and the road stays wet a while with the lamps in it. Whoever walks puts up an umbrella; the kids with
 * their chalk go home. When it comes is pure (rain.test.ts); all that is drawn is made with the street and only shown: two draws while it rains, none else, no light and no shader more.
 * A phone that has trouble already gets none.
 */
import * as THREE from "three";
import type { Keep } from "@/components/park/courts/kit";
import { wholeAt, wholeBody } from "./ghost";

export interface Weather {
  /** How much falls, how wet the ground is, how gray the sky: each 0 to 1. */
  fall: number;
  soak: number;
  gray: number;
  /** How thick the fog stands, 0 to 1. Not there: none. */
  fog?: number;
}
/** Off (the lead, Dec 28): no shower comes by itself. `rain=1` in the address still shows one. */
export const SHOWERS: boolean = false;
/**
 * Some evenings are not dry (NEXT.md 131), and rarely: one day in eight it rains from about half past five until eight, one in eight a fog stands in the street.
 * By the phone's own date, so it is the same evening however often he comes back. Looks only.
 */
export const EVENINGS: boolean = true;
export type Evening = "" | "rain" | "fog";
export const eveningOf = (day: number): Evening => {
  const kind = (["", "rain", "", "", "", "fog", "", ""] as const)[((day % 8) + 8) % 8]!;
  return kind === "rain" && !RAIN_EVENINGS ? "" : kind;
};
// (Rain is mended to look at but costs about 8 ms a frame on a Mac: off until a cheaper one is checked. true brings its evenings back. Fog is on.)
export const RAIN_EVENINGS: boolean = false;
/** The phone's date as a number that goes up by one at its own midnight. */
export const dayOf = (now: Date): number => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
export function eveningAt(hour: number, kind: Evening): Weather {
  const on = (a: number, b: number, c: number, d: number) => step(a, b, hour) * (1 - step(c, d, hour));
  if (kind === "rain") return { gray: 0.88 * on(16.6, 17.3, 20, 20.8), fall: on(17.1, 17.6, 19.7, 20.3), soak: on(17.2, 17.9, 20.4, 22) };
  if (kind === "fog") return { gray: 0.12 * on(16.6, 17.6, 20.2, 21.2), fall: 0, soak: 0, fog: on(16.8, 17.8, 20, 21) };
  return { gray: 0, fall: 0, soak: 0 };
}
/** One shower in each of these (seconds of play), at another moment every time, this long. */
export const [EVERY, LONG] = [540, 75] as const;
const step = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** When the shower of this stretch begins (seconds into the whole). Never in the first two and a half minutes of a visit. */
export const beginsIn = (stretch: number, seed: number): number => {
  const h = Math.sin(stretch * 127.1 + seed * 311.7) * 43758.5453;
  return stretch * EVERY + 150 + (h - Math.floor(h)) * 160;
};
export function weatherAt(secs: number, seed: number): Weather {
  const s = secs - beginsIn(Math.max(0, Math.floor(secs / EVERY)), seed);
  return {
    // (First it goes gray, then a few drops, then all of it. The road dries long after.)
    gray: step(-22, 2, s) * (1 - step(LONG - 6, LONG + 22, s)),
    fall: step(0, 14, s) * (1 - step(LONG - 16, LONG, s)),
    soak: step(4, 26, s) * (1 - step(LONG + 8, LONG + 120, s)),
  };
}

/** The numbers themselves, as the shaders have them. */
export const weather = { fall: { value: 0 }, soak: { value: 0 }, fog: { value: 0 }, gray: 0, /** The same for the ground's shader: under cloud the sun's shadows go soft. */ dull: { value: 0 }, t: { value: 0 }, /** This phone has trouble: no more showers. */ weak: false };
let skips = false;
export function setWeather(w: Weather): void {
  // (Once it has begun it ends as it should; the next one doesn't come.)
  if (w.gray + w.fall + w.soak + (w.fog ?? 0) < 0.001) skips = weather.weak;
  const k = skips ? 0 : 1;
  weather.fall.value = w.fall * k;
  weather.soak.value = w.soak * k;
  weather.gray = w.gray * k;
  weather.dull.value = w.gray * k;
  weather.fog.value = (w.fog ?? 0) * k;
}

// ── the ground ─────────────────────────────────────────────────────────────
/** Both streets' ground shaders know the wet: a darker road and pavement with the sky or the lamps in it, puddles in the low places, rings where drops fall. */
export const WET = { uDull: weather.dull, uFall: weather.fall, uSoak: weather.soak, wt: weather.t };
export function wetted(shader: string): string {
  const put = (s: string, before: string, code: string) => {
    if (!s.includes(before)) throw new Error("rain.ts: the ground has changed: " + before);
    return s.replace(before, () => code + before);
  };
  let s = "uniform float uDull; uniform float uFall; uniform float uSoak; uniform float wt;\n" + shader;
  s = put(s, "vec3 day = c *", "sh *= 1.0 - 0.9 * uDull;\n        ");
  s = put(s, "vec3 night = c *", `if (uSoak > 0.001) {
          // (Puddles only on the ground near him: further off the road is just wet, and no noise is worked out for it.)
          float nigh = 1.0 - smoothstep(26.0, 40.0, d);
          float low = nigh > 0.0 ? smoothstep(0.5, 0.66, vn(vW.xz * 0.075 + 2.0)) * nigh : 0.0, soaked = uSoak * (road + 0.55 * stone + 0.4 * wood);
          day = day * (1.0 - 0.46 * soaked) + hazeDay * soaked * graze * (0.3 + 0.7 * low);
          // (The sky lies in the low places.)
          day = mix(day, hazeDay * 0.8, clamp(soaked, 0.0, 1.0) * low * 0.42);
          wet = max(wet, soaked * (0.95 + 1.15 * low) * (0.8 + 0.3 * g1));
        }
        `);
  return put(s, "float far = max(length(vW.xz)", `if (uFall > 0.01 && d < 30.0) {
          vec2 p = vW.xz * 1.25, cell = floor(p);
          float r = h2(cell + 0.5), ph = fract(wt * 1.5 + r * 7.0), turn = floor(wt * 1.5 + r * 7.0);
          vec2 at = fract(p) - 0.5 - (vec2(h2(cell + turn + 3.1), h2(cell + turn + 7.7)) - 0.5) * 0.5;
          float ring = (1.0 - smoothstep(0.0, 0.05 + fwidth(p.x), abs(length(at) - ph * 0.26))) * (1.0 - ph) * uFall * step(0.35, h2(cell + turn)) * (1.0 - smoothstep(14.0, 30.0, d));
          col += ring * 0.32 * mix(hazeDay * 0.55, vec3(0.05, 0.065, 0.1) + pools * 0.3, n);
        }
        `);
}

// ── the drops ──────────────────────────────────────────────────────────────
const [MANY, BOX] = [1100, new THREE.Vector3(44, 28, 44)];
/** Streaks in a box that goes with the eye: one draw. More of them the more it rains. */
export function drops(keep: Keep, n: { value: number }): THREE.Mesh {
  const [seed, corner, ix]: [number[], number[], number[]] = [[], [], []];
  const dice = (k: number) => {
    const h = Math.sin(k * 78.233 + 3.7) * 43758.5453;
    return h - Math.floor(h);
  };
  for (let i = 0; i < MANY; i++) {
    for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) seed.push(dice(i * 4), dice(i * 4 + 1), dice(i * 4 + 2), i / MANY), corner.push(a, b);
    ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(MANY * 12), 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 4));
  g.setAttribute("aCorner", new THREE.Float32BufferAttribute(corner, 2));
  g.setIndex(ix);
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { n, fall: weather.fall, wt: weather.t, box: { value: BOX } },
      vertexShader: `attribute vec4 aSeed; attribute vec2 aCorner; uniform float fall; uniform float wt; uniform vec3 box; varying float vA;
      void main() {
        vec3 way = normalize(vec3(0.2, -1.0, 0.08));
        vec3 w = aSeed.xyz * box + way * mod(wt * (38.0 + aSeed.w * 9.0), box.y * 40.0);
        w = cameraPosition + mod(w - cameraPosition, box) - box * 0.5;
        vec3 eye = w - cameraPosition; float d = length(eye);
        vec3 side = normalize(cross(way, eye));
        w += way * aCorner.y * (0.6 + aSeed.w * 0.5) + side * aCorner.x * (0.0022 + d * 0.00045);
        // (None in his face, and fewer at first.)
        vA = step(aSeed.w, fall) * smoothstep(3.0, 7.0, d) * (1.0 - smoothstep(17.0, 23.0, d)) * (1.0 - aCorner.y * 0.6);
        gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
      fragmentShader: "uniform float n; varying float vA; void main() { gl_FragColor = vec4(mix(vec3(0.82, 0.88, 0.96), vec3(0.34, 0.4, 0.52), n), vA * mix(0.42, 0.36, n)); }",
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

// ── fog ────────────────────────────────────────────────────────────────────
/** How far off the three veils stand (feet), farthest first, so they are laid over each other in that order. */
const VEILS = [150, 90, 50] as const;
/**
 * Three see-through rings that go with the eye: what stands behind one is paler, what stands in front of it is not. One draw, only while there is fog.
 * (The walls carry their haze baked in: thickening that would have meant building the street again.)
 */
export function mist(keep: Keep, n: { value: number }): THREE.Mesh {
  const [pos, ix]: [number[], number[]] = [[], []];
  const ROUND = 32, TOP = 34;
  VEILS.forEach((r, v) => {
    for (let i = 0; i <= ROUND; i++) {
      const a = (i / ROUND) * Math.PI * 2;
      pos.push(Math.cos(a) * r, -2, Math.sin(a) * r, Math.cos(a) * r, TOP, Math.sin(a) * r);
      if (i < ROUND) {
        const k = v * (ROUND + 1) * 2 + i * 2;
        ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
  });
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { n, fog: weather.fog, wt: weather.t },
      vertexShader: `varying vec3 vP; void main() {
        vP = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position.x + cameraPosition.x, position.y, position.z + cameraPosition.z, 1.0);
      }`,
      fragmentShader: `uniform float n; uniform float fog; uniform float wt; varying vec3 vP;
      void main() {
        float thick = (1.0 - smoothstep(1.0, 24.0, vP.y)) * (0.86 + 0.14 * sin(atan(vP.z, vP.x) * 5.0 + wt * 0.11 + length(vP.xz)));
        // (The low sun in it: warm by evening, not gray.)
        gl_FragColor = vec4(mix(vec3(0.82, 0.48, 0.36), vec3(0.06, 0.07, 0.12), n), fog * 0.23 * thick);
      }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

// ── umbrellas ──────────────────────────────────────────────────────────────
export interface Under {
  x: number;
  y: number;
  z: number;
  turn: number;
  size: number;
  /** Not out just now. */
  away?: boolean;
}
const CLOTH = ["#c8423a", "#1f8f95", "#27324f", "#f0b84a", "#e8735a", "#3a3a4a", "#7a4a8a", "#f3e6cc"];
/** One draw for everybody's. Each goes up when its owner has had enough of it, and comes down the same way. */
export class Umbrellas {
  readonly mesh: THREE.InstancedMesh;
  private readonly go: THREE.InstancedBufferAttribute;
  private readonly open: number[];
  private readonly o = new THREE.Object3D();
  private last = NaN;
  constructor(readonly max: number, keep: Keep, n: { value: number }, tint: { value: THREE.Vector3 }) {
    this.open = Array.from({ length: max }, () => 0);
    // The cloth: eight panels, drawn in a little between the ribs; the stick goes down to his hand.
    const [p, c]: [number[], number[]] = [[], []], [R, UP, TOP] = [2.05, 7.1, 8.05];
    const at = (a: number, r: number, y: number) => [Math.sin(a) * r + 0.3, y, Math.cos(a) * r + 0.3];
    const tri = (a: number[], b: number[], d: number[], k: number) => (p.push(...a, ...b, ...d), c.push(k, k, k));
    for (let i = 0; i < 8; i++) {
      const [a, b] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2], m = (a + b) / 2, k = 0.84 + 0.16 * Math.cos(a - 0.6);
      tri(at(a, 0, TOP), at(a, R * 0.6, TOP - 0.28), at(b, R * 0.6, TOP - 0.28), k);
      tri(at(a, R * 0.6, TOP - 0.28), at(a, R, UP), at(m, R * 0.9, UP + 0.12), k), tri(at(a, R * 0.6, TOP - 0.28), at(m, R * 0.9, UP + 0.12), at(b, R * 0.6, TOP - 0.28), k), tri(at(b, R * 0.6, TOP - 0.28), at(m, R * 0.9, UP + 0.12), at(b, R, UP), k);
    }
    const [hx, hy, hz] = [0.72, 3.3, 0.8];
    for (const [dx, dz] of [[0.05, 0], [0, 0.05]] as const) tri([0.3 - dx, TOP, 0.3 - dz], [0.3 + dx, TOP, 0.3 + dz], [hx + dx, hy, hz + dz], -1), tri([0.3 - dx, TOP, 0.3 - dz], [hx + dx, hy, hz + dz], [hx - dx, hy, hz - dz], -1);
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("aK", new THREE.Float32BufferAttribute(c, 1));
    const m = keep(
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        // (It goes and comes back with its owner: ghost.ts.)
        uniforms: { n, tint },
        vertexShader: `attribute float aK; attribute float aGo; uniform float n; uniform vec3 tint; varying vec3 vC; varying float vGo;
        void main() { vec4 q = vec4(position, 1.0); vec3 c = vec3(0.6);
          #ifdef USE_INSTANCING
          q = instanceMatrix * q;
          #endif
          #ifdef USE_INSTANCING_COLOR
          c = instanceColor;
          #endif
          vC = (aK < 0.0 ? vec3(0.05) : c * aK) * mix(tint * 1.05, vec3(0.3, 0.3, 0.38), n); vGo = aGo; gl_Position = projectionMatrix * modelViewMatrix * q; }`,
        fragmentShader: `varying vec3 vC; varying float vGo; void main() { ${wholeBody("vGo")} gl_FragColor = vec4(gl_FrontFacing ? vC : vC * 0.6, 1.0); }`,
      }),
    );
    g.setAttribute("aGo", (this.go = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1)));
    this.mesh = new THREE.InstancedMesh(g, m, max);
    const col = new THREE.Color();
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, col.set(CLOTH[(i * 5 + 2) % CLOTH.length]!));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    keep({ dispose: () => this.mesh.dispose() });
  }
  /** Once a picture, everybody in the same order each time. */
  tick(t: number, all: () => readonly Under[]): void {
    const dt = Number.isNaN(this.last) ? 0 : Math.max(0, Math.min(0.1, t - this.last)), fall = weather.fall.value;
    this.last = t;
    if (fall <= 0 && this.mesh.count === 0) return;
    let n = 0;
    all().slice(0, this.max).forEach((u, i) => {
      // (The one at the first drops, the other when it pours.)
      const up = fall > 0.12 + 0.6 * ((i * 0.618) % 1), k = (this.open[i] = Math.max(0, Math.min(1, this.open[i]! + (up ? dt : -dt) / 0.45)));
      if (k <= 0.001 || u.away) return;
      const wide = 0.12 + 0.88 * k * k * (3 - 2 * k);
      this.o.position.set(u.x, u.y + (1 - k) * -1.2 * u.size, u.z);
      this.o.rotation.y = u.turn;
      this.o.scale.set(u.size * wide, u.size, u.size * wide);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(n, this.o.matrix);
      this.go.setX(n, wholeAt(u.x, u.z));
      this.mesh.setColorAt(n++, COLOR.set(CLOTH[(i * 5 + 2) % CLOTH.length]!));
    });
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = this.go.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
const COLOR = new THREE.Color();
/** Those who walk, for `Umbrellas`: how big each is goes by his stride. */
export const ofWalkers = (all: readonly { px: number; pz: number; h: number; stride: number; away?: boolean }[], y: (k: number) => number): Under[] =>
  all.map((w, k) => ({ x: w.px, y: y(k), z: w.pz, turn: w.h, size: Math.max(0.6, Math.min(1.1, w.stride / 4.73)), away: !!w.away }));
