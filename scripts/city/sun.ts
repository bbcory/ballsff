/**
 * City · the sun's real shadow, soft, round him (some 80 feet): on the ground, the walls, the people and himself.
 *
 *  - What stands still (houses, poles, palms, the people who only stand) goes in as simple stand-in shapes, made from the
 *    same list the ground's painted shadows come from, ONE draw, and is drawn again only when he has walked far enough.
 *  - What moves (he) is drawn every picture.
 *  - Its edges are held on whole shadow pixels, so nothing shimmers.
 *  - SUN_SHADOWS(false) switches all of it off, and the painted shadows are back as they were.
 */
import { LESS } from "./less";
import * as THREE from "three";
import { DUSK } from "./dusk";
import { LIVING } from "./living";
import { FINE } from "./pace";

import type { Caster } from "./corner-ground";
import type { Keep } from "@/components/park/courts/kit";
import { BONES } from "@/components/rebuild/athlete/athlete-data";

/** Shared by every material that takes the shadow (the same objects, so setting one sets all). */
export const SUNU = {
  sunOn: { value: 0 },
  /** 1: what stands still is in the fine picture round him too. */
  sunNear: { value: 0 },
  duskShade: DUSK.shade,
  duskWalls: DUSK.walls,
  sunStill: { value: null as THREE.DepthTexture | null },
  sunLive: { value: null as THREE.DepthTexture | null },
  sunStillM: { value: new THREE.Matrix4() },
  sunLiveM: { value: new THREE.Matrix4() },
  sunMid: { value: new THREE.Vector2() },
  sunWay: { value: new THREE.Vector3(0, 1, 0) },
  /** Seconds, for the clouds that drift over (below 0: none). */
  sunDrift: { value: -1 },
  /** His two feet (world), for the dark spot under each. */
  sunFeet: { value: [new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0)] },
};

/** How far round him real shadow reaches (feet); it fades out over the last ten. */
const REACH = 42;
/** How high the shadow's sun stands (rise over run): by day, and at the end of the golden hour. In between it sinks with the sky's own sun, and the shadows grow long. */
const HIGH = 0.88, LOW = 0.42;
/** It moves in steps this fine: at the end of a house's shadow a step is an inch or two. */
const FINE_STEP = 0.004;
/** How much of its way along the ground is across the street: less when it's low, so that shadows grow long toward the viewer and a strip of the road keeps its gold (across, a house's shadow stays as wide as at noon). */
const ASIDE = 0.8, ASIDE_LOW = 0.5;
/** How far round him the fine picture reaches (feet), and how many dots it has: little more than half an inch each. It has to go back past the bottom of an upright phone's picture. */
const NEAR = 15, LIVE_DOTS = 640;
/** He walks this far before what stands still is drawn again. */
const AGAIN = 16;

/**
 * For any shader: `sunAt(world)` is 0 in the sun and 1 in real shadow; `sunIn(world)` how far inside the real shadow's reach
 * that spot is (there the painted shadow is left out); `sunLit(colour, world)` a colour in this sun.
 */
