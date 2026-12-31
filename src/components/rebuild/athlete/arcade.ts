/**
 * The arcade player (docs/arcade-style.md), behind `arcadeOn()`: one man made from clay (scripts/athlete/arcade) on the same
 * 25 joints, with every face and body slider the creator has. He is one mesh and one draw: skin, eyes, solid hair, uniform,
 * gear and shoes, painted by one shader from where a place is on the resting man, so edges are always crisp. hero.ts hands
 * over to this file; everything that uses players stays the same. Colors here are paint, not app theme. Lengths are heights.
 */
import * as THREE from "three";
import { EDGE, EDGE_GLSL } from "./edge";
import { type Athlete, BI, fingerSkin, hostOf, shaper } from "./athlete";
import { ears } from "./ears";
import { even, rounded } from "./round";
import { through, under, wornBy } from "./fit-mend";
import type { HeroPart } from "./hero-data";
import { ARCADE_FILES, ARCADE_LEVELS, ARCADE_SHAPES, ARCADE_UP as UP } from "./arcade-data";
import { FLASH_COLS, INK_AT, INK_ROWS, inkFor, inkSpec, needsNew, NEW_AT } from "./arcade-ink";
import type { FootballKit } from "./hero-football";
import type { HeroSpec, Kit } from "./hero";
import { bandOf, sockTop, tailor, wearGear } from "./hero-gear";
import { MOUTH_FN, MOUTH_GLSL, MOUTH_MOVES } from "./mouth";
import { HAIR_GLSL, hairMap, type HairMap, LIP_Y, locks, mapUniforms, NOISE } from "./hero-hair";
import { fleshOf, type HairDef, heroOf, weightsOf } from "./hero-look";
import {
  clamp,
  HC,
  KIND,
  lerp,
  type Part,
  type Put,
  Sheet,
  Skull,
  smooth,
  tube,
  type V3,
} from "./hero-mesh";
import { nearCurls, type Stretch } from "./near-curls";

type Level = 0 | 1 | 2;
/** The sheet of tattoo drawings: one small picture for everybody, fetched the first time someone with ink stands there. */
const INK_FILE = "ink-14703d14.webp";
const INK_FILE_2 = "ink2-ee66de3f.webp";
const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
let sheet: THREE.DataTexture | undefined;
let inkReady: Promise<void> = Promise.resolve();
/** Which of the two files have been asked for. */
const asked = [false, false];
/** For pictures: the drawings are there when this is done. (`more`: the second sheet too.) */
export const loadInk = (more = false): Promise<void> => (flashSheet(more), inkReady);
function flashSheet(more = false): THREE.DataTexture {
  // Bare skin until it is there.
  if (!sheet) (sheet = new THREE.DataTexture(new Uint8Array(2), 1, 1, THREE.RGFormat)).needsUpdate = true;
  const t = sheet;
  if (typeof Image === "undefined" || typeof document === "undefined") return t;
  if (!asked[0]) fetchInk(t, 0);
  if (more && !asked[1]) fetchInk(t, 1);
  return t;
}
/** One file into its rows of the one picture: the first sheet's on top, the second's under them (its top half is the lines, its bottom half the shade). */
function fetchInk(t: THREE.DataTexture, which: 0 | 1) {
  asked[which] = true;
  const im = new Image();
  im.src = `/rebuild-data/arcade/${which ? INK_FILE_2 : INK_FILE}`;
  const had = inkReady;
  const one = im.decode().then(async () => {
    const [w, h] = [im.width, im.height / 2];
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = im.height;
    const c = cv.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(im, 0, 0);
    // (A strip at a time, with a breath between: read in one go it stood a slow phone still for a third of a second.)
    const mine = new Uint8Array(w * h * 2);
    for (let y = 0; y < h; y += 256) {
      if (y) await new Promise((ok) => setTimeout(ok));
      const rows = Math.min(256, h - y);
      const top = c.getImageData(0, y, w, rows).data, low = c.getImageData(0, y + h, w, rows).data;
      for (let i = 0, at = y * w; i < w * rows; i++) {
        mine[(at + i) * 2] = top[i * 4]!;
        mine[(at + i) * 2 + 1] = low[i * 4]!;
      }
    }
    // (The one picture is picked and written with no breath between: the other sheet may be coming in too.)
    const [cell, was] = [w / FLASH_COLS, t.image as { data: Uint8Array; width: number; height: number }];
    const all = was.width === w ? was.data : new Uint8Array(w * cell * INK_ROWS * 2);
    all.set(mine, (which ? (NEW_AT / FLASH_COLS) * cell * w : 0) * 2);
    cv.width = cv.height = 0;
    // (A new size needs a new place on the graphics chip.)
    t.dispose();
    t.image = { data: all, width: w, height: cell * INK_ROWS };
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
  }, () => void (asked[which] = false));
  inkReady = Promise.all([had, one]).then(() => undefined);
}
export interface Shaped extends Part {
  shapes: { at: Uint16Array; d: Int8Array; k: number }[];
  /** Corners of the places that were made round (round.ts): their shading is evened again after his own face. */
  coarse?: Set<number>;
}
type Parts = Record<string, Shaped>;
const men: (Parts | undefined)[] = [];
/** Football's own parts (pads, pants, helmet), three levels of them. */
const pads: (Parts | undefined)[] = [];
const waits: (Promise<void> | undefined)[] = [];
export const arcadeReady = (level: Level = 1, football = false) =>
  !!men[level] && (!football || !!pads[level]);
export const loadArcade = (level: Level = 1, football = false): Promise<void> =>
  // (With the finer players of a football game comes the finest helmet, for the few the camera sits behind.)
  Promise.all([load(level, false), football ? load(level, true) : null, football && level === 1 ? load(0, true) : null]).then(() => undefined);
function load(level: Level, football: boolean): Promise<void> {
  const n = level + (football ? 3 : 0);
  return (waits[n] ??= Promise.all([
    // (A line that went dead ends here, so that asking again asks anew.)
    fetch(`/rebuild-data/arcade/${ARCADE_FILES[n]}`, { signal: AbortSignal.timeout?.(45000) ?? null }).then((r) =>
      r.ok ? r.arrayBuffer() : Promise.reject(new Error(`arcade ${r.status}`)),
    ),
    // The letters on his shirt.
    typeof document === "undefined"
      ? null
      : Promise.race([document.fonts?.load(`700 40px "Barlow Condensed"`).catch(() => null), new Promise((ok) => setTimeout(ok, 8000))]),
  ])
    .then(([b]) => void ((football ? pads : men)[level] = decode(b, n)))
    .catch((e) => {
      waits[n] = undefined;
      throw e;
    }));
}
/**
 * The front of the jaw, the chin and the lower lip are part of the head. They came partly weighted to the neck: with his head tipped (two people
 * close, a look down) they stayed behind, and a mouth creased and a chin went to a point. The throat and the back of the jaw blend as before.
 */
export function jawWithHead(d: Pick<Shaped, "v" | "rest" | "bi" | "bw">): void {
  for (let i = 0; i < d.v; i++) {
    const k = smooth((d.rest[i * 3 + 1]! - UP - 0.855) / 0.01) * smooth((d.rest[i * 3 + 2]! - 0.015) / 0.03);
    if (k <= 0) continue;
    let neck = -1, head = -1;
    for (let j = i * 4; j < i * 4 + 4; j++) {
      if (!d.bw[j]) continue;
      if (d.bi[j] === BI.neck) neck = j;
      else if (d.bi[j] === BI.head) head = j;
    }
    if (neck < 0) continue;
    if (head < 0) {
      if (k > 0.5) d.bi[neck] = BI.head;
      continue;
    }
    const move = Math.round(d.bw[neck]! * k);
    d.bw[neck] = d.bw[neck]! - move;
    d.bw[head] = d.bw[head]! + move;
  }
}
export function decode(bin: ArrayBuffer, level: number, what: Record<string, HeroPart> = ARCADE_LEVELS[level]!): Parts {
  const out: Parts = {};
  for (const [name, { v, t, at, m }] of Object.entries(what)) {
    let o = at;
    const cut = (n: number) => bin.slice(o, (o += n));
    const rest = Float32Array.from(new Int16Array(cut(v * 6)), (x) => x / 30000);
    const uv = Float32Array.from(new Int16Array(cut(v * 4)), (x) => x / 20000);
    const ix = new Uint16Array(cut(t * 6));
    const nor = Float32Array.from(new Int8Array(cut(v * 3)), (x) => x / 127);
    const d: Shaped = {
      v,
      rest,
      pos: rest,
      nor,
      uv,
      ix,
      bi: new Uint8Array(cut(v * 4)),
      bw: new Uint8Array(cut(v * 4)),
      ao: new Uint8Array(cut(v)),
      a: new Uint8Array(cut(v)),
      b: new Uint8Array(cut(v)),
      shapes: [],
    };
    if (m !== undefined) {
      o = m;
      for (let k = 0; k < ARCADE_SHAPES.length; k++) {
        const [cnt] = new Uint32Array(cut(4));
        const [s] = new Float32Array(cut(4));
        const ids = new Uint16Array(cut(cnt! * 2));
        d.shapes.push({ at: ids, d: new Int8Array(cut(cnt! * 3)), k: s! / 127 });
        o += (4 - ((o - m) % 4)) % 4;
      }
    }
    // (Basketball shorts were cut nearly twice as deep as the thigh, front to back: at a run each leg of them stood off it like a
    // bell. Toward the hem they come in; the waist and seat are as they were.)
    if (name === "shorts") for (let i = 0; i < v; i++) {
      const u = Math.min(1, Math.max(0, (0.48 - rest[i * 3 + 1]!) / 0.12)), k = u * u * (3 - 2 * u);
      const c = Math.sign(rest[i * 3]!) * 0.068, x = rest[i * 3]!;
      rest[i * 3 + 2] = 0.01 + (rest[i * 3 + 2]! - 0.01) * (1 - 0.36 * k);
      // (The inner side of each leg stays where it is, or the two would open over nothing at the crotch.)
      if (Math.abs(x) > 0.068) rest[i * 3] = c + (x - c) * (1 - 0.22 * k);
    }
    if (name === "skin") fingerSkin(v, (i, k) => rest[i * 3 + k]!, d.bi, d.bw, "arcade"), jawWithHead(d);
    // (The biggest head is seen close: it has ears of its own shape, and its few large triangles on jaw and neck are made round.)
    out[name] = name === "skin" && level === 0 ? rounded(ears(d, UP), UP + 0.81) : d;
  }
  return out;
}
/** The part with his own face and build. */
export function shaped(d: Shaped, w: Partial<Record<string, number>>): Part {
  const pos = d.rest.slice();
  let any = false;
  ARCADE_SHAPES.forEach((k, n) => {
    const v = w[k];
    const s = d.shapes[n];
    if (!v || !s?.at.length) return;
    any = true;
    const f = s.k * v;
    for (let j = 0; j < s.at.length; j++) {
      const i = s.at[j]! * 3;
      pos[i] = pos[i]! + s.d[j * 3]! * f;
      pos[i + 1] = pos[i + 1]! + s.d[j * 3 + 1]! * f;
      pos[i + 2] = pos[i + 2]! + s.d[j * 3 + 2]! * f;
    }
  });
  if (!any) return d;
  const [n0, n1] = [new Float32Array(d.v * 3), new Float32Array(d.v * 3)];
  for (const [p, n] of [
    [d.rest, n0],
    [pos, n1],
  ] as const)
    for (let t = 0; t < d.ix.length; t += 3) {
      const [a, b, c] = [d.ix[t]! * 3, d.ix[t + 1]! * 3, d.ix[t + 2]! * 3];
      const [ux, uy, uz, vx, vy, vz] = [
        p[b]! - p[a]!,
        p[b + 1]! - p[a + 1]!,
        p[b + 2]! - p[a + 2]!,
        p[c]! - p[a]!,
        p[c + 1]! - p[a + 1]!,
        p[c + 2]! - p[a + 2]!,
      ];
      const q = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i + k]! += q[k]!;
    }
  // The smooth shading he was made with, turned as much as the surface under it turned.
  const nor = d.nor.slice();
  for (let i = 0; i < d.v * 3; i += 3) {
    const l0 = Math.hypot(n0[i]!, n0[i + 1]!, n0[i + 2]!);
    const l1 = Math.hypot(n1[i]!, n1[i + 1]!, n1[i + 2]!);
    if (!l0 || !l1) continue;
    const q = [0, 1, 2].map((k) => d.nor[i + k]! + n1[i + k]! / l1 - n0[i + k]! / l0);
    const l = Math.hypot(q[0]!, q[1]!, q[2]!) || 1;
    for (let k = 0; k < 3; k++) nor[i + k] = q[k]! / l;
  }
  // (His face bends the once flat places: no crease may show there.)
  if (d.coarse) even({ v: d.v, rest: d.rest, ix: d.ix, nor }, d.coarse, 6);
  return { ...d, pos, nor };
}

// ── what a corner is painted as (after hero-mesh's KIND) ────────────────────
export const K = {
  ...KIND,
  hair: 20,
  tie: 21,
  beard: 22,
  shorts: 23,
  sock: 24,
  fshirt: 25,
  fpants: 26,
  helmet: 27,
  cage: 28,
  cleat: 29,
} as const;

/** His parts, put together. Hair and what he wears on his head are made round the old head's place and ride up to his. */
export class Pile extends Sheet {
  mode: "raw" | "head" | "hair" = "raw";
  /** Hair goes in under a hat. */
  tuck: ((x: number, y: number, z: number) => V3) | undefined;
  override add(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    w: number,
    bi: ArrayLike<number>,
    bw: ArrayLike<number>,
    at: number,
    k0: number,
    k1: number,
    k2: number,
    k3: number,
    r0 = 0,
    r1 = 0,
    r2 = 0,
    r3 = 0,
  ): number {
    if (this.tuck && this.mode === "hair") [x, y, z] = this.tuck(x, y, z);
    if (this.mode !== "raw") {
      let h = 0;
      for (let q = 0; q < 4; q++) if (bi[at + q] === BI.head) h += bw[at + q]! / 255;
      y += UP * h;
      if (k3 >= 100) k3 -= 100;
      else if (this.mode === "hair" && k3 < K.hair) k3 = k3 === 3 ? K.tie : K.hair;
    }
    this.put(x, y, z, bi, bw, at, this.v);
    this.p.push(this.v[0]!, this.v[1]!, this.v[2]!);
    this.n.push(nx, ny, nz);
    this.uv.push(u, w);
    this.bi.push(bi[at]!, bi[at + 1]!, bi[at + 2]!, bi[at + 3]!);
    this.bw.push(bw[at]!, bw[at + 1]!, bw[at + 2]!, bw[at + 3]!);
    this.k.push(k0, k1, k2, k3);
    this.r.push(r0, r1, r2, r3);
    return this.p.length / 3 - 1;
  }
}

// ── hair: solid, chunky ─────────────────────────────────────────────────────

const HEAD4 = new Uint8Array([BI.head, 0, 0, 0]);
const ONE4 = new Uint8Array([255, 0, 0, 0]);
const rad = Math.PI / 180;
const lineAt = (m: HairMap, az: number, k: "x" | "y" | "z") => {
  const f = clamp(az / 5, 0, 35.99);
  const i = Math.floor(f);
  return lerp(m.lines[i]![k], m.lines[i + 1]![k], f - i);
};
/** The same hair ids, made fat enough to read from across the court. */
function bold(h: HairDef): HairDef {
  const l = h.locks;
  const o = { ...h };
  if (h.card) {
    const pony = h.card === "ponytail01";
    o.len = 0.012;
    o.side = 0.9;
    o.comb = 1;
    o.way = pony || h.v === "swept" ? "back" : "side";
    if (pony) o.locks = { n: 14, len: 0.12, r: 0.0085, go: "pony" };
    else if (h.v === "long") o.locks = { n: 46, len: 0.13, r: 0.0098, go: "ribbon" };
    else {
      [o.len, o.tuft, o.side] = [h.v === "messy" ? 0.02 : 0.019, 0.5, 1.15];
      if (h.v === "messy") [o.comb, o.tuft, o.way] = [0, 1, "front"];
    }
    delete o.card;
  } else if (l)
    o.locks = {
      ...l,
      n: Math.round(l.n * (l.go === "stand" ? 1.45 : l.go === "hang" ? 1.05 : 0.8)),
      r: l.r * (l.go === "stand" ? 1.4 : l.go === "hang" ? 1.55 : 1.6),
    };
  if (h.v === "mohawk") [o.way, o.len] = ["back", 0.028];
  return o;
}
const isCurly = (h: HairDef) =>
  (h.curl ?? 0) >= 0.8 && h.len > 0.0075 && !h.flat && !h.locks && !h.pat;
