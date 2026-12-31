// People never move the camera: whoever stands between it and him, or right at the lens, fades away (a fine weave of holes) and comes back.
// Always the WHOLE of somebody, by one number: body, hair, what they hold, their dog, their dark on the ground, their words. (Decided dot by
// dot it left a hand in the air, a cooler without its man.) The same for what stands about, a bench, a board, a palm: whole.ts finds the pieces.
import { eachPicture, softly } from "./soft";
import * as THREE from "three";

/** Where the middle of him is (x, y, z), and whether it counts (w). One for all the people's paint. */
export const GHOST = { value: new THREE.Vector4(0, 0, 0, 0) };
export const ghostAt = (x: number, y: number, z: number): void => void GHOST.value.set(x, y + 3.2, z, 1);
export const ghostOff = (): void => void (GHOST.value.w = 0);

/** Nearer the camera than this (feet, to the middle of them) somebody is gone altogether, wherever in the picture. */
export const BESIDE = 4.3;
/** So much of the picture somebody's head and chest may cover while nearer than he is (and so much when they have gone, before they are back). */
export const BIG = 0.06, BIG_BACK = 0.045;
/** The lens, taken once a picture: which way it looks (one foot along), how tall its view is (1 / tan of half the angle) and how wide the picture for its height. */
export interface Lens { x: number; y: number; z: number; fy: number; aspect: number }
/** How much of the picture (0 to 1) the head and chest of somebody who stands at `p` cover. */
export function covers(p: V, eye: V, l: Lens): number {
  const x = p.x - eye.x, y = p.y + 4.8 - eye.y, z = p.z - eye.z, depth = x * l.x + y * l.y + z * l.z;
  if (depth < 0.5) return 0;
  const flat = Math.hypot(l.x, l.z) || 1, rx = -l.z / flat, rz = l.x / flat;
  // (Across the picture, then up it: -1 to 1 each way.)
  const cx = ((x * rx + z * rz) / depth) * (l.fy / l.aspect), cy = ((y * flat - (x * l.x + z * l.z) * (l.y / flat)) / depth) * l.fy;
  const hw = (1.1 / depth) * (l.fy / l.aspect), hh = (1.5 / depth) * l.fy;
  const seen = (c: number, h: number) => Math.max(0, Math.min(1, c + h) - Math.max(-1, c - h));
  return (seen(cx, hw) * seen(cy, hh)) / 4;
}
/** How long it takes to go or to come back (seconds). */
export const FADE = 0.22;
/** The weave: a dot is drawn while the number is above it. At 0 none is, at 1 all are. */
const WEAVE = "fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))";
export const wholeBody = (k: string): string => `if (${k} <= ${WEAVE}) discard;`;
// (People go and come as glass does, smoothly, not in dots: all of somebody by one number that the paint is laid on by. At none, nothing of them.)
export const goneBody = (k: string): string => `if (${k} <= 0.0) discard;`;
/** Set once on a paint, before it is first made. Paint that is already see-through keeps the weave: the answer is false. */
export function glassy(mat: THREE.Material): boolean {
  if (mat.transparent || mat.blending !== THREE.NormalBlending) return false;
  Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendAlpha: 1, forceSinglePass: true });
  return true;
}
/**
 * How much of them is there, told to their paints. Blended, and among the see-through things, only while it isn't all: else laid on solid, since blending
 * left on keeps a phone's chip from skipping what is hidden. (Off as NoBlending, never Normal: with that the paint would be put together anew.)
 */
const shade = (mats: readonly THREE.Material[], k: number): void => {
  for (const m of mats) (m.blendAlpha = k), (m.transparent = k < 1), (m.blending = k < 1 ? THREE.CustomBlending : THREE.NoBlending);
};