export const SUN_HEAD = `uniform float sunOn; uniform float sunNear; uniform vec3 duskShade; uniform vec3 duskWalls; uniform highp sampler2DShadow sunStill; uniform highp sampler2DShadow sunLive; uniform mat4 sunStillM; uniform mat4 sunLiveM; uniform vec2 sunMid; uniform vec3 sunWay; uniform vec3 sunFeet[2]; uniform highp float sunDrift;
// (A few wide soft clouds going over: 0 in the clear, 1 under one. Two waves crossed, so it costs next to nothing.)
float cloudOver(vec3 w) {
  if (sunOn < 0.5 || sunDrift < 0.0) return 0.0;
  vec2 p = w.xz + vec2(sunDrift * 2.2, sunDrift * 0.9);
  float k = sin(p.x * 0.047 + 1.3 * sin(p.y * 0.019)) * sin(p.y * 0.029 + 1.7) + 0.55 * sin(p.x * 0.023 - p.y * 0.034 + 0.6);
  return smoothstep(-0.1, 0.8, k);
}
const vec3 CLOUDED = vec3(0.61, 0.68, 0.86);
float underFeet(vec3 w) {
  float k = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 d = w - sunFeet[i];
    k = max(k, (1.0 - smoothstep(0.2, 0.75, length(d.xz))) * (1.0 - smoothstep(0.3, 1.1, abs(d.y))));
  }
  return k;
}
float sunLook(highp sampler2DShadow map, mat4 m, vec3 w) {
  vec3 p = (m * vec4(w, 1.0)).xyz;
  if (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0 || p.z >= 1.0) return 1.0;
  float z = p.z - 0.0006, s = 0.0024;
  return (texture(map, vec3(p.xy, z)) * 2.0 + texture(map, vec3(p.xy + vec2(s, s * 0.4), z)) + texture(map, vec3(p.xy - vec2(s, s * 0.4), z))
    + texture(map, vec3(p.xy + vec2(-s * 0.4, s), z)) + texture(map, vec3(p.xy - vec2(-s * 0.4, s), z))) / 6.0;
}
// (What stands still: nine looks a good dot apart, so its edge runs smoothly; five further apart left steps in it, like teeth on the road.)
float sunSoft(highp sampler2DShadow map, mat4 m, vec3 w) {
  vec3 p = (m * vec4(w, 1.0)).xyz;
  if (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0 || p.z >= 1.0) return 1.0;
  // (Softer far off than near, but never finer than a dot of this picture, or its dots are seen as teeth: right round him the fine one below has the edges. Less so down the picture, which is stretched along the ground when the sun is low.)
  float z = p.z - 0.0006, k = 0.0, near = clamp(distance(cameraPosition, w) / 45.0, 0.75, 1.0);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) k += texture(map, vec3(p.xy + vec2(float(i), float(j) * 0.6) * 0.0009 * near, z)) * (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0);
  return k / 16.0;
}
float sunIn(vec3 w) { return sunOn * (1.0 - smoothstep(${(REACH - 10).toFixed(1)}, ${REACH.toFixed(1)}, distance(w.xz, sunMid))); }
float sunAt(vec3 w) {
  if (sunOn < 0.5) return 0.0;
  // (Right round him everything that casts is in the fine picture: a roof's edge before the camera is as fine as his own shadow. Toward its border it goes over into the wide one.)
  vec3 q = (sunLiveM * vec4(w, 1.0)).xyz;
  float fine = sunNear * smoothstep(0.0, 0.1, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y))), live = sunLook(sunLive, sunLiveM, w);
  return 1.0 - (fine > 0.999 || live <= 0.0 ? live : mix(min(sunSoft(sunStill, sunStillM, w), live), live, fine));
}
// (How much real shadow lies on w, looked up at the spot at. Out of its reach nothing is looked up: that was half the cost of every dot far off.)
float sunShade(vec3 w, vec3 at) { float k = sunIn(w); return k > 0.0 ? k * sunAt(at) : 0.0; }
const vec3 SUN_SHADE = vec3(0.48, 0.57, 0.82);
// (Walls and paint are brighter than the ground before the screen: their shade has to go further to read the same.)
const vec3 SUN_DEEP = vec3(0.34, 0.39, 0.58);
/** Where the sun lands, warmer and brighter; what looks away from it, cooler. */
const vec3 SUN_WARM = vec3(1.42, 1.2, 0.9);
const vec3 SUN_COOL = vec3(0.52, 0.62, 0.86);
/** Color is strongest right where light turns to shade: dim 0 in the sun, 1 in the shade. */
vec3 sunEdge(vec3 c, float dim) {
  float edge = 4.0 * dim * (1.0 - dim);
  return max(mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.0 + 0.32 * edge), vec3(0.0)) * mix(vec3(1.0), vec3(1.02, 0.97, 0.94), edge);
}
// (The paint can be far brighter than white: shade is laid on what the screen would have shown, or it would not be seen.)
vec3 sunLit(vec3 c, vec3 w) {
  if (sunOn < 0.5) return c;
  float k = sunIn(w);
  vec3 n = cross(dFdx(w), dFdy(w));
  float nL = dot(n, n);
  n = nL > 1e-16 ? n * inversesqrt(nL) : vec3(0.0, 1.0, 0.0);
  if (dot(n, cameraPosition - w) < 0.0) n = -n;
  // (Two tones to a house from any distance, by which way a wall looks; the real shadow only near him.)
  float face = smoothstep(-0.05, 0.25, dot(n, sunWay));
  float thrown = k > 0.0 && face > 0.0 ? k * face * sunAt(w + n * 0.2) : 0.0;
  float dim = max(thrown, 1.0 - face);
  vec3 shaded = min(c, vec3(1.0)) * duskShade * mix(SUN_COOL, SUN_DEEP, thrown);
  // (At high sun the shade is bright, town-day.ts, but nothing in it glares.)
  if (duskShade.r > 1.05) shaded *= min(1.0, 0.58 / max(0.001, max(shaded.r, max(shaded.g, shaded.b))));
  vec3 lit = sunEdge(mix(c * duskWalls * mix(vec3(1.0), SUN_WARM, face), shaded, dim), dim);
  float over = cloudOver(w);
  return over > 0.0 ? mix(lit, min(lit, vec3(1.0)) * CLOUDED, over) : lit;
}
`;