const isAfro = (h: HairDef) => isCurly(h) && (h.tuft ?? 0) < 0.6 && !h.strip;
/** The cuts seen as coils, not strands (the short fade, the afros, the high top, the two hawks): a grain that reads at a phone's size, a broken hairline, a fade skin comes through. */
const COILED = new Set(["short", "miniafro", "afro", "bigafro", "afrofade", "hightop", "frohawk", "mohawk"]);
const isCoiled = (h: HairDef) => COILED.has(h.v);
/** How far down from the crown reaches a height, going that way. */
function downTo(sk: Skull, az: number, y: number): number {
  let [a, b] = [0.05, 2.4];
  for (let n = 0; n < 14; n++) {
    const el = (a + b) / 2;
    if (sk.spot(az, el)[1] > y) a = el;
    else b = el;
  }
  return a;
}
/** Which way hair runs at a place: across the clumps, and along them (one clump is 1 wide). */
function flow(h: HairDef, x: number, y: number, z: number): [number, number] {
  const up = Math.max(0.004, y - 0.915);
  if (h.way === "side") return [z * 46 + (y - 0.95) * 10, x * 40];
  if (h.way === "back" || h.way === "front" || h.locks)
    return [Math.atan2(x, up) * 3.5, Math.atan2(-z, up) * 2.4];
  return [(Math.atan2(x, z - HC[2]) / Math.PI) * 11, Math.acos(clamp((y - 0.93) / 0.1, -1, 1)) * 2.4];
}
/** 1 on the back of a clump, 0 in the groove beside it (the paint draws the very same clumps). */
function clump(u: number, v: number): number {
  const f = u + 0.13 * Math.sin(v * 1.7 + Math.sin(u * 0.9) * 2);
  return Math.sqrt(Math.max(0, 1 - (Math.abs(f - Math.floor(f) - 0.5) * 2) ** 2));
}
/** How far his hair stands off his head at a place, before clumps and curls: round on top, coming in to nothing at its edge. */
function stand(h: HairDef, m: HairMap, sk: Skull, L0: number, az: number, el: number, s: V3, d: number) {
  const yy = s[1] + 0.012 * smooth(-s[2] / 0.05);
  const high = smooth((s[1] - 0.942) / 0.036);
  let L = L0;
  // An afro is round whatever head is under it.
  if (isAfro(h)) L = Math.max(L0 * 0.72, Math.min(L0 * 1.5, sk.at(0, 0) * 0.985 + L0 - sk.at(az, el)));
  else if (m.fade.x <= 0) L *= lerp((h.side ?? 1) * 0.76, 1, high);
  if (m.fade.x > 0) L *= lerp(0.06, 1, smooth((yy - m.fade.x) / (m.fade.y - m.fade.x)));
  const front = smooth((Math.cos(az) - 0.35) / 0.5);
  if (h.way === "front") L *= 1 + 0.45 * front * smooth((el - 0.5) / 0.5);
  if (h.way === "back") L *= 1 + 0.3 * front * smooth((1.3 - el) / 0.5);
  if (h.way === "side") L *= 1 + 0.45 * smooth((s[0] + 0.02) / 0.05) * high;
  if (h.strip || h.flat) return L;
  if (isAfro(h)) L *= 1 - 0.55 * smooth((Math.cos(az) + 0.1) / 0.7) * (1 - smooth(d / 0.05));
  // The edge rolls in: tighter at the front, longer down the back of his neck.
  const w = Math.min(0.06, 0.006 + L * 1.3);
  return L * lerp(isCurly(h) ? 0.1 : 0.28, 1, Math.sqrt(1 - (1 - clamp(d / w)) ** 2));
}
const dice2 = (a: number, e: number, seed: number) => ((Math.imul(a * 131 + e * 7919 + seed + 1, 2654435761) >>> 13) & 1023) / 1023;
function mop(
  g: Pile,
  sk: Skull,
  rest: Skull,
  m: HairMap,
  h: HairDef,
  level: Level,
  seed: number,
  band: ReturnType<typeof bandOf>,
  deepen: number,
) {
  const [A, E] = [
    [96, 44],
    [56, 26],
    [26, 13],
  ][level]!;
  const L0 = h.locks
    ? 0.0045
    : h.len < 0.003
      ? 0.0018
      : h.len < 0.0075
        ? 0.0052
        : h.len * 0.92 + 0.0035;
  const curly = isCurly(h);
  const coiled = isCoiled(h);
  const combed = !curly && !coiled && !h.flat && !h.pat && h.len > 0.0038;
  const P: (V3 | null)[] = [];
  const grown: number[] = [];
  const S0: V3[] = [];
  const run: [number, number][] = [];
  // Every column ends exactly on the hairline, so its edge is as clean as the paint's.
  const ends: number[] = [];
  for (let a = 0; a <= A!; a++) {
    const az = (a / A!) * Math.PI * 2 - Math.PI;
    // (A fade is paint below the place it thickens.)
    const low = m.fade.x > 0 ? lerp(m.fade.x, m.fade.y, 0.2) - 0.012 * smooth(-Math.cos(az) * 1.6) : 0;
    ends.push(
      h.strip ? 2.2 : Math.min(2.15, downTo(rest, az, Math.max(low, lineAt(m, Math.abs(az) / rad, "x")))),
    );
  }
  // (Behind the ears the neck starts: no column may drop far below its neighbours.)
  if (!h.strip)
    for (let round = 0; round < 3; round++) {
      const was = ends.slice();
      for (let a = 0; a <= A!; a++) {
        const near = [-3, -2, -1, 1, 2, 3]
          .map((k) => was[(a + k + A!) % A!]!)
          .sort((x, y) => x - y);
        ends[a] = Math.min(was[a]!, near[2]! + 0.09);
      }
    }
  // (Round the ears the columns caught on the ear itself and ended in square steps and tongues: there the edge is evened out, never lower than it was.)
  if (!h.strip)
    for (let round = 0; round < 4; round++) {
      const was = ends.slice();
      for (let a = 0; a <= A!; a++) {
        const side = Math.abs((a / A!) * 360 - 180);
        const w = smooth((side - 48) / 14) * smooth((140 - side) / 20);
        if (!w) continue;
        const span = Math.max(1, Math.round(A! / 32));
        let sum = 0;
        for (let k = -span; k <= span; k++) sum += was[(a + k + A!) % A!]!;
        ends[a] = lerp(was[a]!, Math.min(was[a]!, sum / (span * 2 + 1)), w);
      }
    }
  for (let e = 0; e <= E!; e++)
    for (let a = 0; a <= A!; a++) {
      const az = (a / A!) * Math.PI * 2 - Math.PI;
      const t = Math.min(1, e / (E! - 1));
      const el = ends[a]! * (1 - (1 - t) ** 1.35);
      const s = sk.spot(az, el);
      const s1 = rest.spot(az, el);
      const d = s1[1] - lineAt(m, Math.abs(az) / rad, "x");
      const dir: V3 = [Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el)];
      let L = stand(h, m, sk, L0, az, el, s, d);
      let deep = 1;
      const fl = flow(h, s1[0], s1[1], s1[2]);
      if (curly) {
        // (Seen between his curls.)
        L = Math.max(0.0022, L - deepen);
        deep = 0.5;
      } else if (combed) {
        const c = clump(fl[0], fl[1]);
        L *= 1 + (0.42 * c - 0.26) * smooth((el - 0.12) / 0.4) * (h.locks ? 0.4 : 1);
        deep = 0.45 + 0.55 * c;
      }
      if (h.pat === "rows") {
        const c = Math.abs(Math.sin(Math.atan2(s1[0], Math.max(0.004, s1[1] - 0.9)) * 8));
        L = 0.0016 + 0.0074 * Math.sqrt(c) * smooth((d + 0.001) / 0.008);
        deep = 1;
      }
      let [dx, dy, dz] = dir;
      if (h.flat) {
        const k = smooth((s[1] - 0.945) / 0.03);
        L = lerp(Math.min(L, 0.0085), Math.max(0.002, h.flat + 0.012 - s[1]), k);
        [dx, dy, dz] = [dx * lerp(1, 0.1, k), lerp(dy, 1, k), dz * lerp(1, 0.1, k)];
        // (The corner where top meets side is taken off.)
        L -= 0.02 * L * 4 * k * (1 - k) + 0.0035 * 4 * k * (1 - k);
      }
      if (band) {
        const by = s[1] - band.y(az);
        if (Math.abs(by) < band.half + 0.003) L = Math.min(L, 0.0012);
        else L *= 0.45 + 0.55 * smooth((Math.abs(by) - band.half) / 0.016);
      }
      if (h.strip) L *= Math.sqrt(clamp(1 - (s1[0] / (h.strip * 1.35)) ** 2));
      // A round edge at the hairline, then straight down into the skin.
      const k = clamp(((ends[a]! - el) * 0.08) / Math.min(0.012, 0.004 + L * 0.35));
      const out =
        e === E! || (h.strip && (L < 0.0012 || d < 0.004))
          ? h.strip
            ? -0.008
            : -0.0025
          : Math.max(band ? 0.0012 : 0.0034, (L + 0.0006) * (0.6 + 0.4 * Math.sqrt(1 - (1 - k) * (1 - k))));
      // Coils make a broken outline: each corner a little in or out (no triangle more).
      const rough = coiled && e > 0 && e < E! - 1 && out > 0 ? (dice2(a % A!, e, seed) - 0.5) * Math.min(h.strip ? 0.007 : 0.0034, out * (h.strip ? 0.65 : 0.4)) : 0;
      grown.push(out > 0 ? deep : e === E! && !h.strip ? 0.5 : 0);
      // (Coils are painted where they are, not where the head under them is: on a level top, a blade or the rolled edge the grain was
      // drawn out into streaks.)
      S0.push(coiled ? [s[0] + dx * out, s[1] + dy * out, s[2] + dz * out] : s1);
      // (A coil's paint needs no lie of the hair: it carries where on his head this is, so only the true hairline is broken, and nothing
      // of a mass that stands off the skin there.)
      run.push(coiled ? [s1[1] + 4 * Math.max(0, out - 0.005), Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) / rad] : fl);
      P.push([s[0] + dx * (out + rough), s[1] + dy * (out + rough), s[2] + dz * (out + rough)]);
    }
  const W = A! + 1;
  const base = g.size;
  const N = new Float32Array(P.length * 3);
  const tri: number[] = [];
  for (let e = 0; e < E!; e++)
    for (let a = 0; a < A!; a++) {
      const [i, j, k, l] = [e * W + a, e * W + a + 1, (e + 1) * W + a + 1, (e + 1) * W + a];
      if (h.strip && !grown[i] && !grown[j] && !grown[k] && !grown[l]) continue;
      tri.push(i, l, k, i, k, j);
    }
  for (let t = 0; t < tri.length; t += 3) {
    const [p, q, r] = [P[tri[t]!]!, P[tri[t + 1]!]!, P[tri[t + 2]!]!];
    const [u, v] = [
      [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      [r[0] - p[0], r[1] - p[1], r[2] - p[2]],
    ] as const;
    const c = [
      u[1]! * v[2]! - u[2]! * v[1]!,
      u[2]! * v[0]! - u[0]! * v[2]!,
      u[0]! * v[1]! - u[1]! * v[0]!,
    ];
    for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) N[tri[t + z]! * 3 + x]! += c[x]!;
  }
  // The seam at the back, and the crown.
  for (let e = 0; e <= E!; e++)
    for (let x = 0; x < 3; x++)
      N[e * W * 3 + x] = N[(e * W + A!) * 3 + x] = N[e * W * 3 + x]! + N[(e * W + A!) * 3 + x]!;
  for (let a = 0; a < W; a++) N.set([0, 1, 0], a * 3);
  P.forEach((p, i) => {
    const l = Math.hypot(N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!) || 1;
    const r = Math.hypot(p![0] - HC[0], p![1] - HC[1], p![2] - HC[2]);
    g.add(
      p![0],
      p![1],
      p![2],
      N[i * 3]! / l,
      N[i * 3 + 1]! / l,
      N[i * 3 + 2]! / l,
      run[i]![0],
      run[i]![1],
      HEAD4,
      ONE4,
      0,
      clamp(smooth((r - 0.078) / 0.03)) * 200,
      Math.round(grown[i]! * 255),
      combed ? 255 : 0,
      K.hair,
      S0[i]![0],
      S0[i]![1],
      S0[i]![2],
      1,
    );
  });
  for (const i of tri) g.ix.push(base + i);
  return ends;
}
/** Marks a corner of a sculpted lock or a curl for the paint. */
const LOCK = 2;
const CURL = 3;
/** Shading turned part of the way toward the shape of the whole head of hair, so it reads as one mass. */
function calm(g: Pile, from: number, k: number) {
  for (let i = from * 3; i < g.n.length; i += 3) {
    const d = [g.p[i]! - HC[0], g.p[i + 1]! - HC[1] - UP, g.p[i + 2]! - HC[2]];
    const l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1;
    const q = d.map((v, x) => lerp(g.n[i + x]!, v / l, k));
    const ql = Math.hypot(q[0]!, q[1]!, q[2]!) || 1;
    for (let x = 0; x < 3; x++) g.n[i + x] = q[x]! / ql;
  }
}
/** Long tapered locks lying in the mass of his hair, the way it is combed: they give it its outline. */
function sweep(
  g: Pile,
  sk: Skull,
  m: HairMap,
  h: HairDef,
  level: Level,
  seed: number,
  band: ReturnType<typeof bandOf>,
) {
  // Combed hair is one mass with grooves in it; only loose hair has locks of its own.
  if (!((h.tuft ?? 0) >= 0.95 && !(h.comb && h.comb > 0.5))) return;
  const spiky = true;
  const L = h.len * 0.92 + 0.0035;
  const short = h.len < 0.0105;
  const n = Math.round((spiky ? 110 : h.strip ? 260 : short ? 84 : 72) * [1, 0.62, 0][level]!);
  const [steps, sides] = [
    [7, 7],
    [5, 5],
    [3, 4],
  ][level] as [number, number];
  const from = g.size;
  const rnd = (i: number, k: number) =>
    (((Math.imul((i + 1) * 31 + k * 977 + seed, 2654435761) >>> 14) & 1023) / 1023) * 2 - 1;
  for (let i = 0; i < n; i++) {
    const el0 = Math.acos(1 - ((i + 0.5) / n) * 1.25);
    const az0 = i * 2.39996 + rnd(i, 1) * 0.12;
    const p0 = sk.spot(az0, el0);
    const deg = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / rad;
    const d0 = p0[1] - lineAt(m, deg(az0), "x");
    const full = stand(h, m, sk, L, az0, el0, p0, d0) / L;
    if (
      d0 < (Math.cos(az0) > 0.3 ? 0.012 : 0.007) ||
      full < 0.42 ||
      (h.strip && Math.abs(p0[0]) > h.strip * 1.1) ||
      (band && Math.abs(p0[1] - band.y(az0)) < band.half + 0.006)
    )
      continue;
    const way: V3 = spiky
      ? [p0[0] * 5 + rnd(i, 2) * 0.35, 0.1, h.way === "front" ? 0.75 : p0[2] * 5]
      : h.way === "front"
        ? [rnd(i, 2) * 0.14, 0, 1]
        : h.way === "back"
          ? [p0[0] * 3, 0, -1]
          : h.way === "side"
            ? [p0[0] > -0.022 ? 1 : -1, 0, 0.12]
            : [Math.sin(az0), -0.4, Math.cos(az0) * 0.8];
    const len = (spiky ? 0.034 : short ? 0.042 : 0.07) * (0.85 + 0.3 * rnd(i, 3)) + L * 0.6;
    const u = [p0[0] - HC[0], p0[1] - HC[1], p0[2] - HC[2]];
    const R = Math.hypot(u[0]!, u[1]!, u[2]!);
    const q = u.map((v) => v / R);
    const pts: V3[] = [];
    let side: V3 = [1, 0, 0];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const dot = way[0] * q[0]! + way[1] * q[1]! + way[2] * q[2]!;
      const tan = [way[0] - q[0]! * dot, way[1] - q[1]! * dot, way[2] - q[2]! * dot];
      const tl = Math.hypot(tan[0]!, tan[1]!, tan[2]!) || 1;
      if (!k)
        side = [
          (q[1]! * tan[2]! - q[2]! * tan[1]!) / tl,
          (q[2]! * tan[0]! - q[0]! * tan[2]!) / tl,
          (q[0]! * tan[1]! - q[1]! * tan[0]!) / tl,
        ];
      const [az, el] = [Math.atan2(q[0]!, q[2]!), Math.acos(clamp(q[1]!, -1, 1))];
      const s = sk.spot(az, el);
      const here = stand(h, m, sk, L, az, el, s, s[1] - lineAt(m, deg(az), "x"));
      // Half sunk in the mass, its tip just lifting out of it.
      const off = spiky
        ? here * (0.55 + 0.75 * t ** 1.2)
        : here * (0.8 + 0.2 * Math.sin(t * Math.PI)) + 0.0012 * rnd(i, 6) + 0.0016 * t;
      pts.push(sk.spot(az, el, off));
      // At the hairline it stops: no lock lies on his forehead or his ear.
      const step = (len / steps / R) * (s[1] < lineAt(m, deg(az), "x") + (spiky ? 0.008 : 0.004) ? 0.15 : 1);
      const l = Math.hypot(...q.map((v, x) => v + (tan[x]! / tl) * step));
      for (let x = 0; x < 3; x++) q[x] = (q[x]! + (tan[x]! / tl) * step) / l;
    }
    const r =
      (spiky ? 0.0074 : short ? 0.0076 : 0.0098) * (0.9 + 0.2 * rnd(i, 4)) * [1, 1.2, 1.4][level]!;
    tube(
      g,
      pts,
      (t) =>
        r *
        (t < 0.4 ? 0.35 + 0.65 * Math.sin((t / 0.4) * 1.57) : 1 - 0.93 * ((t - 0.4) / 0.6) ** 1.7),
      sides,
      [0, 255, Math.round((rnd(i, 5) + 1) * 127), K.hair],
      [0, 0, 0, LOCK],
      { flat: spiky ? 1.5 : 2.6, side },
    );
  }
  calm(g, from, 0.15);
}
const curlSize = (h: HairDef, level: Level) =>
  (isAfro(h) ? 0.0098 + h.len * 0.05 : h.strip ? 0.0105 : 0.0098 + h.len * 0.13) *
  // (Looked at up close, level 0: smaller ones, more of them.)
  [0.76, 1.32, 1.75][level]!;
