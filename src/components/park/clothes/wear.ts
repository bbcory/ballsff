/**
 * Everyday clothes on the arcade player (docs/arcade-style.md). They are clay like he is (scripts/athlete/arcade/street.py), on his
 * joints, with his build's sliders, joined into his one mesh and painted by his one shader: no extra draw. What they cover is left out
 * of him, so nothing comes through and he weighs no more than in a uniform. Hats are shaped round his own head here.
 *
 * What he wears is part of his gear (`GearPick`), under the names in `OUTFIT_KEYS`. Without `clTop` he is in uniform.
 */
import * as THREE from "three";
import type { GearPick } from "@/lib/career/contract";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { BI } from "@/components/rebuild/athlete/athlete";
import { decode, type Pile, type Shaped, type Street, street } from "@/components/rebuild/athlete/arcade";
import { clamp, downArm, HC, KIND, lerp, type Part, type Skull, smooth, tube, type V3 } from "@/components/rebuild/athlete/hero-mesh";
import { LOW_GLSL, LOW_PATTERNS, type LowPattern, PATTERNS, type Pattern, TOP_GLSL } from "./patterns";
import { STREET_FILES, STREET_LEVELS } from "./street-data";

type Level = 0 | 1 | 2;
export { PATTERNS, type Pattern } from "./patterns";
/** The shapes there are. A name is in people's saved outfits: it stays. (Each is a piece of its own file, `plain` shoes are the uniform's.) */
export const TOPS = ["hoodie", "tee", "tank", "jacket", "vest", "ltee", "polo", "zipped", "puffer"] as const;
export const LOWS = ["joggers", "shorts", "jeans", "longs", "track", "cargo"] as const;
export const SHOES = ["plain", "runner", "hightop", "boots", "slides", "court"] as const;
/** Closed up to his chin: no chain and no bag strap over it. */
export const closed = (top: string | undefined): boolean => top === "vest" || top === "puffer";
/** Thick enough that a chain or a strap lies farther out. */
const thick = (top: string | undefined): boolean => top === "hoodie" || top === "jacket" || top === "zipped";
/** One set of clothes, as the closet and saves know it. Colors are hex. */
export interface Outfit {
  top: (typeof TOPS)[number];
  topA: string;
  topB: string;
  topP: Pattern;
  low: (typeof LOWS)[number];
  /** A pattern or a wash on his pants. */
  lowP?: LowPattern;
  lowA: string;
  lowB: string;
  hat: "none" | "cap" | "capback" | "beanie" | "bucket" | "wrap" | "phones";
  hatA: string;
  hatB: string;
  shoe: string;
  shoeB: string;
  sole: string;
  /** His number: on a T-shirt or tank top front and back, big on the back of a jacket or vest and small on its chest. */
  number?: boolean;
  chain?: "none" | "gold" | "silver";
  shoes?: (typeof SHOES)[number];
  /** Without a hat. */
  band?: "none" | "thin" | "wide" | "low" | "tie";
  bandC?: string;
  glasses?: "none" | "round" | "square" | "shades" | "visor";
  glassC?: string;
  /** Wristbands, with bare arms. */
  wrist?: "none" | "left" | "right" | "both";
  wristC?: string;
  /** With shorts. */
  socks?: "low" | "high";
  sockC?: string;
  /** A sleeve on a bare arm. */
  sleeve?: "none" | "left" | "right" | "both";
  sleeveC?: string;
  /** On his back, the strap across his chest. Not over a vest. */
  bag?: "none" | "yes";
  bagC?: string;
}
const ONE_OF = {
  top: TOPS,
  low: LOWS,
  hat: ["none", "cap", "capback", "beanie", "bucket", "wrap", "phones"],
  topP: PATTERNS,
  lowP: LOW_PATTERNS,
  chain: ["none", "gold", "silver"],
  wrist: ["none", "left", "right", "both"],
  shoes: SHOES,
  band: ["none", "thin", "wide", "low", "tie"],
  glasses: ["none", "round", "square", "shades", "visor"],
  socks: ["low", "high"],
  sleeve: ["none", "left", "right", "both"],
  bag: ["none", "yes"],
} as const;
const COLORS = ["topA", "topB", "lowA", "lowB", "hatA", "hatB", "shoe", "shoeB", "sole"] as const;
/** An outfit as text, to save it or send it to the other phones of a game. */
export const outfitText = (o: Outfit): string => JSON.stringify(o);
/** Text from somewhere else (another phone, a save): an outfit we know, or nothing. Whatever we don't know in it is left out. */
export function readOutfit(text: string | undefined): Outfit | undefined {
  if (!text || text.length > 600) return undefined;
  let o: Record<string, unknown>;
  try {
    const v: unknown = JSON.parse(text);
    if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
    o = v as Record<string, unknown>;
  } catch {
    return undefined;
  }
  const hex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  const known = (k: keyof typeof ONE_OF) => (ONE_OF[k] as readonly unknown[]).includes(o[k]);
  if (!COLORS.every((k) => hex(o[k])) || !(["top", "low", "hat", "topP"] as const).every(known)) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of [...COLORS, "top", "low", "hat", "topP"]) out[k] = o[k];
  for (const k of ["chain", "wrist", "shoes", "band", "glasses", "socks", "sleeve", "bag", "lowP"] as const) if (known(k)) out[k] = o[k];
  for (const k of ["wristC", "bandC", "glassC", "sockC", "sleeveC", "bagC"]) if (hex(o[k])) out[k] = o[k];
  if (typeof o["number"] === "boolean") out["number"] = o["number"];
  return out as unknown as Outfit;
}
/** The outfit as his gear, which every scene already hands to him. */
export const gearOfOutfit = (o: Outfit): GearPick => ({ clTop: o.top, clTopA: o.topA, clTopB: o.topB, clTopP: o.topP, clLow: o.low, clLowA: o.lowA, clLowB: o.lowB, clLowP: o.lowP ?? "plain", clHat: o.hat, clHatA: o.hatA, clHatB: o.hatB, shoeC: o.shoe, trimC: o.shoeB, soleC: o.sole, clNum: o.number ? "yes" : "no", clChain: o.chain ?? "none", clWrist: o.wrist ?? "none", clWristC: o.wristC ?? o.topB, clShoes: o.shoes ?? "plain", band: o.band ?? "none", bandC: o.bandC ?? o.topB, clGlass: o.glasses ?? "none", clGlassC: o.glassC ?? "#15171c", clSleeve: o.sleeve ?? "none", clSleeveC: o.sleeveC ?? o.topB, clBag: o.bag === "yes" && !closed(o.top) ? "yes" : "none", clBagC: o.bagC ?? "#1b1e26", clSockC: o.sockC ?? "#f4f4f2", ...(o.socks === "high" && o.low === "shorts" ? { sock: "high" } : {}) });