let on = true;
export const SUN_SHADOWS = (yes: boolean) => void (on = yes);

/** The stand-in shapes for what stands still, one geometry, from the ground's own list of casters. */
export function standIns(casters: readonly Caster[], keep: Keep): THREE.BufferGeometry {
  const pos: number[] = [];
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const one = g.index ? g.toNonIndexed() : g;
    const p = one.getAttribute("position");
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
    if (one !== g) one.dispose();
    g.dispose();
  };
  for (const k of casters) {
    if ("sheet" in k) {
      for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...k.sheet[i]!);
    } else if ("box" in k) {
      const y0 = k.y0 ?? 0;
      const [w, h, d] = [k.box.x1 - k.box.x0, k.h - y0, k.box.z1 - k.box.z0];
      if (w > 0 && h > 0 && d > 0) put(new THREE.BoxGeometry(w, h, d), (k.box.x0 + k.box.x1) / 2, y0 + h / 2, (k.box.z0 + k.box.z1) / 2);
    } else if ("pole" in k) {
      // (A short fat one is a person: a body and a head.)
      if (k.h < 7) {
        put(new THREE.CylinderGeometry(k.r * 0.85, k.r * 0.5, k.h * 0.82, 7), k.pole[0], k.h * 0.41, k.pole[1]);
        put(new THREE.IcosahedronGeometry(k.h * 0.12, 0), k.pole[0], k.h * 0.9, k.pole[1]);
      } else put(new THREE.CylinderGeometry(k.r * 0.7, k.r, k.h, 6), k.pole[0], k.h / 2, k.pole[1]);
    } else if ("crown" in k && k.r > 2) {
      // (A palm's head: long leaves of uneven length that arch out and droop, each widest half way, so its shadow reads as leaves.)
      const [x, z] = k.crown;
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2 + 0.23 * Math.sin(i * 7.3);
        const len = k.r * (0.7 + 0.35 * Math.abs(Math.sin(i * 3.1)));
        const at = (far: number, side: number, y: number) => [x + Math.cos(a) * len * far - Math.sin(a) * side, y, z + Math.sin(a) * len * far + Math.cos(a) * side] as const;
        const [root, l, r, tip] = [at(0, 0, k.h), at(0.5, 1.1, k.h - 0.4), at(0.5, -1.1, k.h - 0.4), at(1, 0.6, k.h - 2.6)];
        pos.push(...root, ...l, ...r, ...l, ...tip, ...r);
      }
    }
  }
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