// ── what is far too long to go as one (a row of houses, a rail along the whole street): dot by dot, as before
export const GHOST_HEAD = "uniform vec4 uGhost; varying float vGo;";
/** `q`: the point being painted, as the camera sees it. */
export const ghostBody = (q: string): string => `
    if (vGo < 1.5) { ${wholeBody("vGo")} }
    else if (uGhost.w > 0.5) {
      vec3 gq = ${q}; vec3 gh = (viewMatrix * vec4(uGhost.xyz, 1.0)).xyz;
      if (length(gq) < ${BESIDE.toFixed(1)}) discard;
      if (-gq.z < -gh.z - 2.0) {
        vec2 off = gq.xy * (gh.z / gq.z) - gh.xy;
        float over = (1.0 - smoothstep(0.82, 1.06, length(off / vec2(2.7, off.y < 0.0 ? 3.4 : 4.7)))) * smoothstep(2.0, 3.0, -gh.z + gq.z);
        if (over > ${WEAVE}) discard;
      }
    }`;
/** Each piece of the street has a number (0: none) and its place in this small picture says how much of it is there. */
export const PIECES = 4096;
const there = new Uint8Array(PIECES * 4).fill(255);
export const THINGS = { value: new THREE.DataTexture(there, 64, PIECES / 64, THREE.RGBAFormat, THREE.UnsignedByteType) };
THINGS.value.minFilter = THINGS.value.magFilter = THREE.NearestFilter;
THINGS.value.needsUpdate = true;
export const THING_HEAD = "attribute float aThing; uniform sampler2D uThings; varying float vGo;";
export const THING_BODY = "{ int thing = int(aThing + 0.5); vGo = thing > 0 ? texelFetch(uThings, ivec2(thing & 63, thing >> 6), 0).r : 2.0; }";

// ── who goes, who stays ─────────────────────────────────────────────────────
interface V { x: number; y: number; z: number }
/**
 * Should somebody who stands at `p` (their feet) be gone? At the lens; or between the lens and him, over him in the picture. `was`: they are
 * gone already: then a little more room before they come back, or somebody walking along the edge would flicker.
 */
export function goes(p: V, eye: V, him: V | null, was: boolean, /** How far they and what is theirs reach (feet). */ reach = 0, lens?: Lens): boolean {
  if (!him) return false;
  const more = was ? 0.8 : 0, high = 6.3;
  const over = Math.max(0, eye.y - p.y - high, p.y - eye.y), flat = Math.hypot(p.x - eye.x, p.z - eye.z);
  if (Math.hypot(flat, over) < BESIDE + reach + more) return true;
  // (Beside the line to him, and yet a head over a corner of the picture and the stick: nearer than he is and big, they go too.)
  if (lens && (p.x - eye.x) * lens.x + (p.z - eye.z) * lens.z < (him.x - eye.x) * lens.x + (him.z - eye.z) * lens.z - 2 && covers(p, eye, lens) > (was ? BIG_BACK : BIG)) return true;
  const [dx, dz] = [him.x - eye.x, him.z - eye.z], long = Math.hypot(dx, dz);
  if (long < 1e-3) return false;
  const along = ((p.x - eye.x) * dx + (p.z - eye.z) * dz) / long, f = along / long;
  if (along < 0 || along > long - 2 + more * 0.6) return false;
  // (As wide as they are, and he as he is seen at that distance.)
  if (Math.abs((p.x - eye.x) * dz - (p.z - eye.z) * dx) / long > 1.2 + 1.5 * f + more * 0.7) return false;
  const line = eye.y + (him.y - eye.y) * f, half = 3.4 * f + 0.4 + more * 0.5;
  return p.y < line + half && p.y + high > line - half;
}
/** A thing somebody has in their hands or on their lap (a guitar): up off the ground, no bigger than that. It goes by them, not by itself. */
const held = (b: Box) => b[2] > 1.2 && b[3] < 6 && b[1] - b[0] < 3.2 && b[5] - b[4] < 3.2;
/** The same for a thing, by the box it fills. */
export type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
export function thingGoes(b: Box, eye: V, him: V | null, was: boolean): boolean {
  if (!him) return false;
  const more = was ? 0.7 : 0;
  const d = (v: number, a: number, c: number) => Math.max(a - v, 0, v - c);
  if (Math.hypot(d(eye.x, b[0], b[1]), d(eye.y, b[2], b[3]), d(eye.z, b[4], b[5])) < 3.6 + more) return true;
  // From the lens to his middle: does it meet the box, made as much wider as he is, and well before him?
  const at = [eye.x, eye.y, eye.z], to = [him.x - eye.x, him.y - eye.y, him.z - eye.z], long = Math.hypot(...(to as [number, number, number])) || 1;
  let [lo, hi] = [0, 1];
  for (const i of [0, 1, 2]) {
    const wide = (i === 1 ? 0.8 : 0.6) + more * 0.4, [a, c] = [b[i * 2]! - wide - at[i]!, b[i * 2 + 1]! + wide - at[i]!];
    if (Math.abs(to[i]!) < 1e-6) {
      if (a > 0 || c < 0) return false;
      continue;
    }
    const [s, e] = [a / to[i]!, c / to[i]!];
    (lo = Math.max(lo, Math.min(s, e))), (hi = Math.min(hi, Math.max(s, e)));
  }
  return lo <= hi && lo * long < long - 2.6 + more;
}
/**
 * A trunk or a pole close before the lens that isn't quite in front of him, but in front of the street he looks at: nearer than he is, and in the middle part of the picture.
 * (Things as slim as that only: a bench or a stall beside him is what he came to see. It goes altogether: a third of it left was a wire screen before the street.)
 */