/** The pieces that are here, by size of player. Each is a small file of its own. */
const packs: Record<string, Shaped>[] = [{}, {}, {}];
const waits: Record<string, Promise<void> | undefined> = {};
/** Every piece of clothing there is. */
export const PIECES: readonly string[] = Object.keys(STREET_FILES[1]!);
/** The pieces an outfit is made of. */
export const piecesOf = (o: Pick<Outfit, "top" | "low" | "chain" | "shoes" | "bag">): string[] => [...(o.bag === "yes" && !closed(o.top) ? [thick(o.top) ? "bagh" : "bag"] : []), o.top, o.low, ...((o.shoes ?? "plain") === "plain" ? [] : [o.shoes!]), ...((o.chain ?? "none") === "none" || closed(o.top) ? [] : [thick(o.top) ? "chainh" : "chain"])];
function piece(level: Level, k: string): Promise<void> {
  const id = `${level}${k}`;
  return (waits[id] ??= fetch(`/rebuild-data/arcade/${STREET_FILES[level]![k]}`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`street ${r.status}`))))
    .then((b) => void (packs[level]![k] = decode(b, level, { [k]: STREET_LEVELS[level]![k]! })[k]!))
    .catch((e) => {
      waits[id] = undefined;
      throw e;
    }));
}
/** Brings clothes down for one size of player: these pieces, or all of them. Until his are here a man stays in uniform. */
export function loadStreet(level: Level = 1, pieces: readonly string[] = PIECES): Promise<void> {
  if (!arcadeOn()) return Promise.resolve();
  street.wear = wear;
  // (Everybody made from now on has the clothes in his paint, dressed or not: one version for a phone to build, not two.)
  Object.assign(street, { paint: { ...PAINT, uniforms: () => paintOf({}) } });
  return Promise.all([...new Set(pieces)].filter((k) => STREET_FILES[level]![k]).map((k) => piece(level, k))).then(() => undefined);
}
export const streetReady = (level: Level = 1, pieces: readonly string[] = PIECES): boolean => pieces.every((k) => !!packs[level]![k]);
/**
 * What a game hands to a player, asked once, before the first whistle: his clothes if they are here for every size he may be drawn at,
 * and otherwise a plain uniform for the whole game. A file that comes late never changes him in the middle of one.
 */
export const gearForGame = (o: Outfit | undefined, levels: Level[] = [1, 2]): GearPick => (o && levels.every((l) => streetReady(l, piecesOf(o))) ? gearOfOutfit(o) : {});

/** Decides, once, who wears what in the game about to start. `on` puts it in force, `off` takes it back when the game is over. */
export function dressGame(who: Record<string, Outfit | undefined>): { on(): void; off(): void } {
  const has = new Map(Object.entries(who).map(([id, o]) => [id, gearForGame(o)]));
  const of = (id: string) => has.get(id);
  return {
    on: () => void (street.of = of),
    off: () => void (street.of === of && (street.of = undefined)),
  };
}

// ── hats: rings round his own head ──────────────────────────────────────────