/** Round curls packed over his head: a few big ones or a lot of small ones. */
function curls(
  g: Pile,
  sk: Skull,
  m: HairMap,
  h: HairDef,
  level: Level,
  seed: number,
  band: ReturnType<typeof bandOf>,
  /** Small round ones, for a head near the camera in the games (near-curls.ts). */
  near = false,
  /** Where the shape under them ends, column by column (mop's). Up close none hangs below it: seen beside his cheek, it floated. */
  ends?: readonly number[],
) {
  const L = h.len * 0.92 + 0.0035;
  // (Between the up-close size and the light one: a third of the triangles of up close.)
  const r0 = near ? curlSize(h, 1) / 1.32 : curlSize(h, level);
  const R = 0.095 + L;
  // As many as it takes to cover the hair with a little overlap.
  // (Up close they sit closer, so no scalp shows between.)
  const n = Math.round((1.72 * 2 * R * R) / (r0 * r0 * (near ? 0.9 : level ? 0.98 : 0.74)));
  // (Across the floor a curl is a dozen faces: it is the bumpy outline that says curly.)
  const [U, V] = [
    [9, 4],
    [5, 2],
    [4, 2],
  ][level] as [number, number];
  const from = g.size;
  const rnd = (i: number, k: number) =>
    (((Math.imul((i + 1) * 17 + k * 613 + seed, 2654435761) >>> 14) & 1023) / 1023) * 2 - 1;
  const look = (az: number, el: number) => {
    const p = sk.spot(az, el);
    const d = p[1] - lineAt(m, Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) / rad, "x");
    return { p, d, here: stand(h, m, sk, L, az, el, p, d) };
  };
  const [around, down] = near ? [7, 2] : [U, V];
  const at: [az: number, el: number][] = [];
  const steep = 0.8;
  for (let i = 0; i < n; i++) {
    const [az, el] = [i * 2.39996 + rnd(i, 1) * 0.06, Math.acos(1 - ((i + 0.5) / n) * 1.72)];
    const { here } = look(az, el);
    const down = look(az, el + 0.06).here;
    if (h.strip || (here - down) / (0.06 * R) < steep) at.push([az, el]);
  }
  // Where it rolls in to his hairline it is steep: there curls are laid row over row up the slope.
  if (!h.strip) {
    const cols = Math.round((Math.PI * 2 * 0.1) / (r0 * 1.5));
    for (let c = 0; c < cols; c++) {
      const az = (c / cols) * Math.PI * 2;
      let went = r0 * (c % 2 ? 0.4 : 1.2);
      let last: V3 | null = null;
      for (let el = 2.1; el > 0.3; el -= 0.02) {
        const { d, here } = look(az, el);
        if (d < 0.001) continue;
        const q = sk.spot(az, el, here);
        if (last) went += Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2]);
        last = q;
        if ((here - look(az, el + 0.06).here) / (0.06 * R) < steep) continue;
        if (went > r0 * 1.55) (at.push([az, el]), (went = 0));
      }
    }
  }
  for (let i = 0; i < at.length; i++) {
    const [az, el] = at[i]!;
    const { p, d, here } = look(az, el);
    const full = here / L;
    const under_ = ends && level === 0 && !h.strip ? ends[Math.round(((((az + Math.PI) / (Math.PI * 2)) % 1 + 1) % 1) * (ends.length - 1))]! : 9;
    const side = Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) / rad;
    if (
      // (None hangs on the point of his sideburn.)
      d < (side > 46 && side < 80 ? 0.013 : level === 0 && side >= 80 && !h.strip ? 0.014 : 0.001) ||
      // (Seen close, the small ones on the thin rim by his cheek and neck hung in the air.)
      full < (level === 0 && side > 40 && !h.strip ? 0.72 : 0.16) ||
      (h.strip && Math.abs(p[0]) > h.strip * 1.1) ||
      (band && Math.abs(p[1] - band.y(az)) < band.half + 0.005) ||
      el > under_ - 0.015
    )
      continue;
    // (Up close the hairline thins away instead of ending in a row of full ones.)
    const r = r0 * (0.92 + 0.2 * rnd(i, 2)) * Math.min(1, level ? 0.45 + 0.6 * full : 0.2 + 0.8 * full);
    const c = sk.spot(az, el, Math.max(0.0005, here * (1 + 0.05 * rnd(i, 4)) - r * 0.6));
    const nr: V3 = [Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el)];
    // Its own sideways directions.
    const a1: V3 = Math.abs(nr[1]) < 0.9 ? [nr[2], 0, -nr[0]] : [1, 0, 0];
    const al = Math.hypot(...a1);
    const A: V3 = [a1[0] / al, a1[1] / al, a1[2] / al];
    const B: V3 = [
      nr[1] * A[2] - nr[2] * A[1],
      nr[2] * A[0] - nr[0] * A[2],
      nr[0] * A[1] - nr[1] * A[0],
    ];
    const base = g.size;
    const shade = Math.round((rnd(i, 3) + 1) * 127);
    const turn = rnd(i, 7) * 3;
    for (let v = 0; v <= down; v++)
      for (let u = 0; u <= around; u++) {
        const [th, ph] = [(v / down) * 1.65, (u / around) * Math.PI * 2 + turn];
        const [x, y, z] = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
        const e: V3 = [
          A[0] * x + B[0] * y + nr[0] * z,
          A[1] * x + B[1] * y + nr[1] * z,
          A[2] * x + B[2] * y + nr[2] * z,
        ];
        g.add(
          c[0] + (e[0] - nr[0] * z * 0.12) * r,
          c[1] + (e[1] - nr[1] * z * 0.12) * r,
          c[2] + (e[2] - nr[2] * z * 0.12) * r,
          e[0],
          e[1],
          e[2],
          u / around,
          v / down,
          HEAD4,
          ONE4,
          0,
          Math.round(clamp(0.5 + z * 0.5) * 255),
          255,
          shade,
          K.hair,
          0,
          0,
          0,
          CURL,
        );
      }
    const W = around + 1;
    for (let v = 0; v < down; v++)
      for (let u = 0; u < around; u++) {
        const q = base + v * W + u;
        if (v) g.ix.push(q, q + W + 1, q + 1);
        g.ix.push(q, q + W, q + W + 1);
      }
  }
  calm(g, from, 0.2);
}
/** Braids, dreads and long straight hair: they fall from all over his head, over one another, and hang. */
function falls(
  g: Pile,
  sk: Skull,
  m: HairMap,
  h: HairDef,
  level: Level,
  seed: number,
  band: ReturnType<typeof bandOf>,
  /** Under a helmet: only what comes out below the back of it. */
  /** (It stops above the name on his back: that is how you know him.) */
  lid = false,
) {
  const lk = h.locks!;
  const ribbon = lk.go === "ribbon";
  const tails = lid || lk.go === "tails";
  const n = Math.round(lk.n * [1, 0.72, 0.42][level]!);
  const r = lk.r * [1, 1.22, 1.7][level]!;
  const [steps, sides, over] = [
    [8, 6, 6],
    [5, 5, 4],
    [3, 3, 4],
  ][level] as [number, number, number];
  const rnd = (i: number, k: number) =>
    (((Math.imul((i + 1) * 23 + k * 389 + seed, 2654435761) >>> 14) & 1023) / 1023) * 2 - 1;
  // Three rings of roots: the lowest covers his neck, the highest falls over them all.
  const rings: [el: number, share: number, lift: number][] = tails
    ? [[1.75, 1, 0.001]]
    : [
        [1.66, 0.2, 0],
        [1.3, 0.3, r * 0.3],
        [0.8, 0.28, r * 0.8],
        [0.26, 0.22, r * 1.4],
      ];
  let id = 0;
  for (const [el, share, lift] of rings) {
    const c = Math.max(3, Math.round(n * share));
    for (let i = 0; i < c; i++, id++) {
      // From one temple round the back to the other: nothing hangs over his face.
      const f = (i + 0.5) / c;
      const span = tails ? 1.2 : 2.02;
      const a0 = Math.PI + (f * 2 - 1) * (el < 0.6 ? 3 : tails ? span : 2.35) + rnd(id, 1) * 0.05;
      const a1 = Math.PI + (f * 2 - 1) * span + rnd(id, 2) * 0.04;
      const root = sk.spot(a0, el);
      const line = (a: number) => lineAt(m, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / rad, "x");
      const yy = root[1] + 0.012 * smooth(-root[2] / 0.05);
      if (!tails && (root[1] < line(a0) + 0.002 || (m.fade.x > 0 && yy < lerp(m.fade.x, m.fade.y, 0.6)))) continue;
      const pts: V3[] = [];
      const low = tails || el > 1.6 ? 1.86 : 1.62;
      for (let k = 0; k <= over; k++) {
        const t = k / over;
        const [a, e] = [lerp(a0, a1, smooth(t * 1.1)), lerp(el, low, t)];
        let off = 0.0015 + (lift + r * 0.7) * smooth(t * 1.5) + 0.0015 * Math.sin(t * 3.1);
        const s = sk.spot(a, e);
        if (band && Math.abs(s[1] - band.y(a)) < band.half + 0.012) off = Math.max(off, 0.0055);
        pts.push(sk.spot(a, e, off));
      }
      const p = pts[pts.length - 1]!;
      const back = smooth((0.012 - p[2]) / 0.03);
      const long = (lid ? clamp(lk.len * 0.85, 0.05, 0.08) : lk.len) * (0.9 + 0.12 * rnd(id, 3)) - (el < 0.6 ? 0.01 : 0) + (tails ? 0 : 0.012);
      // Beside his face it stops above the shoulder; behind him it runs down his back.
      const drop = Math.max(0.018, Math.min(long * (tails ? 1 : 0.8), lerp(p[1] - 0.862 + 0.008 * rnd(id, 5), 9, back)));
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const y = p[1] - drop * t;
        const past = smooth((0.9 - y) / 0.06);
        pts.push([
          p[0] * (1 + 0.05 * Math.sin(t * 2.2) - 0.1 * back * past) + 0.004 * rnd(id, 4) * t,
          y,
          p[2] - back * (0.012 * past + 0.03 * smooth((0.868 - y) / 0.04)) + (1 - back) * 0.004 * t,
        ]);
      }
      const at = g.size;
      tube(
        g,
        pts,
        (t) => r * Math.min(1, 0.6 + t * 4) * (ribbon ? 1 - 0.6 * t ** 2.5 : (1 - 0.16 * t) * (t > 0.95 ? 0.6 : 1)),
        sides,
        [0, Math.round((lk.twist ?? 0) * 80), Math.round((rnd(id, 6) + 1) * 127), K.hair],
        [0, 0, 0, 0],
        { loose: true, ...(ribbon ? { flat: 2.3, side: [Math.cos(a1), 0, -Math.sin(a1)] as V3 } : {}) },
      );
      if (ribbon) calm(g, at, 0.15);
    }
  }
}
/** How much beard grows at a place on the resting head (the paint's `beardAt`, for shapes). */
function beardOn(m: HairMap, x: number, y: number, z: number, lip: number): number {
  if (z < 0) return 0;
  const az = Math.abs(Math.atan2(x, z - HC[2])) / rad;
  const b =
    smooth((lineAt(m, az, "y") - y) / 0.004 + 0.3) *
    smooth((y - lineAt(m, az, "z")) / 0.006 + 0.4) *
    (1 - smooth((az - 78) / 8));
  const u = m.mus
    ? (1 - smooth((az - m.mus - 3) / 5)) *
      smooth((y - LIP_Y - 0.001) / 0.003) *
      (1 - smooth((y - LIP_Y - 0.0085) / 0.0045))
    : 0;
  return Math.max(b, u) * clamp(1 - lip * 2.2);
}
function whiskers(g: Pile, skin: Part, m: HairMap, level: Level) {
  const b = m.b;
  // (A short one on the finest head lies close: stood off the skin, its edge showed as loose slivers beside his jaw.)
  const L = level === 0 && b.len < 0.003 ? 0.0012 : 0.0022 + b.len * 0.95;
  const on = new Float32Array(skin.v);
  for (let i = 0; i < skin.v; i++)
    if (skin.rest[i * 3 + 1]! > 0.86)
      on[i] = beardOn(
        m,
        skin.rest[i * 3]!,
        skin.rest[i * 3 + 1]! - UP,
        skin.rest[i * 3 + 2]!,
        skin.a[i]! / 255,
      );
  const ids = new Map<number, number>();
  for (let t = 0; t < skin.ix.length; t += 3) {
    const tri = [skin.ix[t]!, skin.ix[t + 1]!, skin.ix[t + 2]!];
    if (Math.max(on[tri[0]!]!, on[tri[1]!]!, on[tri[2]!]!) < 0.02) continue;
    for (const i of tri) {
      let n = ids.get(i);
      if (n === undefined) {
        const [x, y, z] = [skin.pos[i * 3]!, skin.pos[i * 3 + 1]!, skin.pos[i * 3 + 2]!];
        const low = smooth((LIP_Y + UP - 0.006 - y) / 0.018) * smooth((z - 0.02) / 0.03);
        const k = on[i]!;
        const o = L * (0.75 + 0.5 * low) * Math.sqrt(k) - 0.0016 * (1 - k);
        const c =
          (b.chin ?? 0) *
          low *
          k *
          (b.v === "ducktail" ? 1 - 0.7 * smooth(Math.abs(x) / 0.022) : 1);
        n = g.add(
          x + skin.nor[i * 3]! * o - (b.v === "ducktail" ? x * 0.4 * low * k : 0),
          y + skin.nor[i * 3 + 1]! * o - c * 1.3,
          z + skin.nor[i * 3 + 2]! * o + c * 0.35,
          skin.nor[i * 3]!,
          skin.nor[i * 3 + 1]!,
          skin.nor[i * 3 + 2]!,
          0,
          0,
          skin.bi,
          skin.bw,
          i * 4,
          0,
          255,
          255,
          K.beard,
          skin.rest[i * 3]!,
          skin.rest[i * 3 + 1]! - UP,
          skin.rest[i * 3 + 2]!,
          0,
        );
        ids.set(i, n);
      }
      g.ix.push(n);
    }
  }
  if (b.len < 0.003 || level === 2) return;
  const taken: V3[] = [];
  const gap = [0.0062, 0.0098][level]!;
  const was = g.mode;
  g.mode = "hair";
  const spots: [V3, V3, V3][] = [];
  let roll = 7;
  const next = () => (roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let t = 0; t < skin.ix.length; t += 3) {
    const tri = [skin.ix[t]!, skin.ix[t + 1]!, skin.ix[t + 2]!];
    if ((on[tri[0]!]! + on[tri[1]!]! + on[tri[2]!]!) / 3 < 0.62) continue;
    const P = tri.map(
      (i) => [skin.pos[i * 3]!, skin.pos[i * 3 + 1]! - UP, skin.pos[i * 3 + 2]!] as V3,
    );
    const N = tri.map((i) => [skin.nor[i * 3]!, skin.nor[i * 3 + 1]!, skin.nor[i * 3 + 2]!] as V3);
    // (The same corners on the resting head, where the mouth is measured.)
    const R = tri.map((i) => [skin.rest[i * 3]!, skin.rest[i * 3 + 1]! - UP, skin.rest[i * 3 + 2]!] as V3);
    const [u, v] = [P[1]!.map((x, k) => x - P[0]![k]!), P[2]!.map((x, k) => x - P[0]![k]!)];
    const area =
      0.5 *
      Math.hypot(
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      );
    for (let c = Math.ceil((area / (gap * gap)) * 2.2); c > 0; c--) {
      let [a, b] = [next(), next()];
      if (a + b > 1) [a, b] = [1 - a, 1 - b];
      const at = (Q: V3[]) =>
        [0, 1, 2].map((k) => Q[0]![k]! * (1 - a - b) + Q[1]![k]! * a + Q[2]![k]! * b) as V3;
      spots.push([at(P), at(N), at(R)]);
    }
  }
  // From the bottom up, so every row covers the roots of the one under it.
  spots.sort((a, b) => a[0][1] - b[0][1]);
  for (const [p, nn, rest] of spots) {
    if (p[1] > LIP_Y - 0.004 && Math.abs(p[0]) < 0.03) continue;
    if (taken.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < gap)) continue;
    taken.push(p);
    const low = smooth((LIP_Y - 0.004 - p[1]) / 0.02) * smooth((p[2] - 0.02) / 0.03);
    const len = 0.0135 + b.len * 1.25 * (0.5 + 0.8 * low) + (b.chin ?? 0) * low * 1.1;
    const pull = b.v === "ducktail" ? -p[0] * 0.55 * low : 0;
    const pts: V3[] = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      const out =
        0.0012 + (0.0014 + b.len * 0.55) * Math.sin(Math.min(1, t * 1.2 + 0.15) * Math.PI) ** 0.8;
      pts.push([
        p[0] + nn[0] * out + pull * t,
        p[1] + nn[1] * out * 0.4 - len * t,
        p[2] + nn[2] * out - 0.12 * len * t * (1 - low),
      ]);
    }
    const first = g.p.length / 3;
    tube(
      g,
      pts,
      (t) => (level ? 0.0052 : 0.0031) * (t < 0.3 ? 0.7 + t : 1 - 0.92 * ((t - 0.3) / 0.7) ** (level ? 1.5 : 1)),
      level ? 4 : 5,
      [0, 255, (taken.length * 97) % 256, K.beard + 100],
      [0, 0, 0, LOCK],
      { flat: level ? 1.5 : 1.15, side: [nn[2], 0, -nn[0]] },
    );
    // Where each corner of the lock is on the resting head, told from its root: the mouth moves it and clears it by that.
    const root = [0, 1, 2].map((k) => g.p[first * 3 + k]!);
    for (let v = first; v < g.p.length / 3; v++)
      for (let k = 0; k < 3; k++) g.r[v * 4 + k] = rest[k]! + g.p[v * 3 + k]! - root[k]!;
  }
  g.mode = was;
}

// ── everyday clothes ────────────────────────────────────────────────────────

/** What he has on instead of a uniform (components/park/clothes). */
export interface Street {
  /** Which of his own skin still shows, by where it is on the resting man. */
  keep(x: number, y: number, z: number, sock: number): boolean;
  /** Where cloth goes round his leg he is a little slimmer than the cloth, whatever his build. */
  slim?: ((x: number, y: number, z: number, out: number[], sock: number) => void) | undefined;
  dress(o: { g: Pile; part(p: Part, kind: number): void; fit(p: Shaped): Part; socks(into?: { low?: number; top?: number; kind?: number }): void; skull: Skull; level: Level }): void;
  /** What of his other gear still goes on (wristbands on bare arms). */
  also?: HeroSpec["gear"] | undefined;
  /** His number on the front and back, in these colors. */
  print?: { body: string; ink: string } | undefined;
  /** The pieces a big body or a long head came through (fit-mend.ts): their corners as worn on these shapes and this skull. */
  over?: { key: string; cloth(o: { fit(p: Shaped): Part; skull: Skull; level: Level; put: Put }): Float32Array[] } | undefined;
  tuck?: ((skull: Skull) => (x: number, y: number, z: number) => V3) | undefined;
  hat: boolean;
  /** He brings shoes of his own. */
  shod?: boolean | undefined;
  paint: { key: string; head: string; body: string; gold?: boolean | undefined; uniforms: Record<string, THREE.IUniform> };
}
/** The clothes put themselves here when their file has come down. Until then, and for anybody who hasn't picked any, he is in uniform. */
export const street: {
  wear?: (gear: HeroSpec["gear"], level: Level) => Street | null;
  /** What somebody in this game has on, by who he is. Looks only: the rules never see it. */
  of?: ((id: string) => HeroSpec["gear"] | undefined) | undefined;
  /**
   * The clothes' part of the paint, for EVERY man once it is set (Park sets it when the clothes are loaded): a man in
   * uniform and a dressed man are then one version for the phone to build, not two. A dressed man's own `paint` has
   * the same key, head and body and only other values. Set before the first man of a page is made.
   */
  paint?:
    | {
        key: string;
        head: string;
        body: string; gold?: boolean | undefined;
        uniforms: () => Record<string, THREE.IUniform>;
        /** Small changes to the paint itself, the same for every man (career football's gear: a chrome helmet, one glove). */
        fix?: (paint: string) => string;
      }
    | undefined;
} = {};