export function bars(b: Box, eye: V, him: V | null, was: boolean): boolean {
  if (him && PARKED.has(b)) return parkedGoes(b, eye, him, was);
  if (!him || b[2] > 1.5 || b[3] - b[2] < 8 || Math.max(b[1] - b[0], b[5] - b[4]) > 6) return false;
  const [x, z] = [(b[0] + b[1]) / 2 - eye.x, (b[4] + b[5]) / 2 - eye.z], [dx, dz] = [him.x - eye.x, him.z - eye.z], long = Math.hypot(dx, dz) || 1, more = was ? 1 : 0;
  const along = (x * dx + z * dz) / long, off = Math.abs(x * dz - z * dx) / long;
  return along > 0.5 && along < Math.min(12, long) + 2.5 * more && off < along * (0.4 + 0.25 * more) + 0.4 + 0.6 * more;
}
/** Parked cars and carts, each as the one box it stands in (whole.ts): too long or broad to count as a trunk, and they filled a third of the picture. */
export const PARKED = new WeakSet<Box>();
/** Close before the lens and nearer than he is: it lets the street through, as a trunk does. */
export function parkedGoes(b: Box, eye: V, him: V, was: boolean): boolean {
  const [nx, nz] = [Math.max(b[0], Math.min(b[1], eye.x)) - eye.x, Math.max(b[4], Math.min(b[5], eye.z)) - eye.z];
  const [dx, dz] = [him.x - eye.x, him.z - eye.z], long = Math.hypot(dx, dz) || 1, along = (nx * dx + nz * dz) / long;
  return Math.hypot(nx, nz) < (was ? 14.5 : 13) && along > -2 && along < long - (was ? 0 : 1);
}
/** One step of the number toward where it belongs. */
export const fades = (k: number, gone: boolean, dt: number): number => (gone ? Math.max(0, k - dt / FADE) : Math.min(1, k + dt / FADE));