const HEAD = new Uint8Array([BI.head, 0, 0, 0]);
const ONE = new Uint8Array([255, 0, 0, 0]);
/** How low a hat comes, going round from his nose: brow, over the ear, back of the head. */
const rim = (kind: string, az: number): number => {
  const c = Math.cos(kind === "capback" ? az + Math.PI : az);
  if (kind === "bucket") return 0.977 + (c > 0 ? 0.017 * smooth(c) : 0.014 * c);
  if (kind === "beanie" || kind === "wrap") return 0.958 + (c > 0 ? 0.032 * smooth(c) : (kind === "wrap" ? 0.014 : 0.02) * c);
  return kind === "capback" ? 0.968 - 0.006 * c + (Math.cos(az) > 0 ? 0.018 * smooth(Math.cos(az)) : 0) : 0.968 + (c > 0 ? 0.027 * smooth(c) : 0.02 * c);
};
function hat(g: Pile, sk: Skull, kind: string, level: Level, hex: string) {
  const [A, E] = ([[56, 12], [36, 8], [20, 5]] as const)[level];
  const mean = Array.from({ length: 12 }, (_, i) => sk.at((i / 12) * Math.PI * 2, 0.9)).reduce((a, b) => a + b, 0) / 12;
  const turn = kind === "capback" ? Math.PI : 0;
  /** How far the cloth is from the middle of his head: his own shape, evened out, never inside it. */
  const out = (az: number, el: number, off: number) => {
    const s = sk.at(az, el);
    const near = (sk.at(az + 0.25, el) + sk.at(az - 0.25, el)) / 2;
    return Math.max(s + 0.004, lerp((s + near) / 2, mean * (el < 0.7 ? 1.01 : 1), 0.22 * (1 - smooth((el - 0.7) / 0.7)))) + off;
  };
  const place = (az: number, el: number, r: number): V3 => [HC[0] + Math.sin(az) * Math.sin(el) * r, HC[1] + Math.cos(el) * r, HC[2] + Math.cos(az) * Math.sin(el) * r];
  // [share of the way up from the rim, off his head, which part]
  const prof: [number, number, number][] = kind === "beanie" ? [[0, -0.0042, 0], [0, 0.0083, 0], [0.0012, 0.0085, 2], [0.03, 0.0125, 2], [0.2, 0.0135, 2], [0.255, 0.0115, 2], [0.262, 0.0065, 1]] : [[0, -0.0042, 0], [0, 0.006, 0], [0.0012, 0.0062, 1], [0.03, 0.0082, 1]];
  const from = prof.at(-1)![0];
  for (let e = 1; e <= E; e++) prof.push([lerp(from, 1, e / E), kind === "beanie" ? 0.0075 + 0.013 * smooth((e / E - 0.25) / 0.75) : 0.009, 1]);
  // (Every corner says where on him it is, as his other parts do: the paint works out from that how big a pixel is.)
  const rows: V3[][] = prof.map(([t, off]) =>
    Array.from({ length: A + 1 }, (_, j) => {
      const az = (j / A) * Math.PI * 2;
      const e0 = sk.down(az, rim(kind, az));
      const el = e0 * (1 - t);
      // The front of a cap stands up.
      const up = kind === "beanie" || kind === "wrap" ? 0 : 0.0085 * smooth((Math.cos(az - turn) - 0.25) / 0.6) * Math.sin(clamp(t * 1.25) * Math.PI) ** 0.8;
      if (kind === "bucket" && t > 0.01) {
        // Straight up all round from where it sits on him, a little narrower above, to a flat top with a round edge.
        const wide = out(az, e0, off) * Math.sin(e0) * (1 - 0.07 * t);
        const box = ((Math.sin(el) / wide) ** 6 + (Math.max(0, Math.cos(el)) / (sk.at(0, 0) + 0.02)) ** 6) ** (-1 / 6);
        return place(az, el, Math.max(box, out(az, el, off + 0.002)));
      }
      return place(az, el, out(az, el, off + up));
    }),
  );
  const base = g.size;
  const W = A + 1;
  rows.forEach((row, i) =>
    row.forEach((p, j) => {
      const [l, r] = [row[(j + A - 1) % A]!, row[(j + 1) % A]!];
      const [d, u] = [rows[Math.max(0, i - 1)]![j]!, rows[Math.min(rows.length - 1, i + 1)]![j]!];
      const a = [r[0] - l[0], r[1] - l[1], r[2] - l[2]];
      const b = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
      let n: V3 = [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
      const q = Math.hypot(...n);
      n = i === rows.length - 1 || q < 1e-9 ? [0, 1, 0] : [n[0] / q, n[1] / q, n[2] / q];
      if (n[0] * (p[0] - HC[0]) + n[1] * (p[1] - HC[1]) + n[2] * (p[2] - HC[2]) < 0) n = [-n[0], -n[1], -n[2]];
      // (The lip underneath looks down. Left to the sum above, some of it looked up and caught the light.)
      if (i < 2) n = [Math.sin((j / A) * Math.PI * 2) * 0.5 * i, i ? -0.866 : -1, Math.cos((j / A) * Math.PI * 2) * 0.5 * i];
      g.add(...p, ...n, j / A - turn / (Math.PI * 2), prof[i]![0], HEAD, ONE, 0, i < 1 ? 110 : 245, 0, 0, KINDS.hat, ...p, prof[i]![2]);
    }),
  );
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j < A; j++) {
      const [a, b] = [base + i * W + j, base + (i + 1) * W + j];
      g.ix.push(a, a + 1, b + 1, a, b + 1, b);
    }
  if (kind === "beanie") return;
  if (kind === "wrap") {
    // Tied at the back: a knot, and two flat ends that hang down his neck.
    const c = new THREE.Color(hex);
    const own = [c.r, c.g, c.b, 0] as [number, number, number, number];
    const b = sk.spot(Math.PI, sk.down(Math.PI, 0.949), 0.019);
    const sides = level === 2 ? 4 : 6;
    tube(g, [[b[0] - 0.011, b[1], b[2]], [b[0], b[1] - 0.001, b[2] - 0.004], [b[0] + 0.011, b[1], b[2]]], () => 0.0095, sides, [0, 235, 128, KIND.gear], own);
    for (const sd of [-1, 1]) tube(g, [[sd * 0.006, b[1] - 0.004, b[2] - 0.004], [sd * 0.021, b[1] - 0.018, b[2] - 0.018], [sd * 0.031, b[1] - 0.04, b[2] - 0.027], [sd * 0.037, b[1] - 0.063, b[2] - 0.03]], (u) => 0.009 + 0.006 * u, sides, [0, 235, 128, KIND.gear], own, { flat: 0.3 });
    return;
  }
  if (kind === "bucket") {
    // The brim goes all the way round and slopes down: out on top, back underneath.
    const M = ([4, 3, 2] as const)[level];
    const at = g.size;
    const rows2 = 2 * M + 1;
    for (let m = 0; m < rows2; m++) {
      const under = m > M;
      const t = (under ? 2 * M - m : m) / M;
      for (let j = 0; j <= A; j++) {
        const az = (j / A) * Math.PI * 2;
        const el = sk.down(az, rim(kind, az) + 0.005);
        const p = place(az, el, out(az, el, 0.008));
        const far = 0.047 * t;
        const [s, c] = [Math.sin(az), Math.cos(az)];
        const spot: V3 = [p[0] + s * far, p[1] - 0.03 * t - 0.006 * t * t + (under ? -0.0034 : m === M ? -0.0017 : 0), p[2] + c * far];
        g.add(...spot, s * 0.52, under ? -0.85 : 0.85, c * 0.52, j / A, t, HEAD, ONE, 0, under ? 130 : 250, 0, 0, KINDS.hat, ...spot, 3);
      }
    }
    for (let m = 0; m + 1 < rows2; m++)
      for (let j = 0; j < A; j++) {
        const [a, b] = [at + m * (A + 1) + j, at + (m + 1) * (A + 1) + j];
        g.ix.push(a, b, b + 1, a, b + 1, a + 1);
      }
    return;
  }
  // The brim: a bent tongue, thick enough to catch the light.
  const [N, M] = ([[22, 5], [14, 4], [8, 2]] as const)[level];
  const wide = 1.02;
  for (const top of [1, 0]) {
    const at = g.size;
    for (let m = 0; m <= M; m++)
      for (let j = 0; j <= N; j++) {
        const s = (j / N) * 2 - 1;
        const az = turn + s * wide;
        const y0 = rim(kind, az) + 0.004;
        const root = place(az, sk.down(az, y0), out(az, sk.down(az, y0), 0.003));
        const reach = 0.066 * Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.6));
        const t = m / M;
        const f = Math.cos(turn);
        const droop = 0.013 * s * s + 0.012 * t * t;
        const p: V3 = [root[0] * (1 + 0.1 * t * (1 - s * s)), root[1] - droop * (0.35 + 0.65 * t) + (top ? 0.0026 : -0.0026) * (m === M ? 0.35 : 1), root[2] + f * reach * t];
        g.add(...p, s * 0.45 * (top ? 1 : -1), top ? 0.88 : -0.88, f * 0.2, s, t, HEAD, ONE, 0, top ? 250 : 120, 0, 0, KINDS.hat, ...p, 3);
      }
    for (let m = 0; m < M; m++)
      for (let j = 0; j < N; j++) {
        const [a, b] = [at + m * (N + 1) + j, at + (m + 1) * (N + 1) + j];
        if (!!top) g.ix.push(a, b, b + 1, a, b + 1, a + 1);
        else g.ix.push(a, b + 1, b, a, a + 1, b + 1);
      }
  }
  // (Its front edge.)
  const L = g.size;
  const under = L - (N + 1);
  const over = L - (M + 1) * (N + 1) - (N + 1);
  for (let j = 0; j < N; j++) g.ix.push(over + j, under + j, under + j + 1, over + j, under + j + 1, over + j + 1);
}
/** Headphones: a band over his head and a big round on each ear. */
function phones(g: Pile, sk: Skull, hex: string, hexB: string, level: Level) {
  const paint = (h: string, k = 1) => {
    const c = new THREE.Color(h).multiplyScalar(k);
    return [c.r, c.g, c.b, 0] as [number, number, number, number];
  };
  const [n, round] = ([[20, 20], [14, 12], [8, 8]] as const)[level];
  const low = sk.down(Math.PI / 2, 0.94);
  const over: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = lerp(-low, low, i / n);
    const r = sk.at(th < 0 ? -Math.PI / 2 : Math.PI / 2, Math.abs(th)) + lerp(0.0135, 0.024, smooth((Math.abs(th) / low - 0.6) / 0.4));
    over.push([HC[0] + Math.sin(th) * r, HC[1] + Math.cos(th) * r, HC[2] - 0.002]);
  }
  tube(g, over, () => 0.0078, level === 2 ? 4 : 6, [0, 255, 128, KIND.rubber], paint(hex), { flat: 0.6, side: [0, 0, 1] });
  for (const sd of [-1, 1]) {
    const x = sk.at((sd * Math.PI) / 2, low) * Math.sin(low);
    const at = (d: number): V3 => [HC[0] + sd * (x + d), 0.936, HC[2] - 0.004];
    tube(g, [at(0), at(0.008), at(0.016)], () => 0.0285, round, [0, 200, 128, KIND.gear], paint("#17191f"));
    tube(g, [at(0.015), at(0.022), at(0.027)], (u) => 0.0275 - 0.006 * u * u, round, [0, 255, 128, KIND.rubber], paint(hex), { cap: false });
    for (const [d, r, h] of [[0.027, 0.0215, hex], [0.0276, 0.0125, hexB]] as const) {
      // (A flat round, facing out.)
      const c = at(d);
      const m = g.add(...c, sd, 0, 0, 0, 0, HEAD, ONE, 0, 255, 255, 128, KIND.rubber, ...paint(h));
      for (let j = 0; j <= round; j++) {
        const f = (j / round) * Math.PI * 2;
        g.add(c[0], c[1] + Math.cos(f) * r, c[2] + Math.sin(f) * r, sd * 0.94, Math.cos(f) * 0.34, Math.sin(f) * 0.34, 0, 0, HEAD, ONE, 0, 255, 255, 128, KIND.rubber, ...paint(h));
        if (j) g.ix.push(m, ...(sd > 0 ? [m + j, m + j + 1] : [m + j + 1, m + j]));
      }
    }
  }
}
/** Hair gives way under the band and the rounds, and stands as it did everywhere else. */
const pressed = (sk: Skull) => (x: number, y: number, z: number): V3 => {
  const d = [x - HC[0], y - HC[1], z - HC[2]] as const;
  const r = Math.hypot(...d);
  const across = Math.abs(d[2] + 0.002);
  const ear = Math.hypot(y - 0.936, d[2] + 0.004);
  const near = Math.max(y > 0.93 ? 1 - smooth((across - 0.012) / 0.016) : 0, Math.abs(d[0]) > 0.04 ? 1 - smooth((ear - 0.029) / 0.014) : 0);
  if (r < 1e-6 || near <= 0) return [x, y, z];
  const flat = sk.at(Math.atan2(d[0], d[2]), Math.acos(clamp(d[1] / r, -1, 1))) + 0.004;
  if (r <= flat) return [x, y, z];
  const k = lerp(1, flat / r, near);
  return [HC[0] + d[0] * k, HC[1] + d[1] * k, HC[2] + d[2] * k];
};
/** A shoe drawn in round his ankle from a height up. */
const slimAbove = (p: Part, from: number): Part => {
  const pos = p.pos.slice();
  for (let i = 0; i < p.v; i++) {
    const y = p.rest[i * 3 + 1]!;
    if (y <= from) continue;
    const k = lerp(1, 0.6, smooth((y - from) / 0.035));
    const cx = Math.sign(p.rest[i * 3]!) * 0.1105;
    pos[i * 3] = cx + (pos[i * 3]! - cx) * k;
    pos[i * 3 + 2] = -0.004 + (pos[i * 3 + 2]! + 0.004) * k;
  }
  return { ...p, pos };
};
/** Glasses: thick frames that sit on his own nose and ears. */
function glasses(g: Pile, sk: Skull, kind: string, hex: string, level: Level) {
  const c = new THREE.Color(hex);
  const frame = [c.r, c.g, c.b, 0] as [number, number, number, number];
  const at = (az: number, h: number, off: number): V3 => {
    const r = Math.max(sk.clear(az, 0.931, 0.962), Math.abs(az) < 0.75 ? 0.0635 : 0) + off;
    return [HC[0] + Math.sin(az) * r, h, HC[2] + Math.cos(az) * r];
  };
  const [n, sides] = level === 2 ? [10, 4] : [22, 6];
  const [wide, tall, pow] = ({ round: [0.27, 0.021, 1], square: [0.31, 0.0185, 0.5], shades: [0.33, 0.0175, 0.62] } as Record<string, [number, number, number]>)[kind] ?? [0.31, 0.019, 0.5];
  const soft = (v: number) => Math.sign(v) * Math.abs(v) ** pow;
  const glass = kind === "shades" || kind === "visor";
  const lens = (pts: V3[], mid: V3, face: V3) => {
    const o = [0.014, 0.016, 0.024, 0] as const;
    const m = g.add(...mid, ...face, 0, 0, HEAD, ONE, 0, 255, 255, 128, KIND.rubber, ...o);
    const ring = pts.map((p) => g.add(...p, ...face, 0, 0, HEAD, ONE, 0, 255, 255, 128, KIND.rubber, ...o));
    // (Seen from both sides: he can look up or down.)
    for (let i = 0; i + 1 < ring.length; i++) g.ix.push(m, ring[i]!, ring[i + 1]!, m, ring[i + 1]!, ring[i]!);
  };
  if (kind === "visor") {
    // One bent piece from temple to temple.
    const [top, low]: [V3[], V3[]] = [[], []];
    for (let i = 0; i <= n; i++) {
      const az = lerp(-0.86, 0.86, i / n);
      top.push(at(az, 0.9635 - 0.004 * az * az, 0.0085));
      low.push(at(az, 0.9285 + 0.011 * Math.exp(-((az / 0.12) ** 2)) + 0.006 * az * az, 0.0085));
    }
    const base = g.size;
    [top, low].forEach((row) => row.forEach((p, i) => g.add(...p, Math.sin(lerp(-0.86, 0.86, i / n)), 0.1, Math.cos(lerp(-0.86, 0.86, i / n)), 0, 0, HEAD, ONE, 0, 255, 255, 128, KIND.rubber, 0.014, 0.016, 0.024, 0)));
    for (let i = 0; i < n; i++) g.ix.push(base + i, base + n + 1 + i, base + n + 2 + i, base + i, base + n + 2 + i, base + i + 1);
    tube(g, top, () => 0.0034, sides, [0, 255, 128, KIND.rubber], frame);
  } else {
    for (const sd of [-1, 1]) {
      const rim: V3[] = [];
      for (let i = 0; i <= n; i++) {
        const q = (i / n) * Math.PI * 2;
        rim.push(at(sd * (0.43 + wide * soft(Math.cos(q))), 0.9445 + tall * soft(Math.sin(q)), 0.0095));
      }
      if (glass) lens(rim, at(sd * 0.43, 0.9445, 0.0112), [sd * 0.36, 0, 0.93]);
      tube(g, rim, () => (glass ? 0.0032 : 0.0027), sides, [0, 255, 128, KIND.rubber], frame, { cap: false });
    }
    tube(g, [at(-0.14, 0.9485, 0.0085), at(0, 0.9505, 0.006), at(0.14, 0.9485, 0.0085)], () => 0.0027, sides, [0, 255, 128, KIND.rubber], frame);
  }
  for (const sd of [-1, 1]) tube(g, [0.76, 0.95, 1.2, 1.45, 1.62].map((az, i) => at(sd * az, 0.951 + 0.001 * i, 0.0065)), () => 0.0026, sides, [0, 255, 128, KIND.rubber], frame, { flat: 0.7 });
}
/** Hair under a hat lies flat on his head and comes out below it, whatever style it is. */
const tuckUnder = (kind: string) => (sk: Skull) => {
  // (A brim that goes all the way round has hair near its edge everywhere: there it stays flat until well below it.)
  const edge = kind === "bucket" || kind === "wrap" ? Array.from({ length: 48 }, (_, i) => sk.down((i / 48) * Math.PI * 2, rim(kind, (i / 48) * Math.PI * 2)) + 0.16) : null;
  return (x: number, y: number, z: number): V3 => {
    const d = [x - HC[0], y - HC[1], z - HC[2]] as const;
    const r = Math.hypot(...d);
    if (r < 1e-6) return [x, y, z];
    const az = Math.atan2(d[0], d[2]);
    const el = Math.acos(clamp(d[1] / r, -1, 1));
    const below = edge ? Math.max(0, el - edge[((Math.round((az / (Math.PI * 2)) * 48) % 48) + 48) % 48]!) * r * 0.7 : Math.max(0, rim(kind, az) - 0.002 - y) * 1.15;
    const most = sk.at(az, el) + 0.0028 + below;
    if (r <= most) return [x, y, z];
    const k = most / r;
    return [HC[0] + d[0] * k, HC[1] + d[1] * k, HC[2] + d[2] * k];
  };
};