// ── the paint ───────────────────────────────────────────────────────────────

/** Thickness, arch, half length, tilt of each pair of brows (BROWS in hero-look.ts), in thousandths. */
const BROW: [number, number, number, number][] = [
  [5, 0.4, 19.5, 120],
  [5, 2.2, 19.5, 90],
  [4.8, 4, 19.5, 90],
  [4.6, 5.6, 19, 70],
  [2.9, 1.6, 18.5, 110],
  [2.9, 4, 19, 90],
  [6.2, 1.2, 20.5, 120],
  [5.4, 4.4, 17.5, -10],
  [7.6, 1.4, 21.5, 130],
  [5.6, 1.4, 20.5, 260],
  [2.4, 2.6, 17.5, 80],
  [5.3, 1.6, 20, 150],
];
const SOFT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );",
  // One clean step from light to shade, a little soft and red on skin.
  `float nl = dot( geometryNormal, directLight.direction );
   vec3 wrap = vec3( 0.16, 0.07, 0.05 ) * isSkin;
   vec3 soft = mix( max( vec3( 0.0 ), vec3( nl ) ), smoothstep( vec3( -0.03 ) - wrap, vec3( 0.26 ), vec3( nl ) ) * 0.88, 0.74 );
   reflectedLight.directDiffuse += soft * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );`,
);
interface Paint {
  /** Eye: height over and under its middle, and where a heavy lid cuts it off. */
  lid: [number, number, number];
  /** Where he looks (sideways, up), and how far his eyes are shut. */
  look: THREE.Vector4;
  football?: FootballKit | undefined;
  skin: string;
  map: HairMap;
  hair: string;
  tips: string | undefined;
  beard: string;
  brow: { style: number; color?: string; cut?: string };
  eye: string;
  marks: Record<string, number>;
  ink: Record<string, string>;
  kit: Kit;
  street?: Street["paint"] | undefined;
}
const GLSL = `
varying vec4 vK; varying vec4 vR; flat varying int vKind; float isSkin = 0.0;
uniform sampler2D kitT; uniform vec3 toneC, lipC, hairC, tipC, beardC, browC, irisC, edgeC, bodyC, inkC, shoeC, accentC, soleC, sockC; uniform vec4 browK, markK; uniform vec3 rootK; uniform vec4 lidK, lookK; uniform float cutK, gloveOn, coilK; uniform vec4 moodK; uniform vec2 moodE; uniform vec4 sleeveL, sleeveR; uniform vec3 gloveC, pantsC, stripeC, cageC; uniform sampler2D shellT; uniform int sideK; uniform int inkOn[6]; uniform vec4 mouthK, moodL; uniform vec3 moodG; uniform vec2 wetK; varying vec3 vM;
${HAIR_GLSL}${NOISE}${MOUTH_FN}
/** How much beard grows round a place: its shape with the corners taken off. */
float beardRound( vec3 q ) { return 0.2 * ( beardAt( q, 0.0, 0.0 ) + beardAt( q + vec3( 0.007, 0.0, 0.0 ), 0.0, 0.0 ) + beardAt( q - vec3( 0.007, 0.0, 0.0 ), 0.0, 0.0 ) + beardAt( q + vec3( 0.0, 0.006, 0.0 ), 0.0, 0.0 ) + beardAt( q - vec3( 0.0, 0.006, 0.0 ), 0.0, 0.0 ) ); }
/** Fine hairs, longer than they are wide. */
float hairs( vec3 q ) { float a = atan( q.x, q.z - 0.018 ); return vn( vec2( a * 74.0, q.y * 190.0 ) ) * 0.6 + vn( vec2( a * 150.0, q.y * 330.0 ) ) * 0.4; }
// (A soft edge as wide as a pixel. It is asked for inside boxes of the face paint, where Apple's chips answer fwidth with rubbish at the box's own
// edge: a dashed line across both faces. So never wider than what was measured of him before any box. d is in heights of him, or changes no more
// than about twice as fast; anything that changes faster is divided down where it is called.)
float inkPx = 0.0;
float aa( float d ) { float w = max( min( fwidth( d ) * 0.75, inkPx * 4.0 ), 1e-5 ); return 1.0 - smoothstep( -w, w, d ); }
float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float inkSeam = 1.0; float ai( float d ) { float w = max( min( fwidth( d ) * 0.75, inkPx * 400.0 ) * inkSeam, 1e-5 ); return 1.0 - smoothstep( -w, w, d ); }
/** Scales, one row over the next. (On its own: the shading between a sleeve's drawings is made of it too.) */
float scales( float w, float r ) { float d = 9.0; float i = floor( r * 1.6 ); for ( int j = 0; j < 2; j++ ) { float y = i + float( j ); vec2 f = vec2( fract( w * 1.5 + 0.5 * mod( y, 2.0 ) ) - 0.5, ( r * 1.6 - y ) * 0.62 ); float l = length( f ); if ( l < 0.62 ) d = min( d, abs( fract( l * 5.0 ) - 0.5 ) * 0.2 - 0.045 ); } return ai( d ); }
// Bold flat tattoos, drawn from round (0..1) and along (heights).
float tat( int k, float u, float v ) {
  // A mixed sleeve is a piece of each, one under the other.
  if ( k == 0 ) { float p = v / 0.062; if ( abs( fract( p ) - 0.5 ) > 0.465 ) return 1.0; int i = int( mod( floor( p ), 4.0 ) ); k = i == 0 ? 5 : i == 1 ? 2 : i == 2 ? 1 : 3; }
  float w = u * 4.0; float r = v * 44.0;
  if ( k == 1 ) { float z = abs( fract( w ) - 0.5 ); float b = fract( r * 0.5 ); return max( ai( abs( b - 0.5 ) - 0.10 - 0.18 * z ), ai( abs( fract( r * 0.5 + 0.5 ) - 0.5 ) - 0.05 ) ); }
  if ( k == 2 ) { vec2 c = vec2( w, r * 0.8 ); vec2 i = floor( c ); vec2 f = fract( c ) - 0.5; float a = atan( f.y, f.x ); return ai( length( f ) - ( 0.20 + 0.10 * cos( a * 5.0 ) ) * step( 0.35, h1( i ) ) ); }
  if ( k == 3 ) { vec2 c = vec2( w + 0.5 * mod( floor( r * 0.9 ), 2.0 ), r * 0.9 ); vec2 f = abs( fract( c ) - 0.5 ); float d = f.x + f.y; return max( ai( abs( d - 0.38 ) - 0.07 ), ai( d - 0.14 ) ); }
  if ( k == 4 ) { vec2 c = vec2( w * 0.7, r * 0.45 + 0.25 * mod( floor( w * 0.7 ), 2.0 ) ); vec2 f = fract( c ) - 0.5; float q = abs( f.x ) - 0.30 * ( 0.5 - abs( f.y ) ) * 2.0; return ai( q ) * ( 1.0 - 0.8 * ai( abs( abs( f.x ) - 0.4 * fract( f.y * 6.0 ) * 0.4 ) - 0.03 ) ); }
  if ( k == 5 ) { vec2 c = vec2( w * 0.75, r * 0.6 ); vec2 f = fract( c ) - 0.5; float a = atan( f.y, f.x ); float d = length( f ); return max( ai( abs( d - 0.32 - 0.05 * cos( a * 6.0 ) ) - 0.05 ), ai( abs( fract( d * 5.0 + a / 6.283 ) - 0.5 ) - 0.13 ) * step( d, 0.26 ) ); }
  if ( k == 6 ) return scales( w, r );
  if ( k == 7 ) { float y = mod( r, 3.4 ); return max( ai( abs( y - 0.8 ) - 0.52 ), max( ai( abs( y - 1.62 ) - 0.09 ), ai( abs( y - 1.95 ) - 0.05 ) ) ); }
  if ( k == 8 ) { float i = floor( r * 1.1 ); float y = fract( r * 1.1 ); int t = int( mod( i, 5.0 ) ); float bar = ai( 0.44 - abs( y - 0.5 ) ); float x = fract( w * 2.0 ); float q = 0.0;
    if ( t == 0 ) q = ai( abs( x - 0.5 ) - 0.5 * y ); else if ( t == 1 ) q = ai( abs( fract( w * 1.5 ) - 0.5 ) * 0.9 + abs( y - 0.5 ) - 0.32 ) - ai( abs( fract( w * 1.5 ) - 0.5 ) * 0.9 + abs( y - 0.5 ) - 0.13 );
    else if ( t == 2 ) q = ai( abs( y - 0.5 + 0.5 * ( abs( x - 0.5 ) - 0.25 ) ) - 0.13 ); else if ( t == 3 ) q = ai( abs( x - 0.5 ) - 0.5 * ( 1.0 - y ) ); else q = 1.0 - ai( abs( fract( w * 3.0 ) - 0.5 ) - 0.13 ) * ai( abs( y - 0.5 ) - 0.26 );
    return max( bar, q ); }
  if ( k == 9 ) { vec2 c = vec2( w * 1.5, r * 1.3 ); vec2 a = vec2( fract( c.x ) - 0.5, ( fract( c.y * 0.5 ) - 0.5 ) * 2.0 ), b = vec2( fract( c.x + 0.5 ) - 0.5, ( fract( c.y * 0.5 + 0.5 ) - 0.5 ) * 2.0 ); a.y *= 0.866; b.y *= 0.866; vec2 n = dot( a, a ) < dot( b, b ) ? a : b; vec2 id = floor( dot( a, a ) < dot( b, b ) ? c : c + 0.5 ); n = abs( n ); float d = max( n.x, n.x * 0.5 + n.y * 0.866 ); return max( ai( 0.43 - d ), ai( d - 0.30 ) * step( 0.72, h1( mod( id, 24.0 ) ) ) ); }
  if ( k == 10 ) { float y = fract( r * 0.75 + abs( fract( w ) - 0.5 ) * 1.3 ); return max( ai( abs( y - 0.35 ) - 0.20 ), ai( abs( y - 0.75 ) - 0.05 ) ); }
  if ( k == 11 ) { float y = r * 1.5 + 0.55 * sin( w * 3.1416 ) + 0.28 * sin( w * 6.2832 + r * 0.7 ); return ai( abs( fract( y ) - 0.5 ) - 0.10 - 0.13 * ( 0.5 + 0.5 * sin( w * 3.1416 + r * 0.8 ) ) ); }
  if ( k == 12 ) { float y = r * 0.9 + 0.8 * abs( sin( w * 1.5708 ) ) + 0.25 * sin( w * 6.2832 + r ); float i = floor( y ); return ai( abs( fract( y ) - 0.5 ) - 0.30 * smoothstep( 0.05, 0.75, abs( sin( w * 1.5708 + 0.9 * mod( i, 2.0 ) ) ) ) ); }
  if ( k == 13 ) { return 1.0; }
  if ( k == 14 ) { float y = mod( r, 3.0 ); vec2 a = vec2( fract( w * 1.5 ) - 0.5, ( y - 1.5 ) * 0.9 ), b = vec2( fract( w * 1.5 + 0.5 ) - 0.5, ( y - 1.5 ) * 0.9 ); float d = abs( length( a * vec2( 1.0, 1.25 ) ) - 0.30 ) - 0.085; return max( ai( d ), ai( max( abs( b.x ) - 0.26, abs( b.y ) - 0.075 ) ) ); }
  if ( k == 15 ) { float y = mod( r, 2.6 ) - 1.3; float a = 0.13 * sin( w * 12.566 ); float x = fract( w * 1.5 ) - 0.5; return max( max( ai( abs( y - a ) - 0.065 ), ai( abs( y + a ) - 0.065 ) ), max( ai( abs( y - x * 3.4 ) * 0.4 - 0.05 ) * step( abs( x ), 0.15 ), ai( abs( y + x * 3.4 ) * 0.4 - 0.05 ) * step( abs( x ), 0.15 ) ) ); }
  // Black waves: solid from shoulder to cuff, cut through by three bare lines that run round him.
  if ( k == 16 ) { float y = v * 17.0 + 0.55 * sin( u * 12.566 ) + 0.18 * sin( u * 31.416 ); return 0.96 * ( 1.0 - ai( abs( fract( y ) - 0.5 ) - 0.095 ) * step( abs( y - 3.0 ), 1.6 ) ); }
  // Wide bands: by turns a solid one, a row of big teeth and a row of big dots, with bare skin between.
  if ( k == 17 ) { float y = v * 24.0; float n = mod( floor( y ), 3.0 ), f = fract( y ); if ( abs( f - 0.5 ) > 0.40 ) return 0.0; if ( n == 0.0 ) return 0.95; if ( n == 1.0 ) return ai( ( f - 0.5 ) - 1.6 * ( abs( fract( u * 7.0 ) - 0.5 ) - 0.25 ) ); return ai( length( vec2( ( fract( u * 6.0 ) - 0.5 ) * 1.1, f - 0.5 ) ) - 0.30 ); }
  float m = sin( w * 6.283 / 6.0 * 2.0 + sin( r * 0.9 ) * 1.6 ) + sin( r * 1.3 + w ); return ai( abs( m ) - 0.42 );
}
uniform vec4 inkA[6], inkB[6]; uniform sampler2D flashT; float closeK = 0.0; float inkNear = 0.0;
/** One drawing of the sheet: p from -0.5 to 0.5, h how tall it is on him. x: its ink, y: 1 where the background keeps off. */
vec2 flash( int i, vec2 p, float h ) {
  if ( abs( p.x ) > 0.49 || abs( p.y ) > 0.49 ) return vec2( 0.0 );
  float per = inkPx / h; vec2 g = vec2( ${FLASH_COLS}.0, ${INK_ROWS}.0 );
  vec2 t = textureLod( flashT, ( vec2( float( i % ${FLASH_COLS} ), float( i / ${FLASH_COLS} ) ) + 0.5 + p ) / g, clamp( log2( per * 160.0 ), 0.0, 4.0 ) ).rg;
  float e = per * 5.6;
  // (From further off his lines get a little bolder, or they would wash out.)
  float mid = 0.5 - min( 0.12, e * 0.55 ); float line = smoothstep( mid - e, mid + e, t.x );
  return vec2( mix( max( line, t.y * 0.92 ), min( 1.0, t.y * 1.75 ), smoothstep( 0.14, 0.40, e ) ), smoothstep( 0.20, 0.30, t.x ) );
}
/** What lies between the drawings of a sleeve: a little shading, with his own skin showing through it. The drawings are the dark part. (4: a heavy one.) */
float backOf( int k, float u, float v ) {
  float a = u * 6.2832;
  if ( k == 0 || k == 4 ) { float m = sin( a * 2.0 + 1.7 * sin( v * 52.0 ) ) + sin( v * 88.0 + 1.5 * sin( a * 3.0 ) ); return k == 4 ? 0.10 + 0.44 * smoothstep( -0.2, 1.4, m ) : 0.26 * smoothstep( 0.1, 1.6, m ); }
  if ( k == 1 ) { vec2 c = vec2( u * 26.0, v * 150.0 ); float d = length( fract( c ) - 0.5 ); return ai( d - 0.12 - 0.24 * ( 0.5 + 0.5 * sin( v * 60.0 + a ) ) ) * 0.5; }
  if ( k == 2 ) { return scales( u * 4.0, v * 44.0 ) * 0.42; }
  if ( k == 3 ) { float y = v * 70.0 + 0.55 * sin( a * 2.0 ) + 0.3 * sin( a * 5.0 ); return ai( abs( fract( y ) - 0.5 ) - 0.17 ) * 0.42; }
  return 0.0;
}
/** One layer of drawings round him. lay 0: the big ones. 1: smaller ones in the gaps between those, half a step over. */
vec2 piece( int n, vec4 A, vec4 B, float u, float v, float wide, bool down, int lay ) {
  float y = ( v - B.x ) / B.w - ( lay == 1 ? 0.5 : 0.0 ); float row = floor( y );
  if ( lay == 1 && ( row < 0.0 || ( row + 1.6 ) * B.w > B.y - B.x ) ) return vec2( 0.0 );
  // (The number of drawings round him may not change along a row.)
  float at = B.x + ( row + 0.5 ) * B.w; float cols = 3.0; if ( n < 2 && at > 0.142 ) cols = 2.0; if ( n == 4 ) cols = 5.0; if ( n == 5 ) cols = 4.0;
  float x = u * cols + 0.5 * mod( row, 2.0 ) + ( lay == 1 ? 0.0 : 0.25 ); float col = mod( floor( x ), cols ); float id = row * 5.0 + col + ( lay == 1 ? 41.0 : 0.0 );
  float r1 = h1( vec2( id + 3.0, A.y + 1.0 ) ), r2 = h1( vec2( id + 11.0, A.y + 5.0 ) );
  vec2 p = vec2( ( fract( x ) - 0.5 ) * wide / cols / B.w, down ? fract( y ) - 0.5 : 0.5 - fract( y ) );
  if ( A.x == 4.0 && r2 < 0.42 ) return vec2( 0.0 );
  float t = ( r1 - 0.5 ) * ( lay == 1 ? 1.6 : 0.42 ); p = mat2( cos( t ), - sin( t ), sin( t ), cos( t ) ) * p / ( lay == 1 ? 0.60 : A.x == 4.0 ? 0.88 + 0.2 * r2 : 1.10 + 0.08 * r2 );
  return flash( int( A.w ) + int( mod( id * 13.0 + A.y, B.z ) ), p, B.w * ( lay == 1 ? 0.6 : 1.0 ) );
}
/** u round him (0..1), v along, wide: how far it is round him there. Up is where the drawings point. */
float inkOf( int n, float u, float v, float wide, bool down ) {
  vec4 A = inkA[ n ], B = inkB[ n ]; int k = int( A.x );
  if ( k == 1 ) { if ( v < B.x || v > B.y ) return 0.0; inkNear = 1.0; return tat( int( A.w ), u, v ); }
  if ( k == 3 ) { if ( A.y == 3.0 ) u += 0.5; if ( A.y == 5.0 ) u -= 0.13; vec2 p = vec2( ( fract( u + 0.5 ) - 0.5 ) * wide, down ? v - B.x : B.x - v ) / B.w; vec2 one = flash( int( A.w ), p, B.w ); inkNear = one.y; return one.x; }
  // (Bare skin until the sheet of drawings is there: shading alone is only a smudge.)
  if ( v < B.x || v > B.y || textureSize( flashT, 0 ).x < 2 ) return 0.0;
  vec2 f = piece( n, A, B, u, v, wide, down, 0 ); if ( k == 4 ) { inkNear = f.y; return f.x; }
  inkNear = 1.0;
  // A sleeve is full: big drawings, small ones between them, and shading in whatever skin is left, right down to the cuff.
  vec2 g = piece( n, A, B, u, v, wide, down, 1 ); int bg = int( A.z );
  float end = min( v - B.x, B.y - v ) - 0.003 - 0.0025 * sin( u * 25.13 + A.y ) - 0.0015 * sin( u * 43.98 );
  float shade = bg == 5 ? 0.0 : max( backOf( bg, u, v ), 0.05 + 0.13 * smoothstep( 0.02, 0.30, max( f.y, g.y ) ) ) * smoothstep( 0.0, 0.0025, end );
  // (Light round a drawing sets it off from light shading. Round heavy shading it would be the light lines one sees, not the drawing.)
  float off = bg == 4 ? 0.45 : 1.0;
  return max( f.x, max( ( 1.0 - f.y ) * g.x, shade * ( 1.0 - off * max( f.y, g.y ) ) ) );
}
float downArm( vec3 r ) { vec3 q = vec3( abs( r.x ), r.yz ); vec3 W = vec3( 0.29351, 0.62271, 0.12442 ), E = vec3( 0.21678, 0.69682, 0.01332 ); return dot( q - W, normalize( W - E ) ); }
#define ARMU 0.25
float inkAt( vec3 r ) {
  vec3 q = vec3( abs( r.x ), r.yz ); int s = r.x > 0.0 ? 0 : 1;
  // (Where on him, first; the drawing itself is worked out once, below. Written out once per place it was four times as much for a phone to build.)
  int n = -1; float iu = 0.0, iv = 0.0, iw = 1.0; bool dn = false;
  vec3 S = vec3( 0.11455, 0.81148, 0.01148 ), W = vec3( 0.29351, 0.62271, 0.12442 ), E = vec3( 0.21678, 0.69682, 0.01332 );
  float along = dot( q - S, normalize( E - S ) );
  if ( q.y < 0.40 && q.x < 0.2 ) { vec2 o = vec2( r.z - 0.012, q.x - mix( 0.110, 0.080, ( q.y - 0.042 ) / 0.26 ) ); float a = atan( o.x, o.y ) / 6.2832; n = 2 + s; iu = ( r.x > 0.0 ? - 1.0 : 1.0 ) * ( a - 0.10 ); iv = q.y; iw = 6.2832 * length( o ); }
  else if ( q.x > 0.118 && along > 0.0 && q.y < 0.86 ) {
    vec3 u = normalize( E - S ), v = normalize( W - E ); float t = smoothstep( -0.02, 0.02, dot( q - E, normalize( u + v ) ) ); vec3 ax = normalize( mix( u, v, t ) ); vec3 o = q - mix( S + u * along, E + v * dot( q - E, v ), t );
    vec3 a1 = normalize( cross( ax, vec3( 0.0, 0.0, 1.0 ) ) ), a2 = cross( ax, a1 ); float d = mix( along, 0.1535 + dot( q - E, v ), t ); float a = atan( dot( o, a2 ), dot( o, a1 ) ) / 6.2832;
    if ( d <= ( inkA[ s ].x == 3.0 && inkA[ s ].y == 4.0 ? 0.352 : 0.316 ) ) { n = s; iu = ( r.x > 0.0 ? - 1.0 : 1.0 ) * ( a + ARMU ); iv = d; iw = 6.2832 * length( o ); dn = true; }
  }
  else if ( q.y > 0.848 && q.y < 0.886 ) { float a = atan( r.x, r.z + 0.01 ) / 6.2832; n = 4; iu = inkA[ 4 ].x == 3.0 ? a - 0.19 : a; iv = r.y; iw = 6.2832 * length( r.xz + vec2( 0.0, 0.01 ) ); }
  else if ( q.y <= 0.848 && q.y > 0.6 ) { float x = r.z > 0.0 ? r.x : - r.x; n = 5; iu = inkA[ 5 ].x == 3.0 ? ( r.z > 0.0 ? x - 0.052 : x ) / 0.34 : x / 0.34 + 0.5; iv = r.y; iw = 0.34; }
  // (Right on the line between two places a point's neighbours are measured another way, and the soft edge of a drawing would be worked out from nonsense: there the edge is hard.)
  // (A drawing for his chest or for his back alone.)
  if ( n == 5 && inkA[ 5 ].x == 3.0 && ( ( inkA[ 5 ].y == 1.0 && r.z < 0.0 ) || ( inkA[ 5 ].y == 2.0 && r.z > 0.0 ) ) ) n = -1;
  inkSeam = fwidth( float( n ) ) > 0.0 ? 0.0 : 1.0;
  if ( n < 0 ) return 0.0;
  if ( inkOn[ n ] < 1 ) return 0.0;
  return inkOf( n, iu, iv, iw, dn );
}`;
const PAINT = `
int kind = vKind; float rough = 0.62; vec3 col; float rimK = 1.0; vec3 q = vec3( vR.x, vR.y - ${UP.toFixed(4)}, vR.z ); float ax = abs( vR.x ); inkPx = max( length( dFdx( vR.xyz ) ), length( dFdy( vR.xyz ) ) ); closeK = smoothstep( 0.0011, 0.0005, min( length( dFdx( vR.xyz ) ), length( dFdy( vR.xyz ) ) ) );
float open = mix( kind == 0 ? 0.86 : 0.74, 1.0, smoothstep( 0.15, 0.95, vK.x ) );
if ( kind == 0 ) {
  isSkin = 1.0; float ear = vK.z; float front = step( 0.028, q.z );
${MOUTH_GLSL}
  col *= 1.0 - 0.62 * smoothstep( 1.0, 0.55, length( ( vec3( ax, q.yz ) - vec3( 0.0074, 0.9142, 0.0885 ) ) * vec3( 230.0, 330.0, 130.0 ) ) );
  float face = smoothstep( 0.866, 0.876, q.y ) * step( 0.02, q.z );
  // Warm cheeks, nose and ears: one soft tint each.
  float warm = exp( - dot( ( vec3( ax, q.yz ) - vec3( 0.043, 0.921, 0.050 ) ) * vec3( 48.0, 62.0, 30.0 ), ( vec3( ax, q.yz ) - vec3( 0.043, 0.921, 0.050 ) ) * vec3( 48.0, 62.0, 30.0 ) ) ) + 0.7 * exp( - dot( ( q - vec3( 0.0, 0.922, 0.095 ) ) * 75.0, ( q - vec3( 0.0, 0.922, 0.095 ) ) * 75.0 ) ) + 0.6 * ear;
  col *= mix( vec3( 1.0 ), vec3( 1.10, 0.82, 0.76 ), clamp( warm, 0.0, 1.0 ) * ( 0.42 + 0.58 * markK.z ) );
  // The face's own form, painted so it reads in any light: eye sockets, the bridge and sides of the nose, forehead, cheekbones, chin and jaw.
  { float x1 = ax - 0.032, y1 = q.y - 0.957, x2 = ax - 0.0115, y2 = q.y - 0.931, x3 = ax - 0.048, y3 = q.y - 0.930;
    float dark = 0.20 * exp( - x1 * x1 * 3300.0 - y1 * y1 * 30000.0 ) + 0.15 * exp( - x2 * x2 * 60000.0 - y2 * y2 * 5200.0 ) + 0.12 * exp( - pow( ( q.y - 0.878 ) / 0.008, 2.0 ) );
    float lit_ = 0.17 * exp( - ax * ax * 42000.0 - pow( ( q.y - 0.933 ) / 0.015, 2.0 ) ) + 0.10 * exp( - ax * ax * 900.0 - pow( ( q.y - 0.990 ) / 0.012, 2.0 ) )
      + 0.11 * exp( - x3 * x3 * 6000.0 - y3 * y3 * 25000.0 ) + 0.10 * exp( - ax * ax * 4000.0 - pow( ( q.y - 0.884 ) / 0.005, 2.0 ) );
    col *= 1.0 + front * step( 0.866, q.y ) * 1.4 * ( lit_ - dark ); }
  // Hands: blood at the knuckles and tips, and the fold in each finger.
  if ( ax > 0.2 && vR.y < 0.66 ) { float g = downArm( vR.xyz );
    float warm2 = exp( - pow( ( g - 0.040 ) / 0.007, 2.0 ) ) + exp( - pow( ( g - 0.088 ) / 0.012, 2.0 ) );
    col *= mix( vec3( 1.0 ), vec3( 1.12, 0.88, 0.82 ), clamp( warm2, 0.0, 1.0 ) );
    col *= 1.0 - 0.22 * exp( - pow( ( g - 0.064 ) / 0.0024, 2.0 ) ); }
  if ( face > 0.0 && markK.x + markK.y > 0.0 ) {
    vec2 c = vec2( q.x, q.y ) * 170.0; vec2 h = vec2( h1( floor( c ) ), h1( floor( c ) + 7.0 ) ); float band = exp( - pow( ( q.y - 0.927 ) / 0.013, 2.0 ) );
    col *= mix( 1.0, 0.66, aa( ( length( fract( c ) - 0.5 - ( h - 0.5 ) * 0.5 ) - 0.20 ) / 170.0 ) * step( h.x, markK.x * 0.75 * band ) );
    vec2 c2 = q.xy * 42.0; vec2 h2 = vec2( h1( floor( c2 ) + 3.0 ), h1( floor( c2 ) + 11.0 ) );
    col *= mix( 1.0, 0.30, aa( ( length( fract( c2 ) - 0.5 - ( h2 - 0.5 ) * 0.6 ) - 0.055 ) / 42.0 ) * step( h2.x, markK.y * 0.30 ) );
  }
  { float ink = inkAt( vR.xyz );
    // On dark skin black ink all but vanishes: there the skin round a drawing is lifted a little and the ink is a deeper black, more the darker he is. Light skin: as it was.
    float deep = 1.0 - smoothstep( 0.022, 0.13, dot( toneC, vec3( 0.2126, 0.7152, 0.0722 ) ) );
    col = mix( col, col * 1.6 + vec3( 0.062, 0.040, 0.030 ), deep * inkNear );
    col = mix( col, mix( col * 0.012 + vec3( 0.007, 0.008, 0.011 ), vec3( 0.0015, 0.002, 0.004 ), deep ), ink ); isSkin *= 1.0 - 0.85 * ink; }
  isSkin *= 1.0 - hole;
  // A sleeve goes up inside the jersey and turns into its color there: an arm he lifts shows no edge, and no dark shoulder.
  { vec4 sl = vR.x > 0.0 ? sleeveL : sleeveR; if ( sl.a > 0.5 && ax > 0.13 && vR.y < 0.86 ) { float wr = downArm( vR.xyz ) + 0.002; float g = aa( wr ); float al = dot( vec3( ax, vR.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) ); vec3 cl = mix( bodyC * 0.8, sl.rgb, smoothstep( 0.058, 0.074, al ) ); col = mix( col, cl * mix( 0.72, 1.0, smoothstep( 0.0, 0.004, - wr ) ) * open, g ); isSkin *= 1.0 - g; } }
  if ( gloveOn > 0.5 && ax > 0.2 && vR.y < 0.75 ) { float gl = downArm( vR.xyz ) + 0.006; float g = aa( - gl ); col = mix( col, mix( gloveC, edgeC, aa( abs( gl - 0.006 ) - 0.0035 ) ), g ); isSkin *= 1.0 - g; }
  float near_ = closeK;
  float hs = hairAt( q - vec3( 0.0, coilK > 1.5 ? 0.0055 * ( 1.0 - 0.85 * near_ ) * ( vn( vec2( atan( q.x, q.z - 0.018 ) * 46.0, q.y * 520.0 ) ) - 0.42 ) : 0.0, 0.0 ), mix( ear, ( 0.32 + ( ear - 0.32 ) * 0.3 ) * ( 1.0 - smoothstep( 0.950, 0.956, q.y ) ) * ( 1.0 - smoothstep( 104.0, 116.0, azOf( q ) ) ), near_ ) ) * stripAt( q ); float fd = fadeAt( q );
  float wv = patK == 1 ? 0.62 + 0.38 * smoothstep( -0.3, 0.3, sin( distance( q, vec3( 0.0, 1.03, -0.03 ) ) * 640.0 + 1.2 * sin( q.x * 120.0 ) ) ) : 1.0;
  float hr = hairs( q ); float grow = hs * mix( fadeK.z, 1.0, fd ) * rootK.x * wv;
  col = mix( col, hairC * ( 0.62 + 0.62 * hr ), clamp( grow * 1.5 - ( 1.0 - hr ) * 0.75 * ( 1.0 - grow * 0.75 ), 0.0, 0.96 ) );
  float bd = beardAt( q, max( lip, hole ), ear );
  if ( near_ > 0.0 && rootK.y > 0.4 ) bd = mix( bd, max( lip, hole ) > 0.3 ? 0.0 : 0.97 * smoothstep( 0.15, 0.80, beardRound( q ) + 0.22 * ( vn( vec2( atan( q.x, q.z - 0.018 ) * 260.0, q.y * 520.0 ) ) - 0.5 ) ), near_ );
  float br0 = bd * rootK.y;
  // (A short beard painted on him up close wants body, most of all along his jaw, or it reads as a film over the skin.)
  if ( near_ > 0.0 && rootK.y > 0.4 && bd > 0.0 ) br0 *= 1.0 + near_ * ( 0.10 + 0.32 * ( 1.0 - smoothstep( 0.006, 0.022, q.y - lineAt( azOf( q ) ).z ) ) );
  col = mix( col, mix( beardC, toneC * 0.55, 0.06 * near_ ) * ( 0.62 + 0.62 * hr ), clamp( br0 * 1.45 - ( 1.0 - hr ) * 0.8 * ( 1.0 - br0 * 0.7 ), 0.0, 0.94 ) );
  // Brows: one bold stroke each, thick by the nose and tapering out.
  float bx = ( ax - 0.0305 ) / browK.z; float mid = 0.9735 + moodG.x * step( 0.0, q.x ) + browK.y * ( 1.0 - ( bx - 0.25 ) * ( bx - 0.25 ) ) + browK.w * ( ax - 0.0305 ) + 0.0068 * moodK.w + 0.0125 * moodK.z * ( 0.45 - smoothstep( 0.010, 0.046, ax ) );
  float br = max( abs( q.y - mid ) - browK.x * 0.5 * sqrt( clamp( 1.0 - pow( max( abs( bx ), 0.0 ), 5.0 ), 0.0, 1.0 ) ) * mix( 1.12, 0.62, smoothstep( -0.6, 1.0, bx ) ), ( abs( bx ) - 1.0 ) * 0.02 );
  float hb = vn( vec2( ( ax * 0.86 + q.y * 0.5 ) * 1150.0, ( q.y * 0.86 - ax * 0.5 ) * 260.0 ) ); float b = aa( br + ( hb - 0.6 ) * 0.0008 ) * step( 0.03, q.z ) * mix( 0.93, 1.0, hb );
  if ( cutK > 0.5 && q.x > 0.0 ) { float s = abs( q.x + ( q.y - 0.972 ) * 0.35 - 0.0400 ); if ( cutK > 1.5 ) s = min( s, abs( q.x + ( q.y - 0.972 ) * 0.35 - 0.0352 ) ); b *= smoothstep( 0.0007, 0.0011, s ); }
  col = mix( col, browC, b );
  rough = mix( 0.56 - 0.12 * lip, 0.95, max( b, max( hs * 0.8, bd * step( 0.4, rootK.y ) ) ) );
  // (Inside his mouth nothing shines but the teeth, a little, and no light comes round an edge.)
  rough = mix( rough, mix( 0.95, 0.5, toothK ), hole ); rimK *= 1.0 - hole;
  col *= mix( vec3( open, open * mix( open, 1.0, 0.4 ), open * mix( open, 1.0, 0.4 ) ), vec3( open ), 0.4 );
  // The eye: drawn, so it is as sharp as the screen from any distance. u goes out from his nose, v up.
  float u = ax - 0.0318, v = q.y - 0.9428 - 0.13 * u; float sd = q.x < 0.0 ? -1.0 : 1.0; float s = abs( u ) / 0.0202;
  if ( front > 0.5 && s < 1.45 && abs( v ) < 0.030 ) {
    float t = clamp( abs( u + 0.0016 ) / 0.0202, 0.0, 1.0 );
    float up0 = min( lidK.x * pow( 1.0 - pow( t, 2.4 ), 0.72 ), lidK.z - 0.05 * max( u, 0.0 ) ) * moodE.x, dn = - lidK.y * moodE.y * pow( 1.0 - pow( clamp( abs( u - 0.0022 ) / 0.0202, 0.0, 1.0 ), 2.6 ), 0.8 );
    float up = mix( up0, dn + 0.0004, max( lookK.z, wetK.x ) ); float edge = aa( ( s - 1.0 ) * 0.0202 );
    // The fold over it, and the shade it lies in.
    float fold = up0 + 0.0050 - 0.0016 * t; col *= 1.0 - mix( 0.42 * exp( - pow( ( v - fold ) / 0.0009, 2.0 ) ) * smoothstep( 1.28, 0.75, s ), 0.13 * exp( - pow( ( v - fold ) / 0.0019, 2.0 ) - s * s * s * s * 2.0 ), wetK.x );
    col *= 1.0 - 0.20 * ( 1.0 - wetK.x ) * smoothstep( 0.0, 0.0012, fold - v ) * step( up, v ) * smoothstep( 1.15, 0.8, s );
    // (Shut outright, a scene: the lid is his skin, lit as the face round it is. Only a soft crease and the lashes; anything more read as a disc on the eye.)
    col *= 1.0 - ( 0.22 - 0.15 * wetK.x ) * exp( - pow( ( v - dn + 0.0042 ) / 0.0018, 2.0 ) ) * smoothstep( 1.1, 0.5, s );
    float e = aa( max( v - up, dn - v ) ) * edge * ( 1.0 - wetK.x );
    vec3 ec = vec3( 0.90, 0.885, 0.87 ) * ( 1.0 - 0.30 * smoothstep( 0.45, 1.0, s ) );
    vec2 c = vec2( u + 0.0014 - ( lookK.x + moodG.y ) * sd, v + 0.0002 - lookK.y - moodG.z ); float rr = length( c ), an = atan( c.y, c.x );
    vec3 ic = mix( irisC * 2.4 + 0.035, irisC * 0.75, smoothstep( -0.0075, 0.0060, c.y ) ) * ( 0.82 + 0.36 * vn( vec2( an * 5.0 + 20.0, rr * 420.0 ) ) );
    ec = mix( irisC * 0.16, ec, smoothstep( 0.0099, 0.0106, rr ) ); ec = mix( ic, ec, smoothstep( 0.0087, 0.0096, rr ) ); ec = mix( vec3( 0.006 ), ec, smoothstep( 0.0045, 0.0051, rr ) );
    ec *= mix( 0.34, 1.0, smoothstep( 0.0002, 0.0058, up - v ) );
    vec2 g = vec2( c.x * sd, c.y ); ec = mix( vec3( 1.25 ), ec, smoothstep( 0.0021, 0.0026, length( g - vec2( -0.0036, 0.0042 ) ) ) ); ec += 0.30 * irisC * smoothstep( 0.0022, 0.0, length( g - vec2( 0.0036, -0.0042 ) ) );
    ec = mix( ec, vec3( 0.66, 0.36, 0.33 ), 0.75 * smoothstep( 0.0030, 0.0010, length( vec2( u + 0.0186, ( v + 0.0008 ) * 0.8 ) ) ) );
    col = mix( col, ec, e ); isSkin *= 1.0 - e; rough = mix( rough, 0.14, e );
    // Lashes: thin by the nose, heavier outside, with a small turn-up; and a soft line below.
    float th = mix( 0.0011, 0.0031, smoothstep( -0.018, 0.017, u ) ); float wing = up + smoothstep( 0.013, 0.024, u ) * 0.0026;
    float la = aa( max( wing - 0.0005 - v, v - wing - th * smoothstep( 1.16, 0.92, s ) ) ) * step( s, u < 0.0 ? 1.0 : 1.16 );
    col = mix( col, vec3( 0.022, 0.015, 0.013 ), la ); rough = mix( rough, 1.0, la );
    col = mix( col, toneC * vec3( 0.30, 0.22, 0.20 ), 0.62 * aa( abs( v - dn ) - 0.00042 ) * edge );
  }
} else if ( kind == ${K.hair} || kind == ${K.beard} ) {
  // (How near: 0 in a game, 1 where a face fills the screen. inkPx is how much of him one pixel covers.)
  float close_ = closeK;
  float grain = close_ > 0.0 ? vn( vec2( atan( vR.x, vR.z - 0.018 ) * 260.0, vR.y * 520.0 ) ) : 0.5;
  // (Up close a short beard's edge is hairs, not a cut-out.)
  // (Up close its shell is a flat block: there it is left to the paint on his skin.)
  if ( kind == ${K.beard} && vR.w < 1.5 && ( close_ > 0.05 || beardAt( vR.xyz, 0.0, 0.0 ) < 0.5 ) ) discard;
  if ( kind == ${K.beard} && mouthBare( vM ) ) discard;
  float bare = 0.0;
  vec3 base = kind == ${K.beard} ? beardC : mix( hairC, tipC, smoothstep( 0.45, 0.62, vK.x ) ); float lit;
  if ( vR.w > 2.5 ) { float sw = sin( 6.2832 * vMapUv.x + vMapUv.y * 6.5 + vK.z * 6.0 ); lit = mix( 0.34, 1.22, smoothstep( 0.42, 0.95, vK.x ) ) * mix( 0.80, 1.14, smoothstep( -0.5, 0.6, sw ) ) * ( 0.90 + 0.20 * vK.z ); }
  if ( vR.w > 2.5 && coilK > 1.5 ) lit = mix( 0.62, 1.1, smoothstep( 0.3, 0.95, vK.x ) ) * ( 0.78 + 0.44 * vn( vMapUv * vec2( 11.0, 6.0 ) + vK.z * 17.0 ) );
  else if ( vR.w > 2.5 ) {}
  else if ( vR.w > 1.5 ) {
    // A sculpted lock: grooves along it, dark where it starts, light where it turns.
    float gr = 0.5 + 0.5 * sin( vMapUv.x * 6.2832 * 4.0 + vK.z * 9.0 ); lit = mix( 0.72, 1.12, smoothstep( 0.0, 0.5, vK.x ) ) * mix( 0.91, 1.06, gr ) * ( 0.90 + 0.20 * vK.z );
  } else if ( vR.w > 0.5 ) { vec2 k = vec2( atan( vR.x, vR.z - 0.018 ) * 30.0, acos( clamp( ( vR.y - 0.938 ) / 0.09, -1.0, 1.0 ) ) * 34.0 ); vec2 ci = floor( k ); float cd = 1.0;
    for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) { vec2 o = vec2( float( i ), float( j ) ); vec2 w = o + h22( ci + o ) - fract( k ); cd = min( cd, dot( w, w ) ); }
    float coil = mix( 1.12, 0.72, smoothstep( 0.05, 0.62, cd ) );
    if ( coilK > 1.5 ) {
      // Coils big enough to see on a phone, lit on their crowns; broken at the hairline, and thin enough down a fade for skin to show.
      vec3 cq = vec3( vR.xyz * 215.0 ); float c1 = vn( cq.xy + cq.z * 0.71 ); float c2 = vn( cq.zy * 1.13 + 7.3 - cq.x * 0.57 ); coil = mix( 0.58, 1.36, smoothstep( 0.22, 0.78, 0.5 * ( c1 + c2 ) ) );
      float dl = vMapUv.x - lineAt( vMapUv.y ).x; float fu = fadeK.x > 0.0 ? fadeAt( vec3( vR.x, vMapUv.x, vR.z ) ) : 1.0; float dn = vn( vec2( atan( vR.x, vR.z - 0.018 ) * 46.0, vR.y * 520.0 ) );
      bare = dl < 0.0065 * dn - 0.0012 || dn > 0.22 + 1.1 * fu ? 1.0 : 0.0;
      // (Up close those bits read as torn skin: there the hair thins into it softly.)
      if ( close_ > 0.0 ) bare = mix( bare, 0.6 * max( smoothstep( 0.004, -0.002, dl - 0.002 ), smoothstep( -0.25, 0.25, dn - 0.22 - 1.1 * fu ) ), close_ );
    }
    // Combed hair: the same clumps its shape has, with fine strands in them.
    float fu = vMapUv.x + 0.13 * sin( vMapUv.y * 1.7 + sin( vMapUv.x * 0.9 ) * 2.0 ); float ed = abs( fract( fu ) - 0.5 ) * 2.0;
    float comb = mix( 1.06, 0.62, smoothstep( 0.66, 1.0, ed ) ) * ( 0.97 + 0.055 * sin( fu * 44.0 ) );
    lit = mix( 0.62, 1.04, vK.y ) * mix( mix( 0.80 + 0.36 * hairs( vR.xyz ), coil, min( coilK, 1.0 ) ), comb, vK.z );
    if ( patK == 2 ) { float ra = atan( vR.x, max( 0.004, vR.y - 0.900 ) ) * 8.0; float c = abs( sin( ra ) ); float al = atan( vR.z, vR.y - 0.900 ) * 17.0; float sd = cos( ra ) * sin( ra ) > 0.0 ? 1.0 : -1.0;
      lit = mix( 0.70, 1.14, abs( sin( al + sd * acos( c ) * 1.3 ) ) ) * mix( 0.6, 1.0, c ); base = mix( toneC * 0.62 / max( lit, 0.2 ), base, max( smoothstep( 0.05, 0.13, c ), smoothstep( 0.922, 0.912, vR.y ) ) ); } }
  else if ( kind == ${K.beard} ) { lit = 0.60 + 0.62 * hairs( vR.xyz ); }
  else {
    // Braids and locs: wound round.
    float tw = vK.y * 3.19; float ro = tw < 0.1 ? 0.66 + 0.20 * sin( vMapUv.x * 25.0 + vK.z * 9.0 ) : tw < 0.9 ? 0.35 + 0.5 * vn( vec2( vMapUv.x * 5.0, vMapUv.y * 0.9 + vK.z * 30.0 ) ) : tw > 1.5 ? abs( sin( vMapUv.y * 1.25 + ( vMapUv.x < 0.5 ? 1.0 : -1.0 ) * vMapUv.x * 6.283 ) ) : 0.5 + 0.5 * sin( vMapUv.y * 1.7 + vMapUv.x * 6.283 ); lit = mix( 0.50, 1.20, ro ) * ( 0.84 + 0.32 * vK.z );
  }
  // Up close a beard is many fine hairs: the locks' own light and dark (scales, from near) is evened out, and a flat short one gets a grain.
  if ( kind == ${K.beard} && close_ > 0.0 ) lit = mix( lit, ( vR.w > 1.5 ? 0.90 : mix( 0.9, lit, 0.4 ) ) * ( 0.62 + 0.76 * grain ), 0.75 * close_ );
  col = base * lit; rough = 0.74; rimK = 1.5;
  // Coiled hair is matte, with a soft light on top and none of the hard edge.
  if ( kind == ${K.hair} && vR.w > 0.5 && coilK > 0.5 ) { rough = 0.93; rimK = 0.8; col *= 1.0 + 0.34 * smoothstep( 0.955, 1.04, vR.y ); }
  // (Skin showing through: painted, never cut away, so nothing behind his head can be seen through his hair.)
  if ( bare > 0.0 ) col = mix( col, mix( toneC * 0.72, col, 0.52 ), bare );
} else if ( kind == ${K.tie} ) { col = vec3( 0.022 ); }
else if ( kind == ${KIND.kit} ) {
  bool front = vR.z > -0.004; vec2 uv = vec2( ( front ? vR.x : - vR.x ) / 0.30 + 0.5, ( vR.y - 0.575 ) / 0.30 );
  col = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D( kitT, vec2( uv.x * 0.5 + ( front ? 0.0 : 0.5 ), uv.y ) ).rgb : bodyC;
  float on = step( 0.085, ax ); float sd = abs( vR.z + 0.006 ) + 0.10 * max( 0.0, vR.y - 0.70 );
  float st = sideK == 0 ? aa( sd - 0.0165 ) : sideK == 1 ? aa( abs( sd - 0.012 ) - 0.0042 ) : sideK == 2 ? aa( sd - 0.008 ) : sideK == 3 ? max( aa( sd - 0.0045 ), aa( abs( sd - 0.0135 ) - 0.0028 ) ) : 0.0; st *= on;
  col = mix( col, edgeC, st ); float ed = vK.y * 0.03; col = mix( col, edgeC, aa( ed - 0.0088 ) ); if ( sideK == 1 || sideK == 3 ) col = mix( col, bodyC, aa( abs( ed - 0.0062 ) - 0.0011 ) );
  rough = 0.72; col *= open;
  // Through the armhole it is him you see, not cloth.
  { float in1 = smoothstep( 0.35, 0.65, vK.z ); col = mix( col, toneC * 0.86, in1 ); isSkin = in1; }
} else if ( kind == ${K.shorts} ) {
  col = bodyC; float on = step( 0.108, ax ); float sd = abs( vR.z - 0.004 ) - 0.05 * max( 0.0, 0.50 - vR.y );
  float st = sideK == 0 ? aa( sd - 0.0165 ) : sideK == 1 ? aa( abs( sd - 0.012 ) - 0.0042 ) : sideK == 2 ? aa( sd - 0.008 ) : sideK == 3 ? max( aa( sd - 0.0045 ), aa( abs( sd - 0.0135 ) - 0.0028 ) ) : 0.0; st *= on;
  col = mix( col, edgeC, max( st, aa( vR.y - 0.3645 ) ) ); rough = 0.70; col *= open;
} else if ( kind == ${KIND.band} ) { col = mix( edgeC, bodyC, aa( abs( vR.y - 0.572 ) - 0.0042 ) ); col *= open; rough = 0.7; }
else if ( kind == ${K.sock} ) { col = mix( sockC, accentC, aa( abs( vR.y - vK.y * 0.3 + 0.013 ) - 0.0024 ) * step( 0.13, vK.y * 0.3 ) ); col *= open; rough = 0.85; }
else if ( kind == ${K.fshirt} ) {
  bool front = vR.z > -0.004; vec2 uv = vec2( ( front ? vR.x : - vR.x ) / 0.30 + 0.5, ( vR.y - 0.575 ) / 0.30 );
  col = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D( kitT, vec2( uv.x * 0.5 + ( front ? 0.0 : 0.5 ), uv.y ) ).rgb : bodyC;
  // Sleeve bands and the collar.
  vec3 S = vec3( 0.11455, 0.81148, 0.01148 ); float al = dot( vec3( ax, vR.yz ) - S, normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) );
  float sl = step( 0.125 + 0.050 * clamp( ( 0.775 - vR.y ) / 0.06, 0.0, 1.0 ), ax ); float bands = sideK == 2 ? aa( abs( al - 0.070 ) - 0.010 ) : sideK == 0 ? max( aa( abs( al - 0.078 ) - 0.0055 ), aa( abs( al - 0.060 ) - 0.0055 ) ) : sideK == 1 ? aa( 0.066 - al ) : sideK == 3 ? max( aa( abs( al - 0.069 ) - 0.0075 ), max( aa( abs( al - 0.084 ) - 0.0028 ), aa( abs( al - 0.054 ) - 0.0028 ) ) ) : aa( 0.082 - al );
  col = mix( col, edgeC, bands * sl ); if ( ax < 0.09 && vR.y > 0.80 ) col = mix( col, edgeC, aa( vK.y * 0.03 - 0.0085 ) );
  rough = 0.6; col *= open; col = mix( col, bodyC * 0.34, smoothstep( 0.35, 0.65, vK.z ) );
} else if ( kind == ${K.fpants} ) {
  col = pantsC; float on = step( 0.072, ax ); float sd = abs( vR.z - 0.004 );
  col = mix( col, stripeC, on * ( sideK == 4 ? 0.0 : sideK == 0 || sideK == 3 ? max( aa( sd - 0.0045 ), aa( abs( sd - 0.0135 ) - 0.0032 ) ) : aa( sd - 0.0125 ) ) );
  col = mix( col, stripeC * 0.5, aa( abs( vR.y - 0.5745 ) - 0.0085 ) ); rough = 0.55; col *= open;
} else if ( kind == ${K.helmet} ) {
  vec3 h = vR.xyz - vec3( 0.0, 0.976, -0.003 ); float s = fract( atan( h.x, h.z ) / 6.2832 + 1.0 ); float el = asin( clamp( normalize( h / vec3( 0.0985, 0.096, 0.108 ) ).y, -1.0, 1.0 ) );
  col = textureGrad( shellT, vec2( s, 0.5 + el / 3.14159 ), vec2( 0.0015, 0.0 ), vec2( 0.0, 0.003 ) ).rgb;
  col = mix( col, vec3( 0.02, 0.021, 0.026 ), step( 0.5, vK.y ) ); rough = mix( 0.22, 0.9, step( 0.5, vK.y ) ); col *= mix( 0.8, 1.0, vK.x );
} else if ( kind == ${K.cage} ) { col = cageC; rough = 0.35; }
else if ( kind == ${K.cleat} ) {
  // Football's: one dark boot down to a thin plate, a slash of his second color, studs under it. No sneaker's white midsole.
  float x = ax - 0.113; float y = vR.y, z = vR.z; float side = step( 0.016, abs( x ) );
  col = shoeC;
  col = mix( col, accentC, aa( abs( ( z - 0.028 ) - 0.9 * ( y - 0.056 ) ) - 0.011 ) * side * step( y, 0.085 ) );
  col = mix( col, soleC, step( abs( x ), 0.0165 ) * step( 0.066, y ) * step( z, 0.098 ) * step( 0.022, z ) * aa( abs( fract( z * 82.0 ) - 0.5 ) / 82.0 - 0.0022 ) );
  col = mix( col, accentC * 0.45, step( 0.112, y ) * aa( length( vec2( x, z + 0.004 ) ) - 0.0405 ) );
  float stud = aa( ( abs( fract( z * 34.0 + 0.2 ) - 0.5 ) - 0.2 ) / 34.0 );
  col = mix( col, mix( vec3( 0.012 ), vec3( 0.5, 0.52, 0.56 ), stud ), aa( y - 0.017 ) );
  col = mix( col, accentC * 0.6, aa( abs( y - 0.021 ) - 0.0035 ) );
  rough = 0.3; col *= open;
}
else if ( kind == ${KIND.shoe} ) {
  float x = ax - 0.113; float y = vR.y, z = vR.z; float s = y - 0.0375 - 0.010 * smoothstep( 0.10, 0.15, z );
  col = shoeC; float side = step( 0.016, abs( x ) );
  // Ours: three drops that grow toward the toe.
  col = mix( col, accentC, aa( min( min( length( vec2( z + 0.002, y - 0.074 ) ) - 0.0062, length( vec2( z - 0.022, y - 0.064 ) ) - 0.0084 ), length( vec2( z - 0.052, y - 0.058 ) ) - 0.0108 ) ) * side );
  col = mix( col, accentC, aa( - ( z - 0.112 ) - 0.25 * ( y - 0.05 ) ) ); col = mix( col, accentC, aa( z + 0.040 ) * step( 0.05, y ) );
  float lace = step( abs( x ), 0.0165 ) * step( 0.066, y ) * step( z, 0.098 ) * step( 0.022, z );
  col = mix( col, mix( shoeC * 0.55, soleC, aa( ( abs( fract( z * 82.0 ) - 0.5 ) - 0.27 ) / 82.0 ) ), lace );
  col = mix( col, accentC * 0.45, step( 0.112, y ) * aa( length( vec2( x, z + 0.004 ) ) - 0.0405 ) );
  col = mix( col, soleC, aa( s ) ); col = mix( col, accentC, aa( y - 0.0125 ) );
  rough = y < 0.036 ? 0.55 : 0.38; col *= open;
} else { col = vR.rgb * mix( 0.7, 1.0, vK.x ); rough = kind == ${KIND.rubber} ? 0.3 : 0.75; }
diffuseColor.rgb = col;`;
const tint = (hex: string) => new THREE.Color(hex);
const sleeve = (hex: string | undefined) => {
  const c = tint(hex ?? "#000000");
  return new THREE.Vector4(c.r, c.g, c.b, hex ? 1 : 0);
};
/** Black hair painted black shows no shape at all: the darkest are lifted to a soft warm black. */
function strandTint(hex: string): THREE.Color {
  const c = tint(hex);
  return c.lerp(
    new THREE.Color("#54443b"),
    0.17 * (1 - smooth((c.r * 0.3 + c.g * 0.59 + c.b * 0.11) / 0.09)),
  );
}
function skinTone(hex: string): THREE.Color {
  const c = tint(hex);
  const h = c.getHSL({ h: 0, s: 0, l: 0 });
  // His own tone, clean and a little richer; the palest held back from the lights.
  // (Warm lamps add a lot of orange of their own to light skin.)
  const light = clamp((h.l - 0.3) / 0.35);
  c.setHSL(
    h.h + 0.006 * light,
    Math.min(1, h.s * lerp(1.1, 0.92, light) + 0.02),
    Math.min(0.64, h.l * lerp(1.12, 0.98, light)),
  );
  return c;
}
/**
 * What anybody made on this page has needed of the paint so far. The rest is left out of the text before the phone builds it: building took seconds, and
 * most of them were for tattoos nobody there had. It only grows, so the men made together share one version. "old": the first patterns; "sleeve": the sheet of
 * drawings, one or many; "foot": football's clothes.
 */