interface One { root: WeakRef<THREE.Object3D>; k: { value: number }; gone: boolean; reach: number; drawn: boolean; glass: THREE.Material[] }
/** The plain ones (figures.ts), many in one draw: a number each. */
export interface Many { readonly at: readonly THREE.Vector4[]; readonly body: readonly THREE.Vector4[]; readonly whole: number[]; /** Told whether any of them is on the way out or back: only then does their one draw blend. */ fading?(some: boolean): void }
const people = new Set<One>(), crowds = new Set<{ of: WeakRef<Many>; gone: boolean[] }>();
const known = new WeakMap<THREE.Object3D, One>();
const boxes: (Box | undefined)[] = [], goneThing: boolean[] = [], barThing: boolean[] = [], calm: number[] = [], back: number[] = [];
/** A trunk or a pole that has gone comes back only when it has been out of the way this long (seconds): a thumb that swings the camera to and fro would make it come and go. */
const STAYS = 1.6;
export const crowd = (m: Many): void => void crowds.add({ of: new WeakRef(m), gone: [] });
/** Numbers for pieces of a street; the answer gives them back. */
export function pieces(list: readonly Box[]): { first: number[]; free(): void } {
  const mine: number[] = [];
  let i = 1;
  for (const b of list) {
    while (i < PIECES && boxes[i]) i++;
    if (i >= PIECES) (mine.push(0));
    else (boxes[i] = b), (goneThing[i] = false), (barThing[i] = false), (calm[i] = back[i] = 9), (there[i * 4] = 255), mine.push(i);
  }
  THINGS.value.needsUpdate = true;
  return { first: mine, free: () => void mine.forEach((n) => n && ((boxes[n] = undefined), (there[n * 4] = 255))) };
}
const spot = new THREE.Vector3(), him = { x: 0, y: 0, z: 0 };
/** Everybody's number for this picture. */
export function ghostStep(eye: V, dt: number, lens?: Lens): void {
  const g = GHOST.value, h = g.w > 0.5 ? ((him.x = g.x), (him.y = g.y), (him.z = g.z), him) : null;
  for (const o of people) {
    const root = o.root.deref();
    if (!root) {
      people.delete(o);
      continue;
    }
    root.getWorldPosition(spot);
    o.gone = goes(spot, eye, h, o.gone, o.reach, lens);
    // (Who wasn't drawn a moment ago is simply there, or not.)
    o.k.value = root.visible && !o.drawn ? (o.gone ? 0 : 1) : fades(o.k.value, o.gone, dt);
    o.drawn = root.visible;
    shade(o.glass, o.k.value);
  }
  for (const c of crowds) {
    const m = c.of.deref();
    if (!m) {
      crowds.delete(c);
      continue;
    }
    m.at.forEach((a, i) => {
      const gone = (c.gone[i] = goes(spot.set(a.x, m.body[i]!.z, a.y), eye, h, !!c.gone[i], 0, lens));
      m.whole[i] = fades(m.whole[i]!, gone, dt);
    });
    m.fading?.(m.whole.some((k) => k > 0 && k < 1));
  }
  stand();
  let told = false;
  for (let i = 1; i < boxes.length; i++) {
    const b = boxes[i];
    if (!b) continue;
    // (Theirs: exactly as much of it as of them.)
    const his = held(b) ? ownerAt((b[0] + b[1]) / 2, (b[4] + b[5]) / 2) : null;
    if (his !== null) {
      const k = Math.round(his * 255);
      goneThing[i] = his < 0.5;
      if (there[i * 4] !== k) (there[i * 4] = k), (told = true);
      continue;
    }
    const gone = (goneThing[i] = thingGoes(b, eye, h, !!goneThing[i])), was = there[i * 4]!;
    // (Just back: it stands a moment before it goes again, unless it is right between.)
    back[i] = was === 255 ? (back[i] ?? 9) + dt : 0;
    const bar = (barThing[i] = bars(b, eye, h, !!barThing[i]) && (was < 255 || back[i]! > 0.7)), slim = b[2] <= 1.5 && b[3] - b[2] >= 8 && Math.max(b[1] - b[0], b[5] - b[4]) <= 6;
    calm[i] = gone || bar ? 0 : (calm[i] ?? 9) + dt;
    const away = gone || bar || (slim && was < 255 && calm[i]! < STAYS && dt < 0.9);
    if (was === (away ? 0 : 255)) continue;
    there[i * 4] = Math.round(fades(was / 255, away, dt) * 255);
    told = true;
  }
  if (told) THINGS.value.needsUpdate = true;
}
/**
 * Where everybody stands and how much of each is there, taken once a picture (three numbers each). Asked afresh for every chair, shadow and
 * bubble it cost 0.6 ms of every picture: each asking placed every person in the world again.
 */
