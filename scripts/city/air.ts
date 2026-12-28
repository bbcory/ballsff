/**
 * City · the air of the day (CITY-GRAPHICS.md, round 4): what stands further off lies in it, gold toward the sun and blue away from it, so a street has depth; the low sun
 * dazzles a little where one looks into it; dust drifts where it shines. All of it numbers: the haze is one more step in the line every material already ends with (soft.ts),
 * the dazzle one in the last pass (town-day.ts), the dust one small draw. After dark and indoors there is none.
 */
import * as THREE from "three";
import { DAZZLE } from "./dazzle";
import { FINE } from "./pace";
import { SUN_HEAD, SUNU } from "./sun";
import type { DayLook } from "./town-day";

type Three = [number, number, number];
/** What the eye sees of it: from how far on (feet), how fast it thickens, never more than this; and how high it lies. */
export const HAZE = { from: 75, thick: 0.0028, most: 0.3, high: 90 };
/** Away from the sun, and toward it: by day, and when the sky is gold. */
const COOL: Three = [0.4, 0.57, 0.88], WARM: Three = [1.02, 0.8, 0.52], GOLD: Three = [1.3, 0.72, 0.3];

/** A street's sun: where it stands at noon, and the hour with where it stands now. (Handed in by the street, town-day.ts `sunOf`: the hour's file needs this one's neighbours.) */
export interface Sun {
  noon: Three;
  now(): { look: DayLook; to: Three };
}
/** Pure: how much air there is, its two colors, and how strongly the sun dazzles, at this hour. */
export function airOf(l: DayLook, inside = 0): { much: number; cool: Three; warm: Three; dazzle: number } {
  const day = Math.max(0, 1 - 2 * l.n) * (1 - inside), gold = l.glow * (l.morning ? 0.5 : 1), clear = 1 - (l.gray ?? 0);
  return {
    much: day * (0.62 + 0.6 * gold),
    cool: COOL.map((v, i) => v * (0.55 + 0.45 * l.tint[i]!)) as Three,
    warm: WARM.map((v, i) => v + (GOLD[i]! - v) * gold * clear) as Three,
    // (Gone before the sun is.)
    dazzle: day * clear * (0.16 + 0.34 * gold) * Math.min(1, l.sun * 6),
  };
}

export const AIRU = {
  uAir: { value: 0 },
  uAirCool: { value: new THREE.Vector3() },
  uAirWarm: { value: new THREE.Vector3() },
  /** Toward the sun, along the ground. */
  uAirSun: { value: new THREE.Vector2(0, -1) },
};
export const AIR_HEAD = `uniform float uAir; uniform vec3 uAirCool; uniform vec3 uAirWarm; uniform vec2 uAirSun;
vec3 aired(vec3 c, vec3 w, vec3 eye) {
  vec3 to = w - eye;
  float far = length(to), k = min(${HAZE.most.toFixed(2)}, 1.0 - exp(-max(far - ${HAZE.from.toFixed(1)}, 0.0) * ${HAZE.thick})) * exp(-max(w.y, 0.0) / ${HAZE.high.toFixed(1)}) * min(uAir, 1.4);
  float toward = max(dot(to.xz, uAirSun) / max(length(to.xz), 0.001), 0.0);
  return mix(c, mix(uAirCool, uAirWarm, toward * toward * toward), k);
}
`;

/** What is only there while there is air: the light between the houses (shafts.ts). */
export const airy = new Set<THREE.Object3D>();
const [dir, at] = [new THREE.Vector3(), new THREE.Vector3()];
/** Before each picture of a street. `inside`: 1 in a room. */
export function airNow(sun: Sun, cam: THREE.PerspectiveCamera, inside: number): void {
  const { look, to } = sun.now(), noon = sun.noon, a = airOf(look, inside), long = Math.hypot(noon[0], noon[2]) || 1;
  AIRU.uAir.value = a.much;
  for (const o of airy) o.visible = FINE.beams && a.much > 0.02;
  AIRU.uAirCool.value.set(...a.cool);
  AIRU.uAirWarm.value.set(...a.warm);
  AIRU.uAirSun.value.set(noon[0] / long, noon[2] / long);
  dir.set(...to);
  cam.getWorldDirection(at);
  const ahead = at.dot(dir);
  // (Behind him it dazzles nobody, and it comes and goes softly as he turns.)
  const k = Math.min(1, Math.max(0, (ahead - 0.2) / 0.5));
  if (k > 0 && a.dazzle > 0) at.setFromMatrixPosition(cam.matrixWorld).addScaledVector(dir, 1000).project(cam);
  else at.set(0, 0, 0);
  DAZZLE.value.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, a.dazzle * k, cam.aspect);
}