const worn = new Set<string>();
/** What a man of this look has tattooed where, as he will be made. */
export const inkOfLook = (ap: HeroSpec["ap"], seed: number): Record<string, string> => ap.hero?.ink ?? inkFor(ap.tattoos, seed);
/**
 * Who can come in, said before anybody is built: a substitute with ink arriving after the paint was built would be a second build in the middle of play.
 * Returns what the paint now keeps.
 */
export function sayWorn(inks: readonly Record<string, string>[], football = false): string[] {
  for (const ink of inks) for (const p of INK_AT) {
    const [kind] = inkSpec(ink[p], p);
    if (kind) worn.add(kind === 1 ? "old" : "sleeve");
  }
  if (football) for (const w of ["foot", "old", "sleeve"]) worn.add(w);
  return [...worn].sort();
}
/** The paint without what nobody has on. Every cut leaves the same picture for whoever is here. */
function cutPaint(glsl: string, paint: string): [string, string] {
  const ink = worn.has("old") || worn.has("sleeve");
  if (!ink) glsl = glsl.replace("float inkAt( vec3 r ) {", "float inkAt( vec3 r ) { return 0.0;");
  if (!worn.has("old")) glsl = glsl.replace("return tat( int( A.w ), u, v ); }", "return 0.0; }");
  // (A single drawing is left in whenever the sheet is: cutting it moved a few points on the hands.)
  if (!worn.has("sleeve")) glsl = glsl.replace("if ( v < B.x || v > B.y || textureSize", "if ( true || textureSize");
  if (!worn.has("foot")) paint = paint.replace(/kind == (\d+)/g, (m, n) => ([K.fshirt, K.fpants, K.helmet, K.cage, K.cleat].some((f) => f === Number(n)) ? "false" : m));
  return [glsl, paint];
}
/**
 * The material's own "map" is only there so that the surface has its coordinates: the paint reads the lettering by another name. It must not be the
 * lettering itself, or the shadow pass asks for that first, before it can be drawn again.
 */