interface Map {
  target: THREE.WebGLRenderTarget;
  cam: THREE.OrthographicCamera;
}
const make = (size: number): Map => {
  const depth = new THREE.DepthTexture(size, size);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  // (Only the depth is ever read; the color a target must have is one channel: 7 MB less than four on the far map.)
  return { target: new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RedFormat }), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900) };
};

let maps: { still: Map; live: Map } | null = null;
let odd = false;
/** Who has had the two pictures wiped once. */
const wiped = new WeakSet<THREE.WebGLRenderer>();
const probe = new THREE.Scene();
probe.matrixWorldAutoUpdate = false;
const blind = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
probe.overrideMaterial = blind;
const still = new THREE.Mesh(new THREE.BufferGeometry(), blind);
still.frustumCulled = false;
/** What stands still and throws its shadow into the fine picture: the same points, only the triangles that land there. */
const close = new THREE.Mesh(new THREE.BufferGeometry(), blind);
close.frustumCulled = false;
/** He walks this far (feet) before they are picked again; so much more than the fine picture is picked each time. */
const PICK = 5;
let picked: { x: number; z: number; up: number; of: THREE.BufferGeometry } | null = null;

/**
 * Which triangles (three points each, one after another) touch the box `half` by `halfUp` round (a, b), looked at along the sun: `right` and `up` are the picture's two ways.
 * Their points' numbers go into `out`; how many of them comes back. By their bounds, so one too many now and then, never one too few.
 */
export function landing(pos: ArrayLike<number>, right: THREE.Vector3, up: THREE.Vector3, a: number, b: number, half: number, halfUp: number, out: Uint32Array): number {
  let n = 0;
  const apart = (i: number, w: THREE.Vector3, mid: number, most: number) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let k = i; k < i + 9; k += 3) {
      const v = pos[k]! * w.x + pos[k + 1]! * w.y + pos[k + 2]! * w.z - mid;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return lo > most || hi < -most;
  };
  for (let i = 0; i + 8 < pos.length; i += 9) {
    if (apart(i, right, a, half) || apart(i, up, b, halfUp)) continue;
    for (let k = 0; k < 3; k++) out[n++] = i / 3 + k;
  }
  return n;
}

/** Picks them for the fine picture as it is aimed now (`right` and `up` are still that aim's). */
function pick(of: THREE.BufferGeometry, c: THREE.OrthographicCamera, x: number, z: number, tall: number) {
  if (picked && picked.of === of && picked.up === tall && Math.hypot(x - picked.x, z - picked.z) < PICK) return;
  const pos = of.getAttribute("position") as THREE.BufferAttribute;
  if (picked?.of !== of) {
    // (The points are the wide picture's too: they stay on the card.)
    close.geometry.deleteAttribute("position");
    close.geometry.dispose();
    close.geometry = new THREE.BufferGeometry();
    close.geometry.setAttribute("position", pos);
    close.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(pos.count), 1).setUsage(THREE.DynamicDrawUsage));
  }
  picked = { x, z, up: tall, of };
  const ix = close.geometry.index!, more = PICK + 1;
  close.geometry.setDrawRange(0, landing(pos.array, right, up, c.position.dot(right), c.position.dot(up), c.right + more, c.top + more, ix.array as Uint32Array));
  ix.needsUpdate = true;
}
/** Where the still picture was taken from, and of what. */
let had: { x: number; z: number; up: number; of: THREE.BufferGeometry } | null = null;

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const [right, up, mid] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** Points a shadow camera at the ground round x, z, its picture held on whole pixels. `tall` feet of the world above count. */
function aim(m: Map, x: number, z: number, reach: number, tall: number, out: THREE.Matrix4) {
  const L = SUNU.sunWay.value;
  right.set(0, 1, 0).cross(L).normalize();
  up.crossVectors(L, right).normalize();
  // (Shadow is only asked for within `reach` round the middle: a circle. The square round it cost a third of the sharpness, seen where an edge runs right before the camera.)
  const half = reach * Math.hypot(right.x, right.z);
  const flat = reach * Math.hypot(up.x, up.z);
  const halfUp = flat + Math.abs(up.y) * tall * 0.5;
  const px = (2 * half) / m.target.width, py = (2 * halfUp) / m.target.height;
  mid.set(x, tall * 0.5, z);
  const [a, b] = [mid.dot(right), mid.dot(up)];
  mid.addScaledVector(right, Math.round(a / px) * px - a).addScaledVector(up, Math.round(b / py) * py - b);
  const c = m.cam;
  c.left = -half;
  c.right = half;
  c.top = halfUp;
  c.bottom = -halfUp;
  c.position.copy(mid).addScaledVector(L, 450);
  c.up.copy(up);
  c.lookAt(mid);
  c.updateMatrixWorld(true);
  c.updateProjectionMatrix();
  out.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
}