const MOTES = 110, BOX: Three = [44, 15, 44];
let motes: { geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial } | null = null;
/** Dust in the sun round whoever looks: always the same specks, carried along with him. One draw, and none in the shade of a house. */
export function dust(): THREE.Points {
  if (!motes) {
    const pos = new Float32Array(MOTES * 3), own = new Float32Array(MOTES);
    const roll = (i: number, k: number) => ((v) => v - Math.floor(v))(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);
    for (let i = 0; i < MOTES; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = roll(i, k) * BOX[k]!;
      own[i] = roll(i, 7);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aOwn", new THREE.BufferAttribute(own, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...SUNU, ...AIRU, uT: { value: 0 }, uTall: { value: 800 } },
      vertexShader: `attribute float aOwn; uniform float uT; uniform float uTall; uniform vec2 uAirSun; varying vec3 vW; varying float vK;
      void main() {
        vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join(", ")});
        vec3 look = -vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2]);
        vec3 mid = vec3(cameraPosition.x, 7.5, cameraPosition.z) + normalize(look + vec3(0.0, 0.0, 0.0001)) * 24.0;
        vec3 p = position + vec3(0.5 * uT, 0.12 * uT, 0.2 * uT) * (0.6 + 0.8 * aOwn) + vec3(sin(uT * 0.7 + aOwn * 40.0), sin(uT * 0.5 + aOwn * 70.0) * 0.7, cos(uT * 0.6 + aOwn * 55.0)) * 0.5;
        vec3 q = mod(p - mid, box) / box;
        vW = mid + (q - 0.5) * box;
        // (None pops up at the edge of the box, none right before the eye.)
        vec3 e = min(q, 1.0 - q) * 8.0;
        vec4 v = viewMatrix * vec4(vW, 1.0);
        float toward = max(dot(normalize(vW.xz - cameraPosition.xz), uAirSun), 0.0);
        vK = clamp(min(e.x, min(e.y, e.z)), 0.0, 1.0) * smoothstep(4.0, 9.0, -v.z) * (0.25 + 0.75 * toward * toward) * (0.55 + 0.45 * sin(uT * (1.0 + aOwn) + aOwn * 90.0));
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp((0.05 + 0.05 * aOwn) * projectionMatrix[1][1] * uTall * 0.5 / max(-v.z, 1.0), 1.5, 7.0);
      }`,
      fragmentShader: `${SUN_HEAD} uniform float uAir; uniform vec3 uAirWarm; varying vec3 vW; varying float vK;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(uAirWarm * (1.0 - smoothstep(0.2, 1.0, r)) * vK * uAir * 0.6 * (1.0 - sunIn(vW) * sunAt(vW)), 1.0);
      }`,
    });
    motes = { geo, mat };
  }
  const o = new THREE.Points(motes.geo, motes.mat);
  o.frustumCulled = false;
  o.renderOrder = 5;
  o.userData["dust"] = true;
  return o;
}
/** Told before each picture: what time it is and how high the picture is; whether it is drawn at all. */
export function dustNow(o: THREE.Points, tall: number): void {
  o.visible = FINE.beams && AIRU.uAir.value > 0.02;
  if (!motes || !o.visible) return;
  motes.mat.uniforms["uT"]!.value = (performance.now() / 1000) % 3600;
  motes.mat.uniforms["uTall"]!.value = tall;
}
