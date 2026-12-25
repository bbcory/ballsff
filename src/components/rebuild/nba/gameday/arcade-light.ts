/**
 * Rebuild NBA · Gameday — how light behaves in the arcade building (arcade-arena.ts, arcade-floor.ts). One strong pool on
 * the court; everything else only gets what bounces off the floor, what the boards and screens throw on the things next
 * to them, and the haze between. Worked out once here in the graphics chip's own words, so seats, steps, fans and floor
 * all answer the same lights. Also here: what makes one team's building different from another's.
 */
import * as THREE from "three";
import { mixed, NIGHT, type Colors } from "./arcade-kit";

export interface Room {
  /** House lights on the stands, and light on the court: 1 = a normal night, near 0 = lights out for the show. */
  uHouse: { value: number };
  uCourt: { value: number };
  /** What the boards and the screens are throwing right now. */
  uBoard: { value: THREE.Color };
  uScreen: { value: THREE.Color };
  uAir: { value: THREE.Color };
  uCall: { value: number };
}
export const room = (k: Colors): Room => ({
  uHouse: { value: 1 },
  uCourt: { value: 1 },
  uBoard: { value: k.glow.clone() },
  uScreen: { value: k.main.clone() },
  uAir: { value: mixed(NIGHT, k.main, 0.2) },
  uCall: { value: 0 },
});

/** Half width, half length and corner of the first row's ring. */
export const RING = { a: 37, b: 61, r: 10 };

export const ROOM = `
uniform float uHouse; uniform float uCourt; uniform vec3 uBoard; uniform vec3 uScreen; uniform vec3 uAir; uniform float uCall;
/** Feet out from the front row. */
float ringOut(vec2 p) {
  vec2 q = abs(p - vec2(0.0, 47.0)) - vec2(${RING.a - RING.r}.0, ${RING.b - RING.r}.0);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${RING.r}.0;
}
/** Off the bright floor: strong in the first rows, gone a few rows up. */
float bounce(vec3 p) {
  vec3 l = vec3(clamp(p.x, -20.0, 20.0), 0.0, clamp(p.z, 6.0, 88.0)) - p;
  return uHouse / (1.0 + dot(l, l) / 125.0);
}
/** Off everything that glows: the boards at the floor, both ribbons, the screens over the ends. */
vec3 throwOff(vec3 p, float o) {
  float a = exp(-length(vec2(max(-o - 1.0, max(o + 1.0, 0.0)), p.y - 2.6)) * 0.34);
  float b = exp(-length(vec2(o - 13.2, (p.y - 14.2) * 1.15)) * 0.24);
  float c = exp(-length(vec2(o - 30.3, p.y - 29.6)) * 0.22);
  float z = min(abs(p.z + 43.0), abs(p.z - 137.0));
  float s = exp(-length(vec3(max(abs(p.x) - 18.0, 0.0), max(31.0 - p.y, 0.0), z)) * 0.055);
  return uBoard * (a * 0.7 + b * 0.75 + c * 0.6) * (0.85 + uCall * 0.7) + uScreen * s * (1.0 + uCall);
}
/** The air between: each ring of the building a step further into colored dark. */
vec3 air(vec3 c, vec3 p, float o) {
  float f = 1.0 - exp(-max(o, 0.0) * 0.03);
  return mix(c, uAir * (0.2 + 0.34 * smoothstep(8.0, 34.0, p.y)) * (0.5 + 0.5 * uHouse), f * 0.72);
}`;

/** Gives a plain painted material the room's light. `inst` = many copies drawn at once. */
export function lightUp(
  m: THREE.MeshBasicMaterial,
  u: Room,
  inst = false,
): THREE.MeshBasicMaterial {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${ROOM}\nvarying vec3 vLit; varying vec3 vWd; varying float vO;`,
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
      {
        mat4 mm = modelMatrix${inst ? " * instanceMatrix" : ""};
        vec3 p = (mm * vec4(transformed, 1.0)).xyz;
        vec3 n = normalize(mat3(mm) * normal);
        vO = ringOut(p.xz); vWd = p;
        vec3 to = normalize(vec3(clamp(p.x, -16.0, 16.0), 7.0, clamp(p.z, 12.0, 82.0)) - p);
        vLit = vec3(1.0, 0.84, 0.72) * bounce(p) * 1.55 * max(dot(n, to) * 0.8 + 0.2, 0.0) + throwOff(p, vO) * (0.6 + 0.4 * max(n.y, 0.0)) + vec3(0.05, 0.05, 0.11);
      }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${ROOM}\nvarying vec3 vLit; varying vec3 vWd; varying float vO;`,
      )
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight = air(diffuseColor.rgb * vLit, vWd, vO);\n#include <opaque_fragment>",
      );
  };
  m.customProgramCacheKey = () => `nba-arcade-room${inst ? "-many" : ""}`;
  return m;
}

// ── no two homes alike ──────────────────────────────────────────────────────

export interface Style {
  /** 0 straight trusses, 1 a ring, 2 crossed. */
  rig: 0 | 1 | 2;
  /** 0 honey, 1 pale maple, 2 walnut round a honey middle, 3 amber inside, pale outside. */
  wood: 0 | 1 | 2 | 3;
  /** What is painted in the lane: 0 chevrons, 1 slashes, 2 rays, 3 dots. */
  lane: 0 | 1 | 2 | 3;
  seat: THREE.Color;
  beams: [THREE.Color, THREE.Color];
}
export function styleOf(name: string, k: Colors): Style {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pick = (n: number, shift: number) => ((h >>> shift) % 97) % n;
  const seats = [
    new THREE.Color("#4a46b8"),
    k.main,
    new THREE.Color("#3a3560"),
    mixed(new THREE.Color("#4a46b8"), k.main, 0.5),
  ];
  const white = new THREE.Color("#ffffff");
  const second = [
    mixed(k.glow, white, 0.7),
    new THREE.Color("#ffcf7a"),
    new THREE.Color("#7fd4ff"),
    mixed(k.trim, white, 0.35),
  ];
  return {
    rig: pick(3, 3) as Style["rig"],
    wood: pick(4, 7) as Style["wood"],
    lane: pick(4, 11) as Style["lane"],
    seat: seats[pick(4, 14)]!,
    beams: [k.glow, second[pick(4, 17)]!],
  };
}