function shoot(r: THREE.WebGLRenderer, m: Map, what: THREE.Object3D[]) {
  r.setRenderTarget(m.target);
  r.clear();
  probe.children = what;
  r.render(probe, m.cam);
  probe.children = [];
}

/** Those who move and throw a real shadow (he, for now). */
const moving = new Set<THREE.Object3D>();
const toes = new WeakMap<THREE.Object3D, THREE.Object3D[]>();
export function sunHim(root: THREE.Object3D, bones: readonly THREE.Object3D[]) {
  moving.add(root);
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) selfOf(m).value = 1;
  });
  // (The bones carry no names: the two feet are known by their place in the list.)
  toes.set(root, [bones[BONES.indexOf("footp")]!, bones[BONES.indexOf("footn")]!]);
}

/**
 * What throws his shadow: him again with a tenth or so of the triangles, the points near one another taken as one. On a shadow map some
 * thirty dots to the foot it is the same shape, and his whole body is not drawn twice. The same bones move it.
 */
const stands = new WeakMap<THREE.Object3D, [THREE.Mesh, THREE.Mesh][]>();
function standInFor(him: THREE.Object3D): THREE.Mesh[] {
  let two = stands.get(him);
  if (!two) {
    const made: [THREE.Mesh, THREE.Mesh][] = [];
    him.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      let g = m.geometry;
      if (m.isSkinnedMesh) {
        g.computeBoundingBox();
        const cell = (g.boundingBox!.max.y - g.boundingBox!.min.y) / 45;
        const [p, bone, ix] = [g.getAttribute("position"), g.getAttribute("skinIndex"), g.index];
        const one = new Map<string, number>();
        const first = Array.from({ length: p.count }, (_, i) => {
          const key = `${Math.round(p.getX(i) / cell)},${Math.round(p.getY(i) / cell)},${Math.round(p.getZ(i) / cell)},${bone.getX(i)}`;
          return one.get(key) ?? (one.set(key, i), i);
        });
        const tris: number[] = [];
        for (let i = 0; i < (ix ? ix.count : p.count); i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => first[ix ? ix.getX(i + k) : i + k]!) as [number, number, number];
          if (a !== b && b !== c && a !== c) tris.push(a, b, c);
        }
        g = new THREE.BufferGeometry();
        for (const name of ["position", "skinIndex", "skinWeight"]) g.setAttribute(name, m.geometry.getAttribute(name));
        g.setIndex(tris);
      }
      let thin: THREE.Mesh = new THREE.Mesh(g, blind);
      if (m.isSkinnedMesh) {
        const s = new THREE.SkinnedMesh(g, blind);
        s.bind(m.skeleton, m.bindMatrix);
        thin = s;
      }
      thin.frustumCulled = false;
      made.push([m, thin]);
    });
    stands.set(him, (two = made));
  }
  return two.filter(([m]) => m.visible).map(([m, thin]) => {
    thin.matrixWorld.copy(m.matrixWorld);
    if ((thin as THREE.SkinnedMesh).isSkinnedMesh) (thin as THREE.SkinnedMesh).bindMatrixInverse.copy((m as THREE.SkinnedMesh).bindMatrixInverse);
    return thin;
  });
}