const unread = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
unread.colorSpace = THREE.SRGBColorSpace;
unread.needsUpdate = true;
function bodyMat(
  l: Paint,
  kitPic: THREE.Texture,
  shell: THREE.Texture | null,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: unread,
    color: "#ffffff",
    roughness: 0.6,
    metalness: 0,
    envMapIntensity: 0.55,
    shadowSide: THREE.BackSide,
  });
  // (His own clothes, or the clothes' paint with nothing on: the same text either way, so one version to build.)
  const st = l.street ?? (street.paint && { ...street.paint, uniforms: street.paint.uniforms() });
  const tone = skinTone(l.skin);
  const lum = tone.r * 0.3 + tone.g * 0.59 + tone.b * 0.11;
  const lipC = tone
    .clone()
    .multiply(
      new THREE.Color(1, 1, 1).lerp(
        new THREE.Color().setRGB(0.94, 0.6, 0.58),
        clamp(0.62 + lum * 0.5),
      ),
    );
  const b = BROW[clamp(Math.round(l.brow.style), 0, 11)]!;
  const natural = tint(l.beard).getHSL({ h: 0, s: 0, l: 0 });
  const k = l.kit;
  const inks = INK_AT.map((p) => inkSpec(l.ink[p], p));
  for (const i of inks) if (i[0]) worn.add(i[0] === 1 ? "old" : "sleeve");
  // (Football makes its men one by one, some after the first was built: it keeps the tattoos in, or a second build could land in play.)
  if (l.football) for (const w of ["foot", "old", "sleeve"]) worn.add(w);
  // (The closet builds its paint ahead, for whatever gets picked there: tattoos too, or the first one picked would be a second wait.)
  if ((l.street ?? street.paint)?.key.endsWith("-all")) for (const w of ["old", "sleeve"]) worn.add(w);
  const u = {
    ...mapUniforms(l.map),
    kitT: { value: kitPic },
    toneC: { value: tone },
    lipC: { value: lipC },
    hairC: { value: strandTint(l.hair) },
    tipC: { value: strandTint(l.tips ?? l.hair) },
    beardC: { value: strandTint(l.beard) },
    browC: {
      value: tint(l.brow.color ?? (natural.s > 0.55 && natural.l > 0.2 ? "#241812" : l.beard)).lerp(
        new THREE.Color("#3a2c25"),
        0.06,
      ),
    },
    browK: {
      value: new THREE.Vector4(b[0] / 1000 + 0.0012, b[1] / 1000, b[2] / 1000, b[3] / 1000),
    },
    lidK: { value: new THREE.Vector4(l.lid[0], l.lid[1], l.lid[2], 0) },
    // (What he shows while he talks or listens in a career's scene: career/tale/feel.ts. As it stands, the face he was made with.)
    moodK: { value: new THREE.Vector4(0, 0, 0, 0) },
    moodE: { value: new THREE.Vector2(1, 1) },
    // (The mouth by itself, its lines, and a brow and a glance of its own: mouth.ts.)
    mouthK: { value: new THREE.Vector4(0, 0, 0, 0) },
    moodL: { value: new THREE.Vector4(0, 0, 0, 0) },
    moodG: { value: new THREE.Vector3(0, 0, 0) },
    // (Eyes shut outright, and tears: x and y.)
    wetK: { value: new THREE.Vector2(0, 0) },
    lookK: { value: l.look },
    coilK: { value: isCoiled(l.map.h) ? 2 : (l.map.h.curl ?? 0) >= 0.8 ? 1 : 0 },
    cutK: { value: l.brow.cut === "two" ? 2 : l.brow.cut === "one" ? 1 : 0 },
    irisC: { value: tint(l.eye) },
    markK: {
      value: new THREE.Vector4(
        l.marks["freckles"] ?? 0,
        l.marks["moles"] ?? 0,
        l.marks["blush"] ?? 0,
        0,
      ),
    },
    rootK: { value: new THREE.Vector3(l.map.h.len ? 0.92 : 0.06, l.map.b.root, 0) },
    inkOn: { value: inks.map((i) => i[0]) },
    inkA: { value: inks.map((i) => new THREE.Vector4(i[0], i[1], i[2], i[3])) },
    inkB: { value: inks.map((i) => new THREE.Vector4(i[4], i[5], i[6], i[7])) },
    flashT: { value: inks.some((i) => i[0] > 1) ? flashSheet(inks.some(needsNew)) : blank },
    edgeC: { value: tint(k.edge) },
    bodyC: { value: tint(k.body) },
    inkC: { value: tint(k.ink) },
    shoeC: { value: tint(k.shoe) },
    accentC: { value: tint(k.accent) },
    soleC: { value: tint(k.sole) },
    sockC: { value: tint(k.sock) },
    sideK: { value: k.side ?? 0 },
    shellT: { value: shell ?? kitPic },
    gloveOn: { value: l.football && !l.football.bare ? 1 : 0 },
    sleeveL: { value: sleeve(l.football?.sleeves?.l) },
    sleeveR: { value: sleeve(l.football?.sleeves?.r) },
    gloveC: { value: tint(l.football?.glove ?? "#ffffff") },
    pantsC: { value: tint(l.football?.pants ?? "#ffffff") },
    stripeC: { value: tint(l.football?.stripe ?? "#ffffff") },
    cageC: { value: tint(l.football?.cage ?? "#888888") },
    ...st?.uniforms,
  };
  const fixed = !l.street && street.paint?.fix ? street.paint.fix(PAINT) : PAINT;
  const [glsl, paint] = st ? [GLSL + st.head, fixed.replace("} else { col = vR.rgb", `} ${st.body} else { col = vR.rgb`)] : [GLSL, PAINT];
  // (What he is painted with, for whoever changes one of his colors later: no new version of the paint for that.)
  m.userData["paint"] = u;
  const gold = !!st?.gold;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, EDGE);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aK; attribute vec4 aR; varying vec4 vK; varying vec4 vR; flat varying int vKind; uniform vec4 mouthK, moodK, moodL; varying vec3 vM;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\nvK = aK; vR = aR; vKind = int( aK.w * 255.0 + 0.5 );${MOUTH_MOVES}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uEdge; uniform float uEdgeDark; uniform float uFade;\n${cutPaint(glsl, paint)[0]}`)
      .replace("#include <lights_physical_pars_fragment>", SOFT)
      .replace("#include <map_fragment>", cutPaint(glsl, gold ? golden(paint) : paint)[1])
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;")
      // A bright edge from behind and above, so he stands out from anything.
      .replace(
        "#include <opaque_fragment>",
        (gold ? GOLDEN.light : "") + "{ float rim = smoothstep( 0.58, 0.84, 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ) ) * ( 0.3 + 0.7 * saturate( normal.y + 0.25 ) ); outgoingLight += ( diffuseColor.rgb * 0.75 + 0.07 ) * rim * 0.6 * rimK; }\n" + EDGE_GLSL + "outgoingLight = max( outgoingLight, vec3( 0.0 ) );\n#include <opaque_fragment>",
      );
  };
  m.customProgramCacheKey = () => `${st ? `arcade-6-${st.key}` : "arcade-6"}+${[...worn].sort().join(".")}`;
  m.userData["face"] = { mouth: u.moodK.value, eyes: u.moodE.value, lips: u.mouthK.value, lines: u.moodL.value, more: u.moodG.value, wet: u.wetK.value };
  return m;
}
/**
 * Gold, for the one piece that is (gloves: gloveOn 2). What a room would throw back from it, dark below and bright above, and one hard light. It goes
 * by how the surface lies to the eye, so it runs over his hands as they move; from far off light and dark lie further apart and the hard light is
 * wider, or it would be yellow. As bright as the light he stands in. Only in the paint when somebody there wears it (`gold`): it costs time to build.
 */
const GOLDEN = {
  glove: `  if ( gloveOn > 1.5 && ax > 0.2 && vR.y < 0.75 ) { float gl = downArm( vR.xyz ) + 0.006; goldK = aa( - gl ) * ( 1.0 - 0.7 * aa( abs( gl - 0.006 ) - 0.0035 ) ) * open; }\n`,
  light: "if ( goldK > 0.0 ) { vec3 gv = normalize( vViewPosition ), gr = reflect( - gv, normal ); float gh = gr.y * 0.85 + gr.x * 0.35; vec3 gc = mix( vec3( 0.16, 0.060, 0.004 ), vec3( 0.74, 0.35, 0.022 ), smoothstep( -0.60, 0.15, gh ) ); gc = mix( gc, vec3( 1.20, 0.76, 0.14 ), smoothstep( 0.30, 0.55, gh ) ); gc = mix( gc, vec3( 0.50, 0.21, 0.012 ), 0.85 * smoothstep( 0.60, 0.86, gh ) ); float gf = smoothstep( 4.5, 9.0, length( vViewPosition ) ); gc *= mix( vec3( 1.0 ), mix( vec3( 0.50, 0.40, 0.30 ), vec3( 1.25 ), smoothstep( -0.15, 0.45, gh ) ), gf ); gc += vec3( 1.9, 1.7, 1.15 ) * mix( 1.0, 2.2, gf ) * pow( saturate( dot( gr, normalize( vec3( 0.42, 0.62, 0.66 ) ) ) ), mix( 34.0, 9.0, gf ) ); float gl0 = dot( outgoingLight, vec3( 0.3333 ) ) / max( dot( diffuseColor.rgb, vec3( 0.3333 ) ), 0.02 ); outgoingLight = mix( outgoingLight, gc * clamp( gl0, 0.45, 1.05 ), min( goldK, 0.94 ) ); }\n",
};
const golden = (paint: string) => paint.replace("float rimK = 1.0;", "float rimK = 1.0, goldK = 0.0;").replace("  float hs = hairAt(", `${GOLDEN.glove}  float hs = hairAt(`);
/** Two colors too close to tell apart at the edge of a letter. */
const alike = (a: string, b: string) => {
  const [p, q] = [tint(a), tint(b)];
  return Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b) < 0.32;
};
/**
 * The front and back of his shirt, side by side. Safari holds a canvas' memory until its size is nothing, so it is emptied once it is on the graphics
 * chip. Should it be needed there again (another surface, the phone took the graphics away, he was put away and brought back) it is drawn again first:
 * `again`, asked before every picture of him.
 */
function letters(k: Kit, size: number, fb?: FootballKit): { pic: THREE.CanvasTexture; again(r: THREE.WebGLRenderer): void } {
  const cv = document.createElement("canvas");
  const pic = new THREE.CanvasTexture(cv);
  pic.colorSpace = THREE.SRGBColorSpace;
  pic.anisotropy = 4;
  pic.onUpdate = () => void (cv.width = cv.height = 0);
  const draw = () => void paintLetters(cv, k, size, fb);
  draw();
  return {
    pic,
    again(r) {
      if (cv.width || (r.properties.get(pic) as { __webglTexture?: unknown }).__webglTexture) return;
      draw();
      pic.needsUpdate = true;
    },
  };
}
function paintLetters(cv: HTMLCanvasElement, k: Kit, size: number, fb?: FootballKit): void {
  cv.width = size * 2;
  cv.height = size;
  const c = cv.getContext("2d")!;
  c.fillStyle = k.body;
  c.fillRect(0, 0, size * 2, size);
  const s = size / 512;
  c.scale(s, s);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  const out = fb
    ? fb.outline
    : alike(k.edge, k.ink)
      ? `#${tint(k.body).multiplyScalar(0.3).getHexString()}`
      : k.edge;
  const put = (t: string, x: number, y: number, px: number, max: number, line: number) => {
    c.font = `700 ${px}px "Barlow Condensed", "Arial Narrow", system-ui, sans-serif`;
    // Fattened, then outlined: heavy block letters.
    c.letterSpacing = `${Math.round(px * 0.05)}px`;
    const w = Math.min(1, max / Math.max(1, c.measureText(t).width));
    c.save();
    c.translate(x, y);
    c.scale(w * 1.12, 1);
    if (line) {
      c.strokeStyle = out;
      c.lineWidth = px * 0.075 + line * 2;
      c.strokeText(t, 0, 0);
    }
    c.strokeStyle = c.fillStyle = k.ink;
    c.lineWidth = px * 0.03;
    c.strokeText(t, 0, 0);
    c.fillText(t, 0, 0);
    c.restore();
  };
  if (k.word) put(k.word, 256, 186, 74, 262, 5);
  put(k.num, 256, k.word ? 300 : fb ? 262 : 250, k.word ? 176 : fb ? 270 : 230, fb ? 250 : 200, 10);
  if (k.name) put(k.name, 768, fb ? 92 : 124, fb ? 62 : 58, fb ? 330 : 290, 0);
  put(k.num, 768, fb ? 262 : 272, fb ? 290 : 250, fb ? 290 : 250, 11);
}

