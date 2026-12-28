/**
 * City · dark in the corners, and light that comes back (CITY-GRAPHICS.md, round 2): under awnings, sills, benches and Lou's counter, in door
 * openings and where a wall meets the pavement it is darker; low on a wall by sunny ground it is a little warmer; by night the shop windows
 * colour what is near them.
 *
 * Worked out once for a street, ahead of time (soft-bake.ts), as two small 3D pictures of the air: how open each spot is and how much sun
 * comes back from the ground there; and what the windows give it. Here they are only read: every material of the street gets one last line,
 * the finished colour times what its place says. It costs one look into each picture and nothing else, and it knows nothing of how a
 * material came by its colour, so whoever changes one needn't think of this. No file: the street is as it was.
 */
import * as THREE from "three";

/** What a street's file says of itself, before the bytes. */
export interface SoftHead {
  /** The corner of the first cell, and how big a cell is (feet), for the fine picture and the coarse one. */
  at: [number, number, number];
  cell: number;
  n: [number, number, number];
  wide: number;
  m: [number, number, number];
}
/** The darkest corner (cooler than it is dark: what light gets there is the sky's), what sunny ground gives back, how strong the windows are. */
const FULL = new THREE.Vector3(1, 1, 1);
export const SOFT: { dark: [number, number, number]; back: [number, number, number]; glow: number; cut: [number, number] } = { dark: [0.27, 0.29, 0.37], back: [0.26, 0.16, 0.07], glow: 4.2, /** How open a corner is that is all dark, and a wall with nothing by it. */ cut: [0.42, 0.62] };
const u = {
  uSoft: { value: null as THREE.Data3DTexture | null },
  uGlow: { value: null as THREE.Data3DTexture | null },
  uSoftAt: { value: new THREE.Vector4() },
  uSoftBy: { value: new THREE.Vector3(1, 1, 1) },
  uGlowBy: { value: new THREE.Vector3(1, 1, 1) },
  uSoftCut: { value: new THREE.Vector2(...SOFT.cut) },
  /** 0: off. */
  uSoftOn: { value: 0 },
  uSoftNight: { value: 0 },
  uSoftCam: { value: new THREE.Matrix4() },
  uSoftDark: { value: new THREE.Vector3(...SOFT.dark) },
  uSoftBack: { value: new THREE.Vector3(...SOFT.back) },
  uSoftGlow: { value: SOFT.glow },
  uSoftEye: { value: new THREE.Vector2(1, 1) },
};
const VERT = `uniform mat4 uSoftCam; uniform vec2 uSoftEye; varying vec3 vSoft;\n`;
// (Where it is in the world, from where it is on the screen: so it is right for whatever moved the point, bones and wind too.)
const VERT_END = `\nvSoft = (uSoftCam * vec4(gl_Position.x * uSoftEye.x, gl_Position.y * uSoftEye.y, -gl_Position.w, 1.0)).xyz;\n`;
const FRAG = `precision highp sampler3D;
uniform sampler3D uSoft; uniform sampler3D uGlow; uniform vec4 uSoftAt; uniform vec3 uSoftBy; uniform vec3 uGlowBy; uniform vec2 uSoftCut; uniform float uSoftOn; uniform float uSoftNight; uniform vec3 uSoftFrom; uniform vec3 uSoftDark; uniform vec3 uSoftBack; uniform float uSoftGlow;
varying vec3 vSoft;
// (No way out early and no picture asked for "as big as it is here": either made some drivers work on this shader for half a minute.)
vec3 softly(vec3 c, vec3 N) {
  N *= dot(N, uSoftFrom - vSoft) < 0.0 ? -1.0 : 1.0;
  vec3 p = vSoft + N * uSoftAt.w - uSoftAt.xyz;
  vec3 q = p * uSoftBy;
  vec3 e = min(q, 1.0 - q);
  // (At the edge of what was worked out it fades to nothing done.)
  float in_ = clamp(min(e.x, min(e.y, e.z)) * 40.0, 0.0, 1.0) * uSoftOn;
  vec2 s = textureLod(uSoft, q, 0.0).rg;
  vec3 dark = mix(uSoftDark, vec3(1.0), smoothstep(uSoftCut.x, uSoftCut.y, s.r));
  // (What shines by itself is not dark in a corner.)
  float bright = max(c.r, max(c.g, c.b));
  dark = mix(dark, vec3(1.0), smoothstep(0.95, 1.7, bright));
  vec3 day = vec3(1.0) + uSoftBack * s.g;
  // (A little light as it is; much of it never more than about twice as bright, and its colour stays.)
  vec3 g = textureLod(uGlow, p * uGlowBy, 0.0).rgb * uSoftGlow;
  g /= 1.0 + 0.9 * max(g.r, max(g.g, g.b));
  vec3 night = vec3(1.0) + g * (1.0 - smoothstep(0.45, 1.1, bright));
  return c * mix(vec3(1.0), dark * mix(day, night, uSoftNight), in_);
}
`;
// (Which way the face looks is worked out first, before anything is thrown away or branches.)
const FRAG_START = `void main() {\n  vec3 softN = normalize(cross(dFdx(vSoft), dFdy(vSoft)));`;
const FRAG_END = `\ngl_FragColor.rgb = softly(gl_FragColor.rgb, softN);\n`;
/** The streets and rooms whose pictures are here: which one is read is said before each picture (`softStreet`). */
const here = new Map<string, () => void>();
let hidden = false;
const eye = { value: new THREE.Vector3() };
const atEnd = (code: string, line: string) => {
  const i = code.lastIndexOf("}");
  return code.slice(0, i) + line + code.slice(i);
};
/** One shader with the last line in it. */
export const softened = (vertex: string, fragment: string): [string, string] => [VERT + atEnd(vertex, VERT_END), FRAG + atEnd(fragment.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, FRAG_START), FRAG_END)];