/** Where his feet are now, if he is in this scene. */
function feetOf(scene: THREE.Scene) {
  const at = SUNU.sunFeet.value;
  at.forEach((v) => v.set(0, -99, 0));
  for (const o of moving) {
    let top: THREE.Object3D = o;
    while (top.parent) top = top.parent;
    if (top !== scene) continue;
    const two = toes.get(o) ?? [];
    two.forEach((b, i) => at[i]!.setFromMatrixPosition(b.matrixWorld).setY(o.position.y));
    // (A body whose feet have other names: a spot each side of where he stands.)
    if (two.length < 2) at.forEach((v, i) => v.set(o.position.x + Math.cos(o.rotation.y) * (i ? 0.4 : -0.4), o.position.y, o.position.z - Math.sin(o.rotation.y) * (i ? 0.4 : -0.4)));
  }
}

/** A street's ground carries what casts on it and the way to its sun. */
const casterOf = new WeakMap<THREE.Scene, THREE.Object3D>();
function groundIn(scene: THREE.Scene): THREE.Object3D | undefined {
  let g = casterOf.get(scene);
  if (!g || !g.parent) {
    g = undefined;
    scene.traverseVisible((o) => void (o.userData["sunStill"] && (g = o)));
    if (g) casterOf.set(scene, g);
  }
  return g;
}

/**
 * Before each picture: the shadow maps round where he is (or a little ahead of the camera where nobody is). `sun` is the way
 * to the sun comes with the ground; by night there is none.
 */
export function sunPass(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, night: boolean) {
  feetOf(scene);
  SUNU.sunDrift.value = LIVING ? (performance.now() / 1000) % 3600 : -1;
  // (The two shadow pictures are made and wiped even at night: every material that takes the shadow is handed them, and a town that
  // starts after dark would otherwise hand it nothing, and nothing with a shadow would be drawn at all.)
  maps ??= { still: make(1536), live: make(LIVE_DOTS) };
  if (!wiped.has(r)) {
    wiped.add(r);
    const was = r.getRenderTarget();
    shoot(r, maps.still, []);
    shoot(r, maps.live, []);
    r.setRenderTarget(was);
    SUNU.sunStill.value = maps.still.target.depthTexture;
    SUNU.sunLive.value = maps.live.target.depthTexture;
    had = null;
  }
  const ground = on && FINE.sun && !night ? groundIn(scene) : undefined;
  if (!ground) return void (SUNU.sunOn.value = 0);
  const of = ground.userData["sunStill"] as THREE.BufferGeometry;
  SUNU.sunWay.value.copy(ground.userData["sunWay"] as THREE.Vector3);
  // (The same side of the sky, but stood round to the side and never lower than HIGH: it grazes one row of houses, so that
  // awnings and signs lay their shadows down the wall, and leaves the other row in shade.)
  const way = SUNU.sunWay.value;
  const high = Math.min(1, Math.max(0, (DUSK.sun.value - 0.5) * 2)), tall = Math.round((LOW + (HIGH - LOW) * high * high * (3 - 2 * high)) / FINE_STEP) * FINE_STEP;
  // (`sunAcross`, a street's own: at most so many feet of shadow across it for a foot of height. Where a big house stands on the sunny side the whole road lay in its shade.)
  const aside = Math.min(ASIDE_LOW + ((ASIDE - ASIDE_LOW) * (tall - LOW)) / (HIGH - LOW), tall * ((ground.userData["sunAcross"] as number | undefined) ?? 9));
  way.set(Math.sign(way.x || 1) * aside, 0, Math.sign(way.z || -1) * Math.sqrt(1 - aside * aside));
  way.setY(tall).normalize();
  let him: THREE.Object3D | undefined;
  for (const o of moving) {
    let top: THREE.Object3D = o;
    while (top.parent) top = top.parent;
    if (top === scene) him = o;
    else if (!o.parent) moving.delete(o);
  }
  if (him) mid.copy(him.position);
  else cam.getWorldDirection(mid).setY(0).normalize().multiplyScalar(24).add(cam.position);
  const [x, z] = [mid.x, mid.z];
  const target = r.getRenderTarget();
  if (!had || had.of !== of || had.up !== tall || Math.hypot(x - had.x, z - had.z) > AGAIN) {
    had = { x, z, up: tall, of };
    still.geometry = of;
    takesSun(scene);
    aim(maps.still, x, z, REACH + AGAIN, 40, SUNU.sunStillM.value);
    shoot(r, maps.still, [still]);
  }
  // (less=shadow: the fine picture is kept for every second picture, aim and all.)
  if (LESS.has("shadow") && him && had && (odd = !odd) && SUNU.sunOn.value === 1) {
    r.setRenderTarget(target);
    SUNU.sunMid.value.set(x, z);
    return;
  }
  aim(maps.live, x, z, NEAR, 8, SUNU.sunLiveM.value);
  if (him) him.updateMatrixWorld(true);
  // (A slow phone, the ladder's first step: what moves casts nothing; what stands still keeps its shadow.)
  // (There the wide picture has it all again.)
  SUNU.sunNear.value = him && FINE.sunLive ? 1 : 0;
  // (Only what lands in it, not the whole street once more every picture.)
  if (him && FINE.sunLive) pick(of, maps.live.cam, x, z, tall);
  shoot(r, maps.live, him && FINE.sunLive ? [...standInFor(him), close] : []);
  r.setRenderTarget(target);
  SUNU.sunStill.value = maps.still.target.depthTexture;
  SUNU.sunLive.value = maps.live.target.depthTexture;
  SUNU.sunMid.value.set(x, z);
  SUNU.sunOn.value = 1;
}