const at: number[] = [];
function stand(): void {
  at.length = 0;
  for (const o of people) {
    const root = o.root.deref();
    if (root?.visible) at.push(root.getWorldPosition(spot).x, spot.z, o.k.value);
  }
  for (const c of crowds) {
    const m = c.of.deref();
    if (m) for (let i = 0; i < m.at.length; i++) if (m.body[i]!.x > 0) at.push(m.at[i]!.x, m.at[i]!.y, m.whole[i]!);
  }
}
/** How much of the nearest who stands here is there; null: nobody does. */
function ownerAt(x: number, z: number, near = 1.1): number | null {
  let [k, best] = [null as number | null, near * near];
  for (let i = 0; i < at.length; i += 3) {
    const dx = at[i]! - x, dz = at[i + 1]! - z, d = dx * dx + dz * dz;
    if (d < best) (best = d), (k = at[i + 2]!);
  }
  return k;
}
/** How much of whoever stands here is there (for their dark on the ground, and their words). 1: nobody stands here, or all of them. */
export const wholeAt = (x: number, z: number): number => ownerAt(x, z) ?? 1;
let before = -1;
const ahead = new THREE.Vector3(), LENS: Lens = { x: 0, y: 0, z: -1, fy: 1, aspect: 1 };
eachPicture.add((cam) => {
  const now = performance.now(), dt = before < 0 ? 1 : (now - before) / 1000;
  before = now;
  const lens = cam as THREE.PerspectiveCamera;
  if (lens.isPerspectiveCamera) {
    cam.getWorldDirection(ahead);
    (LENS.x = ahead.x), (LENS.y = ahead.y), (LENS.z = ahead.z), (LENS.fy = 1 / Math.tan((lens.fov * Math.PI) / 360)), (LENS.aspect = lens.aspect);
  }
  ghostStep(cam.position, dt > 0.5 ? 1 : dt, lens.isPerspectiveCamera ? LENS : undefined);
});

const done = new WeakMap<THREE.Material, One>();
const whole1 = (f: string, body = wholeBody) => "uniform float uWhole;\n" + f.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (m) => m + ` ${body("uWhole")}`);
/** For looking: what came of it. */
export const GHOSTS = { shared: 0, things: 0, ms: 0 };
(globalThis as { GHOSTS?: unknown }).GHOSTS = GHOSTS;
/** Somebody made in full: everything of theirs, whatever it is painted with, goes by their one number. Never his own body. */
export function ghostly(root: THREE.Object3D, reach = 0): void {
  // (Whoever is made for a street stands in its light too, dark corners and all: soft.ts.)
  softly(root);
  let one = known.get(root);
  if (!one) known.set(root, (one = { root: new WeakRef(root), k: { value: 1 }, gone: false, reach, drawn: false, glass: [] })), people.add(one);
  const who = one;
  root.traverse((o) => {
    for (const mat of [(o as THREE.Mesh).material].flat()) {
      if (!mat) continue;
      // (Paint shared with somebody else would go by the other's number: there should be none.)
      if (done.has(mat)) {
        if (done.get(mat) !== who) GHOSTS.shared++;
        continue;
      }
      done.set(mat, who);
      const [was, key] = [mat.onBeforeCompile, mat.customProgramCacheKey()], smooth = glassy(mat);
      if (smooth) who.glass.push(mat);
      mat.onBeforeCompile = function (sh, r) {
        was.call(this, sh, r);
        sh.uniforms["uWhole"] = who.k;
        sh.fragmentShader = whole1(sh.fragmentShader, smooth ? goneBody : wholeBody);
      };
      mat.customProgramCacheKey = () => key + (smooth ? "glass" : "ghost");
      mat.needsUpdate = true;
    }
  });
}
/** What somebody plain pushes or carries as a thing of its own (a hand truck): it goes by its owner's number. The answer tells it, once a picture, where they are. */
export function goesWith(root: THREE.Object3D): (x: number, z: number) => void {
  const k = { value: 1 };
  root.traverse((o) => {
    for (const mat of [(o as THREE.Mesh).material].flat()) {
      if (!mat) continue;
      const [was, key] = [mat.onBeforeCompile, mat.customProgramCacheKey()];
      mat.onBeforeCompile = function (sh, r) {
        was.call(this, sh, r);
        sh.uniforms["uWhole"] = k;
        sh.fragmentShader = whole1(sh.fragmentShader);
      };
      mat.customProgramCacheKey = () => key + "with";
      mat.needsUpdate = true;
    }
  });
  return (x, z) => void (k.value = wholeAt(x, z));
}
/** (For the test: is this material somebody else's too?) */
export const ownerOf = (m: THREE.Material): THREE.Object3D | undefined => done.get(m)?.root.deref();