/** ?soft=0: a street without it, for measuring. */
const NONE = typeof location !== "undefined" && new URLSearchParams(location.search).get("soft") === "0";
const done = new WeakSet<THREE.Material>();
/** Shine laid over a picture, dark spots under feet, the sky: not things the light falls on. */
const lit = (m: THREE.Material) => m.blending === THREE.NormalBlending && !(m.transparent && !m.depthWrite && !(m as { alphaTest?: number }).alphaTest) && m.side !== THREE.BackSide;
/** Every material under `root` that isn't yet. Before their shaders are made: after, they would be made twice. */
export function softly(root: THREE.Object3D): void {
  if (NONE) return;
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || o.userData["far"]) return;
    for (const m of [(o as THREE.Mesh).material].flat()) {
      if (done.has(m) || !lit(m)) continue;
      done.add(m);
      const [was, key] = [m.onBeforeCompile, m.customProgramCacheKey()];
      m.onBeforeCompile = function (sh, r) {
        was.call(this, sh, r);
        [sh.vertexShader, sh.fragmentShader] = softened(sh.vertexShader, sh.fragmentShader);
        Object.assign(sh.uniforms, u, { uSoftFrom: eye });
      };
      m.customProgramCacheKey = () => key + "soft";
      m.needsUpdate = true;
    }
  });
}
/** This scene is that street: before each of its pictures, where the camera is; after it, nothing is read for anybody else's. */
export function softStreet(scene: THREE.Scene, street: string | (() => string), night: number | (() => number)): void {
  // (For working it out: soft-bake.)
  if (typeof street === "string") ((globalThis as { SOFTSCENES?: Record<string, THREE.Scene> }).SOFTSCENES ??= {})[street] = scene;
  scene.onBeforeRender = (_r, _s, cam) => {
    const c = cam as THREE.PerspectiveCamera;
    const its = here.get(typeof street === "string" ? street : street());
    u.uSoftOn.value = c.isPerspectiveCamera && its && !hidden ? 1 : 0;
    if (!u.uSoftOn.value) return;
    its!();
    u.uSoftCam.value.copy(c.matrixWorld);
    u.uSoftEye.value.set(1 / c.projectionMatrix.elements[0]!, 1 / c.projectionMatrix.elements[5]!);
    eye.value.setFromMatrixPosition(c.matrixWorld);
    u.uSoftNight.value = typeof night === "number" ? night : night();
  };
  scene.onAfterRender = () => void (u.uSoftOn.value = 0);
}
const picture = (data: Uint8Array<ArrayBuffer>, n: readonly [number, number, number], four: boolean) => {
  const t = new THREE.Data3DTexture(data, ...n);
  t.format = four ? THREE.RGBAFormat : THREE.RGFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
};
/** The two pictures out of a file: four bytes for how long the head is, the head, the fine one (2 bytes a cell), the coarse one (4). */
export function unpack(b: ArrayBuffer): { head: SoftHead; fine: Uint8Array<ArrayBuffer>; coarse: Uint8Array<ArrayBuffer> } {
  const long = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as SoftHead;
  const a = head.n[0] * head.n[1] * head.n[2] * 2, c = head.m[0] * head.m[1] * head.m[2] * 4;
  if (b.byteLength !== 4 + long + a + c) throw new Error("soft light: the file is cut short");
  return { head, fine: new Uint8Array(b, 4 + long, a), coarse: new Uint8Array(b, 4 + long + a, c) };
}
const files = new Map<string, Promise<ReturnType<typeof unpack> | null>>();
/** Asked for early, beside everything else: nobody waits for it, and without it nothing is different. */
export const softFile = (street: string): Promise<ReturnType<typeof unpack> | null> => {
  let p = files.get(street);
  if (!p)
    files.set(street, (p = (async () => {
      const r = await fetch(`/rebuild-data/city/soft-${street}.bin`);
      if (!r.ok || !r.body || typeof DecompressionStream === "undefined") return null;
      return unpack(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    })().catch(() => null)));
  return p;
};
/** This street's (or room's) pictures are asked for, and read as soon as they are there. */
export async function softFor(street: string, /** 1: as dark as a corner of the street. Less in a small full room, where everything is near something. */ much = 1): Promise<void> {
  if (here.has(street)) return;
  const s = !NONE ? await softFile(street) : null;
  if (!s) return;
  const { head: h } = s, soft = picture(s.fine, h.n, false), glow = picture(s.coarse, h.m, true);
  here.set(street, () => {
    [u.uSoft.value, u.uGlow.value] = [soft, glow];
    u.uSoftDark.value.set(...SOFT.dark).lerp(FULL, 1 - much);
    // (Read a cell away from the face: nearer, half of what is read lies inside it.)
    u.uSoftAt.value.set(...h.at, h.cell);
    u.uSoftBy.value.set(1 / (h.n[0] * h.cell), 1 / (h.n[1] * h.cell), 1 / (h.n[2] * h.cell));
    u.uGlowBy.value.set(1 / (h.m[0] * h.wide), 1 / (h.m[1] * h.wide), 1 / (h.m[2] * h.wide));
  });
}
/** For looking: off and on, and other strengths. */
(globalThis as { SOFTLY?: unknown }).SOFTLY = (on: boolean) => ((hidden = !on), [...here.keys()].join(" "));
(globalThis as { SOFTSET?: unknown }).SOFTSET = u;