/** 1 on his own materials only: the side of him the sun is on is lit up (sunHim). */
export const selfOf = (m: THREE.Material): { value: number } => (m.userData["sunSelf"] ??= { value: 0 }) as { value: number };

/**
 * His sunny side, brighter, with a warm line down that outline: nothing is ever made darker, and the face of him keeps the
 * colour he picked. Less on what is already light, or a cream shirt burns out. Gone in a house's shadow and after dark.
 */
const SUN_SIDE = `if (sunSelf > 0.5 && sunOn > 0.5) {
    float side = clamp((viewMatrix * vec4(sunWay, 0.0)).x * 4.0, -1.0, 1.0);
    float lit = smoothstep(-0.15, 0.8, dot(normal, normalize(vec3(side * 0.9, 0.35, 0.25)))) * (1.0 - sunK);
    gl_FragColor.rgb *= 1.0 + 0.8 * lit * (1.0 - 0.6 * smoothstep(0.55, 0.95, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))));
    float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 1.6) * smoothstep(0.1, 0.75, normal.x * side) * (1.0 - sunK);
    gl_FragColor.rgb += (gl_FragColor.rgb * 0.7 + 0.1) * rim * vec3(1.0, 0.82, 0.52);
  }`;

/** Makes a lit material (people, him) take the shadow. Safe to call twice. */
export function takesSun(root: THREE.Object3D) {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      if (m.userData["sun"] || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
      m.userData["sun"] = true;
      const [was, key] = [m.onBeforeCompile.bind(m), m.customProgramCacheKey.bind(m)];
      m.onBeforeCompile = (s, r) => {
        was(s, r);
        Object.assign(s.uniforms, SUNU, { sunSelf: selfOf(m) });
        s.vertexShader = "varying vec3 vSunW;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n  vSunW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        // (On him the whole body darkens in a house's shadow, whichever way a piece of him looks.)
        s.fragmentShader = "varying vec3 vSunW;\nuniform float sunSelf;\n" + SUN_HEAD + s.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  float sunK = sunShade(vSunW, vSunW + sunWay * 0.45);\n  gl_FragColor.rgb *= mix(vec3(1.0), SUN_SHADE, sunK);\n  " + SUN_SIDE);
      };
      m.customProgramCacheKey = () => key() + "|sun";
      m.needsUpdate = true;
    }
  });
}