// ── the paint ───────────────────────────────────────────────────────────────

const KINDS = { top: 30, low: 31, hat: 32, tee: 33, shorts: 34, chain: 35, runner: 36, hightop: 37, tank: 38, jeans: 39, jacket: 40, vest: 41, sock: 42, longs: 43, boots: 44, bag: 45, ltee: 46, polo: 47, zipped: 48, puffer: 49, track: 50, cargo: 51, slides: 52, court: 53 } as const;
const HEAD_GLSL = `
uniform vec3 bagC, longA, longB, topA, topB, lowA, lowB, hatA, hatB, chainC; uniform float printOn; uniform int topP, lowP;
/**
 * An edge a pixel soft, from the size of a pixel on him (inkPx, worked out once): asking for it anew at every edge, inside a branch, makes
 * some computers prepare all the clothes there are as one piece, for ten seconds. soft: a distance in other units, so many to a height.
 */
float soft( float d, float unit ) { float w = max( inkPx * unit * 0.75, 1e-5 ); return 1.0 - smoothstep( - w, w, d ); }
float ca( float d ) { return soft( d, 1.0 ); }
/** His number: a place on the front half or the back half of its picture. */
vec3 numberAt( vec2 uv, bool front, float wide ) { float px = float( textureSize( kitT, 0 ).y ); return textureLod( kitT, vec2( uv.x * 0.5 + ( front ? 0.0 : 0.5 ), uv.y ), max( 0.0, log2( max( inkPx * px / wide, 1e-4 ) ) ) ).rgb; }
/** Knitted cuffs and hems: soft ribs, gone before they could shimmer (fine: how many of them go into one height there). */
float ribs( float a, float fine ) { float w = inkPx * fine; return mix( mix( 0.80, 1.06, smoothstep( -0.35, 0.5, sin( a ) ) ), 0.95, smoothstep( 0.7, 1.8, w ) ); }
/** A number on something that opens in front: big across the back, half as big on his chest beside the zip. */
vec3 coatNumber( vec3 col, vec3 r, float ax ) {
  if ( printOn < 0.5 || ax > 0.12 ) return col;
  bool front = r.z > -0.004; vec2 uv = front ? ( r.xy - vec2( 0.058, 0.735 ) ) / 0.195 + 0.5 : vec2( - r.x / 0.30 + 0.5, ( r.y - 0.575 ) / 0.30 );
  if ( uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) return col;
  vec3 t = numberAt( uv, front, front ? 0.195 : 0.30 ); return mix( col, t, smoothstep( 0.02, 0.10, distance( t, topA ) ) );
}
${TOP_GLSL}
${LOW_GLSL}`;
const BODY_GLSL = `else if ( kind == ${KINDS.top} ) {
  vec3 r = vR.xyz; col = mix( topA, topB, topMark( r ) ); float wr = downArm( r ); bool arm = ax > 0.2;
  if ( ! arm && r.y > 0.55 && r.y < 0.72 && r.z > 0.02 ) { float pk = max( ax - 0.074 + 0.55 * max( r.y - 0.612, 0.0 ), abs( r.y - 0.6250 ) - 0.0390 ); col *= 1.0 - 0.34 * ca( abs( pk + 0.0014 ) - 0.0016 ); }
  if ( arm ) { vec3 o = vec3( ax, r.yz ) - vec3( 0.29351, 0.62271, 0.12442 ); float a = atan( o.z, o.x + o.y ); col = mix( col, topB * ribs( a * 22.0, 720.0 ), 1.0 - ca( wr + 0.0305 ) ); }
  else if ( r.y < 0.60 ) { float a = atan( r.x, r.z ); col = mix( col, topB * ribs( a * 46.0, 560.0 ), ca( r.y - 0.5665 ) ); }
  if ( r.y > 0.80 && ax < 0.13 ) { col = mix( col, mix( vec3( 0.93 ), topB, 0.15 ), smoothstep( 0.45, 0.6, vK.y ) ); col = mix( col, topB * 0.62, smoothstep( 0.4, 0.6, vK.z ) ); }
  rough = 0.86; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.tee} ) {
  vec3 r = vR.xyz; col = mix( topA, topB, topMark( r ) ); float al = dot( vec3( ax, r.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) );
  if ( printOn > 0.5 ) { bool front = r.z > -0.004; vec2 uv = vec2( ( front ? r.x : - r.x ) / 0.30 + 0.5, ( r.y - 0.575 ) / 0.30 ); if ( uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && ax < 0.12 ) { vec3 t = numberAt( uv, front, 0.30 ); col = mix( col, t, smoothstep( 0.02, 0.10, distance( t, topA ) ) ); } }
  col = mix( col, topB, step( 0.1385, ax ) * step( al, 0.120 ) * ca( 0.1005 - al ) ); col = mix( col, topB * ribs( atan( r.x, r.z ) * 40.0, 620.0 ), smoothstep( 0.4, 0.6, vK.y ) );
  col = mix( col, topA * 0.42, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.84; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.tank} ) {
  // A tank top: the shirt's paint without its sleeves, and a line of the second color round every opening.
  vec3 r = vR.xyz; col = mix( topA, topB, topMark( r ) );
  if ( printOn > 0.5 ) { bool front = r.z > -0.004; vec2 uv = vec2( ( front ? r.x : - r.x ) / 0.30 + 0.5, ( r.y - 0.575 ) / 0.30 ); if ( uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && ax < 0.12 ) { vec3 t = numberAt( uv, front, 0.30 ); col = mix( col, t, smoothstep( 0.02, 0.10, distance( t, topA ) ) ); } }
  vec3 pc = ( vec3( ax, r.yz ) - vec3( 0.16055, 0.79948, 0.01148 ) ) / vec3( 0.0640, 0.0980, 0.1200 ); vec3 nc = ( r - vec3( 0.0, 0.8820, 0.022 ) ) / vec3( 0.0600, 0.0760, 0.0740 );
  col = mix( col, topB, ca( min( ( length( pc ) - 1.0 ) * 0.075, ( length( nc ) - 1.0 ) * 0.065 ) - 0.0075 ) * step( 0.68, r.y ) );
  col = mix( col, topA * 0.42, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.82; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.jacket} ) {
  // A varsity jacket: sleeves in the second color, ribs in the first with two lines, his number across the back.
  vec3 r = vR.xyz; float al = dot( vec3( ax, r.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) ); float wr = downArm( r ); bool arm = ax > 0.2; vec3 dark = topA * 0.62;
  col = mix( topA, topB, step( 0.128, ax ) * ca( 0.012 - al ) );
  col = coatNumber( col, r, ax );
  if ( r.z > 0.02 && ax < 0.03 ) { col *= 1.0 - 0.5 * ca( ax - 0.0014 ); vec2 b = vec2( ax, abs( fract( ( r.y - 0.575 ) / 0.05 ) - 0.5 ) * 0.05 ); if ( r.y > 0.585 && r.y < 0.815 ) col = mix( col, topB, ca( length( b ) - 0.0072 ) ); }
  if ( arm ) { vec3 o = vec3( ax, r.yz ) - vec3( 0.29351, 0.62271, 0.12442 ); float a = atan( o.z, o.x + o.y ); float k = wr + 0.0305; col = mix( col, mix( dark * ribs( a * 22.0, 720.0 ), topB, ca( abs( abs( k - 0.018 ) - 0.0062 ) - 0.0026 ) ), 1.0 - ca( k ) ); }
  else if ( r.y < 0.60 ) { col = mix( col, mix( dark * ribs( atan( r.x, r.z ) * 46.0, 560.0 ), topB, ca( abs( abs( r.y - 0.5490 ) - 0.0062 ) - 0.0026 ) ), ca( r.y - 0.5665 ) ); }
  col = mix( col, dark * ribs( atan( r.x, r.z ) * 40.0, 620.0 ), smoothstep( 0.4, 0.6, vK.y ) ); col = mix( col, topA * 0.35, smoothstep( 0.4, 0.6, vK.z ) );
  rough = arm ? 0.55 : 0.86; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.vest} ) {
  // A puffer vest: a little shine, dark seams between the rolls, the zip and the inside of the collar in the second color.
  vec3 r = vR.xyz; col = topA; float s = abs( fract( ( r.y - 0.540 ) / 0.060 + 0.5 ) - 0.5 ) * 0.060; col = coatNumber( col, r, ax ); col *= mix( 0.62, 1.0, smoothstep( 0.0, 0.010, s + step( 0.5, vK.y ) ) );
  if ( r.z > 0.02 ) col = mix( col, topB, ca( ax - 0.0036 ) ); col = mix( col, topB * 0.8, smoothstep( 0.4, 0.6, vK.z ) );
  rough = 0.42; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.ltee} ) {
  vec3 r = vR.xyz; col = mix( topA, topB, topMark( r ) ); float wr = downArm( r );
  if ( printOn > 0.5 ) { bool front = r.z > -0.004; vec2 uv = vec2( ( front ? r.x : - r.x ) / 0.30 + 0.5, ( r.y - 0.575 ) / 0.30 ); if ( uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && ax < 0.12 ) { vec3 t = numberAt( uv, front, 0.30 ); col = mix( col, t, smoothstep( 0.02, 0.10, distance( t, topA ) ) ); } }
  if ( ax > 0.2 ) { vec3 o = vec3( ax, r.yz ) - vec3( 0.29351, 0.62271, 0.12442 ); col = mix( col, topB * ribs( atan( o.z, o.x + o.y ) * 22.0, 720.0 ), 1.0 - ca( wr + 0.0225 ) ); }
  col = mix( col, topB * ribs( atan( r.x, r.z ) * 40.0, 620.0 ), smoothstep( 0.4, 0.6, vK.y ) ); col = mix( col, topA * 0.42, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.84; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.polo} ) {
  // The collar and the sleeves' ends in the second color, three buttons, a small number.
  vec3 r = vR.xyz; col = mix( topA, topB, topMark( r ) ); float al = dot( vec3( ax, r.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) );
  if ( ax > 0.03 || r.z < 0.0 ) col = coatNumber( col, r, ax );
  col = mix( col, topB, step( 0.1385, ax ) * step( al, 0.120 ) * ca( 0.0985 - al ) );
  if ( r.z > 0.02 && r.y > 0.738 && ax < 0.02 ) { col *= 1.0 - 0.42 * ca( abs( ax - 0.0105 ) - 0.0008 ); float b = min( min( abs( r.y - 0.752 ), abs( r.y - 0.780 ) ), abs( r.y - 0.806 ) ); col = mix( col, topB, ca( length( vec2( ax, b ) ) - 0.0056 ) ); }
  col = mix( col, topB, smoothstep( 0.4, 0.6, vK.y ) ); col = mix( col, topA * 0.42, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.80; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.zipped} ) {
  // A hoodie left open: the shirt under it in the second color, the zip's two edges pale.
  vec3 r = vR.xyz; bool arm = ax > 0.2; col = mix( topA, topB, topMark( r ) ); vec3 dark = topA * 0.72; float edge = 0.0230 + 0.045 * max( r.y - 0.560, 0.0 );
  if ( arm ) { vec3 o = vec3( ax, r.yz ) - vec3( 0.29351, 0.62271, 0.12442 ); col = mix( col, dark * ribs( atan( o.z, o.x + o.y ) * 22.0, 720.0 ), 1.0 - ca( downArm( r ) + 0.0305 ) ); }
  else if ( r.y < 0.60 ) col = mix( col, dark * ribs( atan( r.x, r.z ) * 46.0, 560.0 ), ca( r.y - 0.5665 ) );
  if ( ! arm && r.z > 0.02 && r.y < 0.835 ) col = mix( col, vec3( 0.78 ), ca( abs( ax - edge - 0.0034 ) - 0.0018 ) );
  col = mix( col, topB, smoothstep( 0.4, 0.6, vK.y ) ); if ( r.y > 0.80 && ax < 0.13 ) col = mix( col, topA * 0.5, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.86; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.puffer} ) {
  vec3 r = vR.xyz; bool arm = ax > 0.2; col = arm ? topA : coatNumber( topA, r, ax );
  if ( ! arm ) { float s = abs( fract( ( r.y - 0.540 ) / 0.060 + 0.5 ) - 0.5 ) * 0.060; col *= mix( 0.62, 1.0, smoothstep( 0.0, 0.010, s + step( 0.5, vK.y ) ) ); if ( r.z > 0.02 ) col = mix( col, topB, ca( ax - 0.0036 ) ); }
  else { vec3 o = vec3( ax, r.yz ) - vec3( 0.29351, 0.62271, 0.12442 ); col = mix( col, topB * ribs( atan( o.z, o.x + o.y ) * 22.0, 720.0 ), 1.0 - ca( downArm( r ) + 0.0225 ) ); }
  col = mix( col, topB * 0.8, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.42; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.track} ) {
  // Two lines down the side.
  vec3 r = vR.xyz; col = mix( lowA, lowB, lowMark( r ) ); float out1 = ax - mix( 0.110, 0.082, clamp( ( r.y - 0.10 ) / 0.42, 0.0, 1.0 ) );
  col = mix( col, lowB, ca( abs( abs( r.z - 0.006 ) - 0.0088 ) - 0.0044 ) * step( 0.02, out1 ) * step( r.y, 0.60 ) ); rough = 0.60; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.cargo} ) {
  // The pockets' lids in the second color.
  vec3 r = vR.xyz; col = mix( lowA, lowB, lowMark( r ) ); float lid = max( abs( r.y - 0.4360 ) - 0.0125, abs( r.z - 0.0120 ) - 0.0405 );
  col = mix( col, lowB, ca( lid ) * step( 0.128, ax ) ); rough = 0.88; col *= mix( 0.60, 1.0, vK.x );
} else if ( kind == ${KINDS.slides} ) {
  float y = vR.y, z = vR.z; float sock = smoothstep( 0.4, 0.6, vK.y ); col = mix( shoeC, accentC, ca( abs( abs( z - 0.0620 ) - 0.0105 ) - 0.0052 ) ); col = mix( col, longA, sock ); col = mix( col, soleC, ca( y - 0.0310 ) * ( 1.0 - sock ) );
  rough = mix( 0.5, 0.85, sock ); col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.court} ) {
  float x = ax - 0.113, y = vR.y, z = vR.z; float side = step( 0.014, abs( x ) ); col = shoeC;
  col = mix( col, accentC, max( ca( z + 0.030 ) * step( 0.04, y ), ca( abs( y - 0.050 - 0.34 * ( z + 0.030 ) ) - 0.0072 ) * side * step( z, 0.062 ) ) ); col = mix( col, mix( shoeC, soleC, 0.5 ), ca( - ( z - 0.100 ) ) );
  float lace = step( abs( x ), 0.0160 ) * step( 0.062, y ) * step( z, 0.094 ) * step( 0.014, z ); col = mix( col, mix( shoeC * 0.55, soleC, soft( abs( fract( z * 76.0 ) - 0.5 ) - 0.27, 76.0 ) ), lace );
  float s = y - 0.0350 - 0.010 * smoothstep( 0.10, 0.15, z ); col = mix( col, soleC, ca( s ) ); col = mix( col, accentC, max( ca( y - 0.0105 ), ca( abs( y - 0.0265 ) - 0.0022 ) ) );
  col = mix( col, accentC * 0.22, step( 0.098, y ) * ca( length( vec2( x, z + 0.005 ) ) - 0.0395 ) ); rough = y < 0.034 ? 0.55 : 0.36; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.longs} ) {
  vec3 r = vR.xyz; col = mix( lowA, lowB, lowMark( r ) ); col = mix( col, lowB, max( ca( r.y - 0.2660 ), ca( abs( r.y - 0.2760 ) - 0.0028 ) ) );
  col = mix( col, lowA * 0.42, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.82; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.boots} ) {
  float x = ax - 0.113, y = vR.y, z = vR.z; col = shoeC; col *= 1.0 - 0.30 * ca( abs( length( vec2( x * 1.1, z - 0.098 ) ) - 0.047 ) - 0.0013 ) * step( z, 0.092 ) * step( y, 0.10 );
  col = mix( col, accentC, max( ca( 0.1530 - y ), ca( z + 0.040 ) * step( 0.045, y ) ) );
  float lace = step( abs( x ), 0.0170 ) * step( 0.072, y ) * step( y, 0.152 ) * step( 0.014, z ); col = mix( col, mix( shoeC * 0.55, accentC, soft( abs( fract( ( y + z * -0.6 ) * 62.0 ) - 0.5 ) - 0.24, 62.0 ) ), lace );
  col = mix( col, soleC, ca( y - 0.0385 - 0.008 * smoothstep( 0.10, 0.15, z ) ) );
  col = mix( col, accentC * 0.22, step( 0.160, y ) * ca( length( vec2( x, z + 0.005 ) ) - 0.0400 ) ); rough = y < 0.038 ? 0.6 : 0.62; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.bag} ) {
  float b = smoothstep( 0.4, 0.6, vK.y ); col = bagC * mix( 0.72, 1.0, b ); col = mix( col, bagC * 0.5 + 0.22, b * ca( abs( vR.y - 0.664 ) - 0.0018 ) ); rough = 0.7; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.sock} ) {
  float s = vR.y - vK.y * 0.3; col = mix( longA, longB, ca( abs( abs( s + 0.030 ) - 0.0085 ) - 0.0048 ) ); col *= mix( 0.62, 1.0, vK.x ); rough = 0.85;
} else if ( kind == ${KINDS.jeans} ) {
  // Denim: worn lighter down the front of the leg, a seam down the side, a turned-up hem that shows its pale inside.
  vec3 r = vR.xyz; float cx = mix( 0.110, 0.082, clamp( ( r.y - 0.10 ) / 0.42, 0.0, 1.0 ) ); float worn = smoothstep( 0.02, 0.06, r.z ) * exp( - pow( ( ax - cx ) / 0.034, 2.0 ) ) * smoothstep( 0.16, 0.30, r.y ) * ( 1.0 - smoothstep( 0.44, 0.54, r.y ) );
  vec3 base = mix( lowA, lowB, lowMark( r ) ); col = mix( base, base * 1.5 + 0.05, worn * 0.6 ); col = mix( col, lowB, ca( abs( r.z - 0.006 ) - 0.0016 ) * step( 0.02, ax - cx ) * 0.85 ); col = mix( col, lowA * 0.4 + 0.42, ca( r.y - 0.1525 ) );
  rough = 0.9; col *= mix( 0.60, 1.0, vK.x );
} else if ( kind == ${KINDS.shorts} ) {
  vec3 r = vR.xyz; col = mix( lowA, lowB, lowMark( r ) ); float out1 = ax - mix( 0.095, 0.080, clamp( ( r.y - 0.32 ) / 0.20, 0.0, 1.0 ) );
  col = mix( col, lowB, ca( abs( r.z - 0.006 ) - 0.0150 ) * step( 0.025, out1 ) ); col = mix( col, lowB, ca( r.y - 0.3320 ) );
  col = mix( col, lowA * 0.42, smoothstep( 0.4, 0.6, vK.z ) ); rough = 0.78; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.runner} || kind == ${KINDS.hightop} ) {
  bool high = kind == ${KINDS.hightop}; float x = ax - 0.113, y = vR.y, z = vR.z; float side = step( 0.014, abs( x ) ); col = shoeC;
  if ( high ) { col = mix( col, accentC, ca( length( vec2( z + 0.002, y - 0.112 ) ) - 0.0175 ) * side ); col = mix( col, soleC, ca( length( vec2( z + 0.002, y - 0.112 ) ) - 0.0085 ) * side ); col = mix( col, accentC, ca( z + 0.036 ) * step( 0.04, y ) ); col = mix( col, soleC, ca( - ( z - 0.108 ) - 0.2 * ( y - 0.04 ) ) ); }
  else { col = mix( col, accentC, ca( abs( y - 0.060 - 0.010 * sin( z * 46.0 + 1.0 ) ) - 0.0085 ) * side ); col = mix( col, accentC, ca( z + 0.034 ) * step( 0.05, y ) ); }
  float lace = step( abs( x ), 0.0160 ) * step( 0.060, y ) * step( z, 0.096 ) * step( 0.014, z ); col = mix( col, mix( shoeC * 0.55, soleC, soft( abs( fract( ( high ? y + z * -0.6 : z ) * 78.0 ) - 0.5 ) - 0.27, 78.0 ) ), lace );
  float s = y - ( high ? 0.0325 : 0.0425 ) - 0.010 * smoothstep( 0.10, 0.15, z ); col = mix( col, soleC, ca( s ) ); col = mix( col, accentC, ca( y - ( high ? 0.0085 : 0.0135 ) ) );
  col = mix( col, accentC * 0.22, step( high ? 0.158 : 0.084, y ) * ca( length( vec2( x, z + 0.005 ) ) - 0.0400 ) ); rough = y < 0.036 ? 0.55 : 0.38; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.chain} ) {
  col = chainC * mix( 0.72, 1.25, smoothstep( -0.4, 0.8, sin( ( vR.y + ax * 0.35 - vR.z * 0.4 ) * 620.0 ) ) ); rough = 0.28; rimK = 1.6; col *= mix( 0.7, 1.0, vK.x );
} else if ( kind == ${KINDS.low} ) {
  vec3 r = vR.xyz; col = mix( lowA, lowB, lowMark( r ) ); float out1 = ax - mix( 0.110, 0.082, clamp( ( r.y - 0.10 ) / 0.42, 0.0, 1.0 ) );
  col = mix( col, lowB, ca( abs( r.z - 0.006 ) - 0.0135 ) * step( 0.02, out1 ) * step( r.y, 0.62 ) );
  float a = atan( r.z - 0.008, out1 ); col = mix( col, lowB * ribs( a * 20.0, 640.0 ), ca( r.y - 0.1465 ) );
  rough = 0.84; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.hat} ) {
  float a = vMapUv.x * 6.28318;
  if ( vR.w < 0.5 ) { col = ( abs( hatSeam ) > 0.5 ? hatA : hatB ) * 0.3; rimK = 0.0; }
  else if ( vR.w > 2.5 ) { col = hatSeam < -0.5 ? hatA : hatB; col *= 1.0 - 0.16 * soft( abs( fract( vMapUv.y * 4.0 ) - 0.5 ) - 0.05, 60.0 ) * step( 0.1, vMapUv.y ); }
  else if ( vR.w > 1.5 ) col = hatB * ribs( a * 34.0, 500.0 );
  else { col = hatA; if ( hatSeam < -1.5 ) { col = mix( col, hatB, max( soft( abs( fract( vMapUv.x * 2.0 + 0.5 ) - 0.5 ) - 0.012, 3.5 ), soft( vMapUv.y - 0.055, 7.0 ) ) ); } else if ( hatSeam < -0.5 ) { col = mix( col, hatB, soft( abs( vMapUv.y - 0.20 ) - 0.085, 7.0 ) ); } else if ( hatSeam > 0.5 ) { float s = abs( fract( vMapUv.x * 6.0 + 0.5 ) - 0.5 ) * ( 1.02 - vMapUv.y ); col *= 1.0 - 0.28 * soft( s - 0.012, 10.0 ); col = mix( col, hatB, step( 0.955, vMapUv.y ) );
    // The gap over the strap, across from the brim: what tells a cap worn backwards from a beanie.
    float d = abs( fract( vMapUv.x ) - 0.5 ) * 6.28318; float gap = length( vec2( d / 0.46, vMapUv.y / 0.36 ) ) - 1.0;
    col = mix( col, hatA * 0.62, soft( gap - 0.13, 24.0 ) ); col = mix( col, hairC * 0.75, soft( gap, 24.0 ) ); col = mix( col, hatB, soft( vMapUv.y - 0.105, 7.0 ) * step( d, 0.62 ) ); } else col *= ribs( a * 28.0, 1000.0 ) * 0.98; }
  rough = 0.85; col *= mix( 0.6, 1.0, vK.x );
}`;
const hexOf = (v: string | undefined, plain: string) => (/^#[0-9a-f]{6}$/i.test(v ?? "") ? v! : plain);
const color = (v: string | undefined, plain: string) => new THREE.Color(hexOf(v, plain));

/** The clothes' part of the player's paint: one text for every outfit. */
const PAINT = { key: "street-12", head: `${HEAD_GLSL}\nuniform float hatSeam;`, body: BODY_GLSL };
const showsNumber = (gear: GearPick) => gear["clNum"] === "yes" && gear["clTop"] !== "hoodie" && gear["clTop"] !== "zipped";
const highSocks = (gear: GearPick) => gear["sock"] === "high" && (gear["clLow"] === "shorts" || gear["clLow"] === "longs");
/** What one man's outfit puts into it. A man in uniform has the text too and uses none of it, so that both are one version to build. */
const paintOf = (gear: GearPick): Record<string, THREE.IUniform> => ({
  topA: { value: color(gear["clTopA"], "#2b2f38") },
  topB: { value: color(gear["clTopB"], "#e8e4da") },
  topP: { value: Math.max(0, PATTERNS.indexOf((gear["clTopP"] ?? "plain") as Pattern)) },
  lowP: { value: Math.max(0, LOW_PATTERNS.indexOf((gear["clLowP"] ?? "plain") as LowPattern)) },
  lowA: { value: color(gear["clLowA"], "#23262e") },
  lowB: { value: color(gear["clLowB"], "#e8e4da") },
  hatA: { value: color(gear["clHatA"], "#2b2f38") },
  hatB: { value: color(gear["clHatB"], "#e8e4da") },
  chainC: { value: color(gear["clChain"] === "silver" ? "#c9d1dc" : "#e0a92e", "#e0a92e") },
  printOn: { value: showsNumber(gear) ? 1 : 0 },
  hatSeam: { value: gear["clHat"] === "beanie" ? 0 : gear["clHat"] === "bucket" ? -1 : gear["clHat"] === "wrap" ? -2 : 1 },
  bagC: { value: color(gear["clBagC"], "#1b1e26") },
  longA: { value: color(highSocks(gear) ? gear["clSockC"] : undefined, "#f4f4f2") },
  longB: { value: color(gear["trimC"], "#1d4ed8") },
});

function wear(gear: GearPick, level: Level): Street | null {
  const files = packs[level]!;
  if (!gear["clTop"] || !gear["clLow"]) return null;
  const [top, low] = [files[gear["clTop"]], files[gear["clLow"]]];
  if (!top || !low) return null;
  // (Bare arms, bare legs.)
  const tank = gear["clTop"] === "tank";
  const vest = gear["clTop"] === "vest";
  const kindOf = gear["clTop"];
  const bare = kindOf === "tee" || kindOf === "polo" || tank || vest;
  const armless = tank || vest;
  const num = showsNumber(gear);
  const longs = gear["clLow"] === "longs";
  const legs = gear["clLow"] === "shorts" || longs;
  const metal = gear["clChain"] ?? "none";
  const links = metal === "none" || closed(kindOf) ? undefined : files[thick(kindOf) ? "chainh" : "chain"];
  const shape = gear["clShoes"] ?? "plain";
  const feet = shape === "plain" ? undefined : files[shape];
  const kind = gear["clHat"] ?? "none";
  // (Shoes that come up over his ankle.)
  const tall = shape === "hightop" || shape === "boots";
  const pack = gear["clBag"] === "yes" ? files[thick(kindOf) ? "bagh" : "bag"] : undefined;
  const long = highSocks(gear);
  // (Low shoes: his sock goes down into them.)
  const sunk = shape === "runner" || shape === "court";
  // How high his leg is inside something.
  const over = (sock: number) => (long || !tall ? sock : 0.186);
  const sleeves = gear["clSleeve"] ?? "none";
  const hats = kind === "wrap" || kind === "phones" || kind === "bucket" || kind === "cap" || kind === "capback" || kind === "beanie";
  return {
    hat: hats,
    shod: !!feet,
    also: bare ? { sleeveL: sleeves === "left" || sleeves === "both" ? "full" : "none", sleeveR: sleeves === "right" || sleeves === "both" ? "full" : "none", sleeveC: gear["clSleeveC"] ?? "", wrist: gear["clWrist"] ?? "none", wristC: gear["clWristC"] ?? "" } : undefined,
    print: num ? { body: hexOf(gear["clTopA"], "#2b2f38"), ink: hexOf(gear["clTopB"], "#e8e4da") } : undefined,
    keep: (x, y, z, sock) => (legs && y > (tall && !long ? 0.15 : sock - 0.012) && y < (longs ? 0.236 : 0.322) && Math.abs(x) < 0.2) || (kindOf !== "hoodie" && Math.abs(x) < 0.07 && y > 0.815) || (bare ? (Math.abs(x) < 0.1 && y > 0.872) || (Math.abs(x) < 0.07 && y > 0.815) || (Math.abs(x) > (armless ? 0.085 : 0.15) && y > (armless ? 0.7 - 1.2 * Math.max(0, Math.abs(x) - 0.13) : 0.46) && downArm(x, y, z) > (armless ? -0.09 : 0.08)) : false) || (Math.abs(x) < 0.1 && y > 0.872) || (Math.abs(x) < 0.058 && y > 0.838) || (y < 0.75 && Math.abs(x) > 0.2 && downArm(x, y, z) > 0.3),
    slim: legs
      ? (x, y, z, out, sock) => {
          if (y > 0.42 || Math.abs(x) > 0.2) return;
          const t = (y - 0.042) / 0.26;
          const [cx, cz] = [Math.sign(x) * lerp(0.1105, 0.0799, t), lerp(0.0054, 0.0168, t)];
          const rim = over(sock);
          // Into the sock (or the high shoe) below, up into the shorts above.
          const k = lerp(0.68, 1, smooth((y - rim + 0.016) / 0.02)) * lerp(1, 0.66, smooth((y - (longs ? 0.21 : 0.304)) / 0.026));
          out[0] = cx + (x - cx) * k;
          out[2] = cz + (z - cz) * k;
        }
      : undefined,
    dress({ g, part, fit, socks, skull, level }) {
      part(fit(top), kindOf === "hoodie" ? KINDS.top : KINDS[kindOf as "tee"]);
      part(fit(low), gear["clLow"] === "joggers" ? KINDS.low : KINDS[gear["clLow"] as "jeans"]);
      // (A high-top hides his sock; a low shoe needs one that goes down into it.)
      if (long) socks({ kind: KINDS.sock, ...(sunk ? { low: 0.062 } : tall ? { low: 0.15 } : {}) });
      else if (sunk) socks(legs ? { low: 0.062 } : { low: 0.062, top: 0.116 });
      else if ((legs || shape === "slides") && !tall) socks();
      if (pack) part(fit(pack), KINDS.bag);
      if (links) part(fit(links), KINDS.chain);
      // (Jeans fall over a high shoe: up inside them it is slimmer.)
      if (feet) part(tall && /^(jeans|track|cargo)$/.test(gear["clLow"]) ? slimAbove(feet, 0.092) : feet, KINDS[shape as "runner"]);
      if ((gear["clGlass"] ?? "none") !== "none") {
        g.mode = "head";
        glasses(g, skull, gear["clGlass"]!, hexOf(gear["clGlassC"], "#15171c"), level);
        g.mode = "raw";
      }
      if (!hats) return;
      g.mode = "head";
      // (`head` mode keeps the paint's number as it is.)
      if (kind === "phones") phones(g, skull, hexOf(gear["clHatA"], "#2b2f38"), hexOf(gear["clHatB"], "#e8e4da"), level);
      else hat(g, skull, kind, level, hexOf(gear["clHatA"], "#2b2f38"));
      g.mode = "raw";
    },
    tuck: kind === "phones" ? pressed : hats ? tuckUnder(kind) : undefined,
    paint: { ...PAINT, uniforms: paintOf(gear) },
  };
}