/** The team's paint on a helmet: one picture shared by everybody who wears it. */
const shells = new WeakMap<object, THREE.CanvasTexture>();
function shellPic(art: CanvasImageSource): THREE.CanvasTexture {
  let t = shells.get(art);
  if (!t) {
    t = new THREE.CanvasTexture(art as HTMLCanvasElement);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    shells.set(art, t);
  }
  return t;
}

// ── the man ─────────────────────────────────────────────────────────────────

/** How much further apart the ready-made heads are than the old man's: at this size a small difference is none. */
const PUSH = 1.7;
/** Ones that add up to too much of a good thing. */
const HELD: Record<string, number> = {
  "heft+": 0.55,
  "cheeks+": 0.55,
  "jaw+": 0.5,
  square: 0.5,
  tri: 0.55,
  "nose+": 0.6,
  "nlen+": 0.6,
  "chin+": 0.6,
  "headl+": 0.7,
  epi: 0.6,
  afro: 0.55,
  "flare+": 0.5,
  "nball+": 0.5,
  "bridge+": 0.7,
  "lids+": 0.6,
  "age+": 0.7,
};
/** What already comes through on the ordinary body, by level and pieces: that stays as it is. */
const plainThrough = new Map<string, Map<number, number>>();
function mended(skin: Part, d: Parts, w: Partial<Record<string, number>>, over: NonNullable<Street["over"]>, skull: Skull, level: Level, put: Put, drawn: (i: number) => boolean): Part {
  const id = `${level}/${over.key}`;
  let ordinary = plainThrough.get(id);
  if (!ordinary) {
    const plain = fleshOf({ frame: "natural" } as never, 0, 1, true).w as Partial<Record<string, number>>;
    const bare = shaped(d["skin"]!, plain);
    const head = new Skull({ ...bare, pos: bare.pos.map((v, i) => (i % 3 === 1 ? v - UP : v)) }, true);
    const [, arms, legs] = fleshOf({ frame: "natural" } as never, 0, 1, true).k;
    const stands = shaper({ shoulders: 1, waist: 1, neck: 1, reach: 1, chest: 1, arms: 1 + (arms - 1) * 0.6, legs: 1 + (legs - 1) * 0.6 });
    ordinary = through({ v: bare.v, pos: wornBy(bare, stands), nor: bare.nor }, over.cloth({ fit: (p) => shaped(p, plain), skull: head, level, put: stands }));
    plainThrough.set(id, ordinary);
  }
  return under(skin, over.cloth({ fit: (p) => shaped(p, w), skull, level, put }), ordinary, wornBy(skin, put), drawn);
}
export function makeArcade(
  ath: Athlete,
  l: HeroSpec,
): { meshes: THREE.SkinnedMesh[]; dispose(): void } {
  const steps = arcadeSteps(ath, l);
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}
/** `makeArcade` in portions, for a menu that lets a picture be drawn between them: the same man either way. */
export function* arcadeSteps(
  ath: Athlete,
  l: HeroSpec,
): Generator<undefined, { meshes: THREE.SkinnedMesh[]; dispose(): void }> {
  const level = (men[l.level] ? l.level : men[1] ? 1 : men[0] ? 0 : 2) as Level;
  const d = men[level]!;
  const own = l.bust ? null : street.wear?.(l.gear, level);
  // (In street clothes a football player has no pads and no helmet on; he keeps his own size and his gloves.)
  const ball = l.football && !l.bust && pads[level] ? l.football : undefined;
  const fb = own ? undefined : ball;
  const pd = pads[level];
  const size = ball ? ((l.build.chest - 0.97) / 0.27) * 1.5 - 0.3 : (l.build.chest - 1) / 0.27;
  const { w: body, k: thick } = fleshOf(l.ap.hero ?? {}, size, l.seed, !!l.ap.hero);
  // (Past this the belly and the fat round him are no longer a shape: they stood out from him like a saucer, front, sides and back, in every shirt.)
  for (const [k, most] of [["belly", 0.75], ["fat", 0.6]] as const) if ((body[k] ?? 0) > most) body[k] = most;
  // His joints stay where his build puts them; thickness comes from his body type.
  const ease = (v: number, k: number) => 1 + (v - 1) * k;
  const put: Put = shaper({
    ...l.build,
    neck: 1,
    chest: ease(l.build.chest, 0.4) * ease(thick[0], 0.6),
    arms: ease(l.build.arms, 0.4) * ease(thick[1], 0.6),
    legs: ease(l.build.legs, 0.4) * ease(thick[2], 0.6),
  });
  const look = heroOf(l.ap, l.seed);
  const heavy =
    l.ap.hero || size < 0.5
      ? look.face
      : { ...look.face, heft: (look.face["heft"] ?? 0) + Math.min(0.9, (size - 0.5) * 0.9) };
  const w: Partial<Record<string, number>> = { ...body };
  for (const [k, v] of Object.entries(weightsOf(look.head, undefined)))
    w[k] = Math.min(2, v! * PUSH) * (HELD[k] ?? 1);
  for (const [k, v] of Object.entries(weightsOf(undefined, heavy)))
    w[k] = Math.min(2.3, (w[k] ?? 0) + v! * 1.15);
  // A big jaw, heavy cheeks and a square head together stop at a big jaw.
  const WIDE = { "heft+": 1, "jaw+": 0.8, "cheeks+": 0.7, square: 0.7, tri: 0.7, "headw+": 0.4 };
  const wide = Object.entries(WIDE).reduce((t, [k, v]) => t + (w[k] ?? 0) * v, 0);
  if (wide > 1.25) for (const k of Object.keys(WIDE)) if (w[k]) w[k] = w[k]! * (1.25 / wide);
  const map0 = hairMap(look.hair.style, look.hair.line, look.hair.fade, look.beard.style);
  const map: HairMap = { ...map0, h: bold(map0.h) };
  // Round the ear, not over it.
  map.lines.forEach((v, i) => {
    const az = i * 5;
    // His brows sit higher than the old man's, so the front of his hair starts higher too.
    if (v.x < 1.5) v.x += 0.0215 * (1 - smooth((az - 44) / 26));
    // (A sideburn ends square where a beard starts: run lower it was a torn point beside the eye.)
    if (v.x < 1.5 && az >= 55 && az <= 132) v.x = Math.max(v.x, 0.937);
    // (An arch: one flat height between two corners was a square notch over each ear, seen close.)
    if (v.x < 1.5) v.x += Math.max(0, 0.9545 - v.x) * smooth((az - 64) / 20) * smooth((132 - az) / 30);
    // His hair ends where his neck starts.
    if (v.x < 1.5 && az >= 120) v.x = Math.max(v.x, 0.9);
  });
  const skin = shaped(d["skin"]!, w);
  const low: Part = { ...skin, pos: skin.pos.map((v, i) => (i % 3 === 1 ? v - UP : v)) };
  const skull = new Skull(low, true);
  // Where a place was before his own face: the paint's hairline is drawn there.
  const plain =
    skin === d["skin"]
      ? skull
      : new Skull({ ...low, pos: skin.rest.map((v, i) => (i % 3 === 1 ? v - UP : v)) }, true);
  yield;
  const g = new Pile(put);
  const part = (
    p: Part,
    kind: number,
    o: {
      at?: (x: number, y: number, z: number, out: number[]) => void;
      keep?: (i: number) => boolean;
      k1?: number;
    } = {},
  ) => {
    const base = g.size;
    const v = [0, 0, 0];
    for (let i = 0; i < p.v; i++) {
      [v[0], v[1], v[2]] = [p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!];
      o.at?.(v[0], v[1], v[2], v);
      g.add(
        v[0],
        v[1],
        v[2],
        p.nor[i * 3]!,
        p.nor[i * 3 + 1]!,
        p.nor[i * 3 + 2]!,
        p.uv[i * 2]!,
        p.uv[i * 2 + 1]!,
        p.bi,
        p.bw,
        i * 4,
        p.ao[i]!,
        o.k1 ?? p.a[i]!,
        p.b[i]!,
        kind,
        p.rest[i * 3]!,
        p.rest[i * 3 + 1]!,
        p.rest[i * 3 + 2]!,
        0,
      );
    }
    for (let t = 0; t < p.ix.length; t += 3) {
      const [a, b, c] = [p.ix[t]!, p.ix[t + 1]!, p.ix[t + 2]!];
      if (!o.keep || o.keep(a) || o.keep(b) || o.keep(c)) g.ix.push(a + base, b + base, c + base);
    }
  };
  const top = Math.max(
    l.gear["cut"] === "high" ? 0.158 : 0.135,
    sockTop(l.gear["sock"]) + (l.gear["sock"] === "high" ? 0.012 : 0.022),
  );
  // How high the shoe comes.
  const collar = { low: 0.5, high: 1.42 }[l.gear["cut"] ?? ""] ?? 1;
  const boot = (_x: number, y: number, _z: number, out: number[]) =>
    void (out[1] = y > 0.07 ? 0.07 + (y - 0.07) * collar : y);
  // (A skeleton without finger joints keeps the whole hand.)
  const fing = (p: Part): Part => (ath.hasFingers ? p : { ...p, bi: p.bi.map((b) => hostOf(b)) });
  const lid = !!fb?.helmet;
  // (`into` a low shoe: further down, and slim enough there for the shoe whatever leg is in it.)
  const socks = (into?: { low?: number; top?: number; kind?: number }) => {
    const [low, high] = [into?.low ?? 0.095, into?.top ?? top];
    // The cuff comes down to where he wears it.
    part(shaped(d["sock"]!, w), into?.kind ?? K.sock, {
      k1: Math.round((high / 0.3) * 255),
      at: (x, y, z, out) => {
        out[1] = low + ((y - 0.095) / 0.167) * (high - low);
        const t = clamp((out[1]! - 0.042) / 0.26);
        const [cx, cz, c0] = [
          Math.sign(x) * lerp(0.1105, 0.0799, t),
          lerp(0.0054, 0.0168, t),
          clamp((y - 0.042) / 0.26),
        ];
        const k = lerp(0.8, 1, smooth((high - 0.12) / 0.14)) * (into?.low ? lerp(0.74, 1, smooth((out[1]! - into.low - 0.026) / 0.05)) : 1);
        out[0] = cx + (x - Math.sign(x) * lerp(0.1105, 0.0799, c0)) * k;
        out[2] = cz + (z - lerp(0.0054, 0.0168, c0)) * k;
      },
    });
  };
  // Under pads and a helmet only his arms, neck and face are ever seen.
  part(fing(own?.over && !(globalThis as { __nofit?: boolean }).__nofit ? mended(skin, d, w, own.over, skull, level, put, (i) => own.keep(skin.rest[i * 3]!, skin.rest[i * 3 + 1]!, skin.rest[i * 3 + 2]!, top)) : skin), K.skin, {
    ...(own?.slim ? { at: (x: number, y: number, z: number, out: number[]) => own.slim!(x, y, z, out, top) } : {}),
    keep: (i) => {
      const [y, z] = [skin.rest[i * 3 + 1]!, skin.rest[i * 3 + 2]!];
      if (own) return own.keep(skin.rest[i * 3]!, y, z, top);
      // His waist is always under cloth; a deep crouch must not push it out.
      if (!l.bust && y > 0.45 && y < 0.7 && Math.abs(skin.rest[i * 3]!) < 0.16) return false;
      return fb
        ? (y > 0.62 || Math.abs(skin.rest[i * 3]!) > 0.17) &&
            !(lid && y > 0.89 && (z < 0.012 ? y > 0.93 : y > 1.012))
        : y > top - 0.012;
    },
  });
  if (fb && pd) {
    part(shaped(pd["fjersey"]!, w), K.fshirt);
    part(shaped(pd["fpants"]!, w), K.fpants);
    part(shaped(d["sock"]!, w), K.sock, { k1: 0 });
    part(d["shoes"]!, K.cleat);
    if (fb.helmet) {
      // (The helmet is the biggest thing on him: in play it is the next size up, round, its edges far less ragged. Loaded with the rest.)
      part(((l.near ? pads[0] : undefined) ?? pd)["helmet"]!, K.helmet);
      part(pd["cage"]!, K.cage);
      const flat = (p: Part, kind: number, hex: string) => {
        const c = tint(hex);
        const base = g.size;
        for (let i = 0; i < p.v; i++)
          g.add(
            p.pos[i * 3]!,
            p.pos[i * 3 + 1]!,
            p.pos[i * 3 + 2]!,
            p.nor[i * 3]!,
            p.nor[i * 3 + 1]!,
            p.nor[i * 3 + 2]!,
            0,
            0,
            p.bi,
            p.bw,
            i * 4,
            p.ao[i]!,
            255,
            255,
            kind,
            c.r,
            c.g,
            c.b,
            0,
          );
        for (const i of p.ix) g.ix.push(i + base);
      };
      flat(pd["strap"]!, K.gear, "#ececea");
      if (fb.visor) flat(pd["visor"]!, K.rubber, fb.visor);
    }
  } else if (own) {
    if (!own.shod) part(d["shoes"]!, K.shoe, { at: boot });
    own.dress({ g, part, fit: (p) => shaped(p, w), socks, skull, level });
    // Only what goes on his face and head.
    g.mode = "head";
    const { goggles = "none", gogglesC = "", guard = "none", guardC = "", band = "none", bandC = "" } = l.gear;
    const face = { goggles, gogglesC, guard, guardC, band: own.hat ? "none" : band, bandC, sock: "no", ...own.also };
    wearGear(g, fing(skin), d["shorts"]!, skull, face, { righty: true, level, hair: map.h.len, jersey: (s, t) => [s, t], arcade: true });
    g.tuck = own.tuck?.(skull);
  } else if (!l.bust) {
    const cut = tailor(l.gear);
    const shorts = shaped(d["shorts"]!, w);
    part(shaped(d["jersey"]!, w), K.kit);
    part(shorts, K.shorts, {
      at: (x, y, z, out) => (cut(x, y, z, out), (out[1] = Math.max(out[1]!, 0.33))),
    });
    part(shaped(d["band"]!, w), K.band);
    part(d["shoes"]!, K.shoe, { at: boot });
    socks();
    g.mode = "head";
    const { sock: _s, ...gear } = l.gear;
    wearGear(
      g,
      fing(skin),
      shorts,
      skull,
      { ...gear, sock: "no", jersey: "tuck" },
      {
        righty: l.ap.hand !== "left",
        level,
        hair: map.h.len,
        jersey: (s, t) => [s, t],
        arcade: true,
      },
    );
  }
  yield;
  // (The shortest cuts are paint.)
  /** Where his curls lie in the triangle list, and what lays the small ones at the end of it. */
  let far: [number, number] | undefined;
  let again: (() => void) | undefined;
  if (map.h.len > 0.0026 && !lid) {
    g.mode = "hair";
    const band = l.bust || own?.hat ? null : bandOf(l.gear, 0.0245, 1.25);
    const h = map.h;
    const curly = isCurly(h);
    const combed =
      !curly &&
      !h.flat &&
      !h.pat &&
      h.len > 0.0068 &&
      !(h.locks && h.locks.go !== "bun" && h.locks.go !== "pony");
    // What shows between curls is lower and darker.
    const under = curly ? curlSize(h, level) * 0.75 : 0;
    const ends = mop(g, skull, plain, map, h, level, l.seed % 97, band, under);
    if (curly) {
      const from = g.ix.length;
      curls(g, skull, map, h, level, l.seed % 97, band, false, ends);
      // (The games' levels only: up close he has the finest already.)
      if (level > 0 && !l.bust) {
        far = [from, g.ix.length];
        again = () => curls(g, skull, map, h, level, l.seed % 97, band, true);
      }
    }
    if (level < 2 && combed) sweep(g, skull, map, h, level, l.seed % 97, band);
    if (h.locks && /hang|ribbon|tails/.test(h.locks.go)) falls(g, skull, map, h, level, l.seed % 97, band);
    else if (h.locks) locks(g, skull, { map, level, seed: l.seed, band, under: !!own?.hat }, h.locks.twist ? h : { ...h, pat: "rows" });
  } else if (lid && /hang|ribbon|tails/.test(map.h.locks?.go ?? "")) {
    // Long locks come out from under the helmet.
    g.mode = "hair";
    falls(g, skull, map, { ...map.h, locks: { ...map.h.locks!, n: Math.round(map.h.locks!.n * (map.h.locks!.go === "tails" ? 1 : 0.32)) } }, level, l.seed % 97, null, true);
  }
  g.mode = "raw";
  if (map.b.len > 0.0016 && (level < 2 || map.b.len > 0.003)) whiskers(g, skin, map, level);
  yield;
  // (Up close too: 1024 wide is more than a phone shows of a chest, and twice that was 19 MB a man, ten times over on a floor.)
  const lettering = own?.print
    ? letters({ ...l.kit, body: own.print.body, ink: own.print.ink, edge: own.print.body, word: "", name: "" }, [512, 512, 256][level]!)
    : letters(l.kit, l.bust || own ? 32 : [512, 512, 256][level]!, fb);
  const pic = lettering.pic;
  const shell = fb?.helmet ? shellPic(fb.helmet) : null;
  const lids = clamp(
    1 +
      (w["open+"] ?? 0) * 0.3 -
      (w["open-"] ?? 0) * 0.32 -
      (w["epi"] ?? 0) * 0.16 -
      (w["asia"] ?? 0) * 0.08,
    0.5,
    1.5,
  );
  const heavy2 = (w["lids+"] ?? 0) * 0.0034 - (w["lids-"] ?? 0) * 0.002;
  const gaze = new THREE.Vector4(0, 0, 0, 0);
  const mat = bodyMat(
    {
      lid: [0.0118 * lids, 0.0088 * (0.6 + 0.4 * lids), 0.0104 * lids - heavy2],
      look: gaze,
      football: fb ?? (own && ball ? { ...ball, sleeves: {} } : undefined),
      skin: l.ap.skin,
      map,
      hair: look.hair.color,
      tips: look.hair.tips,
      beard: look.beard.color,
      brow: look.brow,
      eye: look.eye,
      marks: look.marks,
      ink: inkOfLook(l.ap, l.seed),
      kit: l.kit,
      street: own?.paint,
    },
    pic,
    shell,
  );
  // His triangles laid out as: the curls he has always had, all the rest of him, the small ones. Either set is then one stretch of the list.
  let curled: [Stretch, Stretch] | undefined;
  if (far && again) {
    const [from, to] = far;
    const end = g.ix.length;
    g.mode = "hair";
    again();
    g.mode = "raw";
    g.ix = [...g.ix.slice(from, to), ...g.ix.slice(0, from), ...g.ix.slice(to, end), ...g.ix.slice(end)];
    curled = [{ start: 0, count: end }, { start: to - from, count: g.ix.length - (to - from) }];
  }
  const geo = g.build();
  if (curled) geo.setDrawRange(curled[0].start, curled[0].count);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.layers.enable(1);
  ath.bindHeights(mesh);
  // He blinks, and glances about a little: only a number the paint reads.
  if (level < 2 && !(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL) {
    const off = (l.seed % 997) / 97;
    mesh.onBeforeRender = (r) => {
      lettering.again(r);
      const t = performance.now() / 1000 + off;
      const n = Math.floor(t / 3.4);
      const at = (Math.imul(n + l.seed, 2654435761) >>> 20) / 4096;
      const b = t - n * 3.4 - 0.4 - at * 2.4;
      gaze.z = b > 0 && b < 0.17 ? Math.sin((b / 0.17) * Math.PI) ** 0.6 : 0;
      const look = Math.floor(t / 1.9);
      const h = (k: number) => (Math.imul(look * 7 + k + l.seed, 2246822519) >>> 21) / 2048 - 0.5;
      const e = 1 - Math.exp(-0.3);
      gaze.x += (h(1) * 0.0058 - gaze.x) * e;
      gaze.y += (h(2) * 0.0024 - gaze.y) * e;
    };
  }
  else mesh.onBeforeRender = (r) => lettering.again(r);
  if (curled) nearCurls(mesh, ...curled);
  return {
    meshes: [mesh],
    dispose() {
      mesh.removeFromParent();
      mesh.skeleton.dispose();
      for (const o of [geo, mat, pic]) o.dispose();
    },
  };
}
