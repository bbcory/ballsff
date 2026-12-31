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
import { decode, Pile, type Shaped, type Street, street } from "@/components/rebuild/athlete/arcade";
import { wornBy } from "@/components/rebuild/athlete/fit-mend";
import { clamp, downArm, HC, KIND, lerp, type Part, type Skull, smooth, tube, type V3 } from "@/components/rebuild/athlete/hero-mesh";
import { ART_COLS, cellOf, CLOTH_FILE, FORM, LEGS, NUMBERS, PRINTS, SHADES, SHOES as SHOE_LOOKS, TILE, TILES } from "./art";
import { PATTERNS, type Pattern, TOP_GLSL } from "./patterns";
import { STREET_FILES, STREET_LEVELS } from "./street-data";
import { GOLD } from "@/lib/park/gold-gloves";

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
  lowA: string;
  lowB: string;
  hat: "none" | "cap" | "capback" | "beanie" | "bucket" | "wrap" | "phones" | "bandana";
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
  /** Gloves on both hands. Gold: won, never picked by color (lib/park/gold-gloves.ts). */
  gloves?: "none" | "both" | "gold";
  gloveC?: string;
  /** What is printed on it (art.ts): a pattern all over his top or his legs, a drawing on his chest and on his back, and their own color. */
  topX?: string;
  lowX?: string;
  front?: string;
  back?: string;
  printC?: string;
  /** A pattern on his hat, and a drawing on the front of it. A pattern or a second look for his shoes, in a third color. */
  numX?: string;
  hatX?: string;
  hatF?: string;
  shoeX?: string;
  shoeC2?: string;
}
const ONE_OF = {
  top: TOPS,
  low: LOWS,
  hat: ["none", "cap", "capback", "beanie", "bucket", "wrap", "phones", "bandana"],
  topP: PATTERNS,
  chain: ["none", "gold", "silver"],
  wrist: ["none", "left", "right", "both"],
  shoes: SHOES,
  band: ["none", "thin", "wide", "low", "tie"],
  glasses: ["none", "round", "square", "shades", "visor"],
  socks: ["low", "high"],
  sleeve: ["none", "left", "right", "both"],
  bag: ["none", "yes"],
  gloves: ["none", "both", "gold"],
} as const;
/** Drawings that were drawn anew under another name: an outfit kept or sent with the old one has the new one on. */
const REDRAWN = new Map<unknown, string>([["fireball", "fuse"], ["gator", "bones"]]);
const PRINTED: Record<string, readonly { v: string }[]> = { topX: [...TILES, ...SHADES], lowX: [...TILES, ...LEGS], front: PRINTS, back: PRINTS, hatX: TILES, hatF: PRINTS, shoeX: [...TILES, ...SHOE_LOOKS], numX: NUMBERS };
const COLORS = ["topA", "topB", "lowA", "lowB", "hatA", "hatB", "shoe", "shoeB", "sole"] as const;
/** An outfit as text, to save it or send it to the other phones of a game. */
export const outfitText = (o: Outfit): string => JSON.stringify(o);
/** Text from somewhere else (another phone, a save): an outfit we know, or nothing. Whatever we don't know in it is left out. */
export function readOutfit(text: string | undefined): Outfit | undefined {
  if (!text || text.length > 800) return undefined;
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
  // (A garment this app doesn't know, from a newer or an older one: a plain one there, and everything else he has on stays.)
  for (const [k, plain] of [["top", "tee"], ["low", "shorts"], ["hat", "none"], ["topP", "plain"]] as const) if (typeof o[k] === "string" && !known(k)) o[k] = plain;
  if (!COLORS.every((k) => hex(o[k])) || !(["top", "low", "hat", "topP"] as const).every(known)) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of [...COLORS, "top", "low", "hat", "topP"]) out[k] = o[k];
  for (const k of ["chain", "wrist", "shoes", "band", "glasses", "socks", "sleeve", "bag", "gloves"] as const) if (known(k)) out[k] = o[k];
  for (const k of ["wristC", "bandC", "glassC", "sockC", "sleeveC", "bagC", "gloveC", "printC", "shoeC2"]) if (hex(o[k])) out[k] = o[k];
  for (const k of ["front", "back", "hatF"]) o[k] = REDRAWN.get(o[k]) ?? o[k];
  for (const [k, l] of Object.entries(PRINTED)) if (o[k] === "none" || l.some((x) => x.v === o[k])) out[k] = o[k];
  // (Switched off, nobody has them: whoever kept or sent them has plain ones.)
  if (out["gloves"] === "gold" && !GOLD.on) out["gloves"] = "both";
  if (typeof o["number"] === "boolean") out["number"] = o["number"];
  return out as unknown as Outfit;
}
/** The outfit as his gear, which every scene already hands to him. */
export const gearOfOutfit = (o: Outfit): GearPick => ({ ...(o.topX ? { clTopX: o.topX } : {}), ...(o.lowX ? { clLowX: o.lowX } : {}), ...(o.front ? { clFront: o.front } : {}), ...(o.back ? { clBack: o.back } : {}), ...(o.printC ? { clPrintC: o.printC } : {}), ...(o.numX ? { clNumX: o.numX } : {}), ...(o.hatX ? { clHatX: o.hatX } : {}), ...(o.hatF ? { clHatF: o.hatF } : {}), ...(o.shoeX ? { clShoeX: o.shoeX, clShoeC2: o.shoeC2 ?? o.printC ?? o.topA } : {}), ...(o.gloves === "gold" ? { clGlove: GOLD.hex, clGold: "yes" } : o.gloves === "both" ? { clGlove: o.gloveC ?? o.topB } : {}), clTop: o.top, clTopA: o.topA, clTopB: o.topB, clTopP: o.topP, clLow: o.low, clLowA: o.lowA, clLowB: o.lowB, clHat: o.hat, clHatA: o.hatA, clHatB: o.hatB, shoeC: o.shoe, trimC: o.shoeB, soleC: o.sole, clNum: o.number ? "yes" : "no", clChain: o.chain ?? "none", clWrist: o.wrist ?? "none", clWristC: o.wristC ?? o.topB, clShoes: o.shoes ?? "plain", band: o.band ?? "none", bandC: o.bandC ?? o.topB, clGlass: o.glasses ?? "none", clGlassC: o.glassC ?? "#15171c", clSleeve: o.sleeve ?? "none", clSleeveC: o.sleeveC ?? o.topB, clBag: o.bag === "yes" && !closed(o.top) ? "yes" : "none", clBagC: o.bagC ?? "#1b1e26", clSockC: o.sockC ?? "#f4f4f2", ...(o.socks === "high" && o.low === "shorts" ? { sock: "high" } : {}) });

/** The pieces that are here, by size of player. Each is a small file of its own. */
const packs: Record<string, Shaped>[] = [{}, {}, {}];
const waits: Record<string, Promise<void> | undefined> = {};
/** Every piece of clothing there is. */
export const PIECES: readonly string[] = Object.keys(STREET_FILES[1]!);
/** The pieces an outfit is made of. */
export const piecesOf = (o: Pick<Outfit, "top" | "low" | "chain" | "shoes" | "bag">): string[] => [...(o.bag === "yes" && !closed(o.top) ? [thick(o.top) ? "bagh" : "bag"] : []), o.top, o.low, ...((o.shoes ?? "plain") === "plain" ? [] : [o.shoes!]), ...((o.chain ?? "none") === "none" || closed(o.top) ? [] : [thick(o.top) ? "chainh" : "chain"])];
function piece(level: Level, k: string): Promise<void> {
  const id = `${level}${k}`;
  return (waits[id] ??= fetch(`/rebuild-data/arcade/${STREET_FILES[level]![k]}`, { signal: AbortSignal.timeout?.(45000) ?? null })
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
  return Promise.all([...new Set(pieces)].filter((k) => STREET_FILES[level]![k]).map((k) => piece(level, k))).then(() => undefined);
}
export const streetReady = (level: Level = 1, pieces: readonly string[] = PIECES): boolean => pieces.every((k) => !!packs[level]![k]);
/**
 * What a game hands to a player, asked once, before the first whistle: his clothes if they are here for every size he may be drawn at,
 * and otherwise a plain uniform for the whole game. A file that comes late never changes him in the middle of one.
 */
export const gearForGame = (o: Outfit | undefined, levels: Level[] = [1, 2]): GearPick => (o && levels.every((l) => streetReady(l, piecesOf(o))) ? gearOfOutfit(o) : {});

/** Decides, once, who wears what in the game about to start. `on` puts it in force, `off` takes it back when the game is over. A real game passes `roundUp`. */
export function dressGame(who: Record<string, Outfit | undefined>, round: (needs: readonly string[]) => string[] = (n) => [...n]): { on(): void; off(): void } {
  const has = new Map(Object.entries(who).map(([id, o]) => [id, gearForGame(o)]));
  const of = (id: string) => has.get(id);
  // (What all of them wear between them: known before the first one is made.)
  // (`round`: up to one of a few fixed wardrobes, so the same paints come back against every team: wardrobes.ts.)
  const needs = round([...has.values()].flatMap(needsOf));
  return {
    on: () => {
      if (street.of === of) return;
      street.of = of;
      ask(needs);
      share();
    },
    off: () => {
      if (street.of !== of) return;
      street.of = undefined;
      ask([]);
      share();
    },
  };
}

// ── hats: rings round his own head ──────────────────────────────────────────

const HEAD = new Uint8Array([BI.head, 0, 0, 0]);
const ONE = new Uint8Array([255, 0, 0, 0]);
/**
 * How far down from the crown a height is reached, going that way: the first time, walking down. (`Skull.down` guesses its way there and swings to
 * and fro on a big head: the back of a beanie ended at his collar.)
 */
const downTo = (sk: Skull, az: number, y: number): number => {
  let [had, el] = [sk.spot(az, 0.3)[1], 0.3];
  while (el < 2.2) {
    const now = sk.spot(az, el + 0.05)[1];
    if (now <= y) return el + 0.05 * clamp((had - y) / Math.max(1e-6, had - now));
    had = now;
    el += 0.05;
  }
  return el;
};
/** One cloth, tight round his head and tied behind it. */
const tied = (kind: string) => kind === "wrap" || kind === "bandana";
/** How low a hat comes, going round from his nose: brow, over the ear, back of the head. */
const rim = (kind: string, az: number): number => {
  const c = Math.cos(kind === "capback" ? az + Math.PI : az);
  if (kind === "bucket") return 0.977 + (c > 0 ? 0.017 * smooth(c) : 0.014 * c);
  if (kind === "beanie" || tied(kind)) return 0.958 + (c > 0 ? 0.032 * smooth(c) : (tied(kind) ? 0.014 : 0.02) * c);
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
    // (Skin stands out of the evened shape here and there: a brow, a temple. A cap clears it.)
    return Math.max(s + 0.004, lerp((s + near) / 2, mean * (el < 0.7 ? 1.01 : 1), 0.22 * (1 - smooth((el - 0.7) / 0.7)))) + off + (snug(kind) && off > 0 ? 0.004 : 0);
  };
  const place = (az: number, el: number, r: number): V3 => [HC[0] + Math.sin(az) * Math.sin(el) * r, HC[1] + Math.cos(el) * r, HC[2] + Math.cos(az) * Math.sin(el) * r];
  // [share of the way up from the rim, off his head, which part]
  const prof: [number, number, number][] = kind === "beanie" ? [[0, -0.0042, 0], [0, 0.0083, 0], [0.0012, 0.0085, 2], [0.03, 0.0125, 2], [0.2, 0.0135, 2], [0.255, 0.0115, 2], [0.262, 0.0065, 1]] : [[0, -0.0042, 0], [0, 0.006, 0], [0.0012, 0.0062, 1], [0.03, 0.0082, 1]];
  const from = prof.at(-1)![0];
  for (let e = 1; e <= E; e++) prof.push([lerp(from, 1, e / E), kind === "beanie" ? 0.0075 + 0.013 * smooth((e / E - 0.25) / 0.75) : 0.009, 1]);
  // (Every corner says where on him it is, as his other parts do: the paint works out from that how big a pixel is.)
  const edge = Array.from({ length: A + 1 }, (_, j) => downTo(sk, (j / A) * Math.PI * 2, rim(kind, (j / A) * Math.PI * 2)));
  const rows: V3[][] = prof.map(([t, off]) =>
    Array.from({ length: A + 1 }, (_, j) => {
      const az = (j / A) * Math.PI * 2;
      const e0 = edge[j]!;
      const el = e0 * (1 - t);
      // The front of a cap stands up.
      const up = kind === "beanie" || tied(kind) ? 0 : 0.0085 * smooth((Math.cos(az - turn) - 0.25) / 0.6) * Math.sin(clamp(t * 1.25) * Math.PI) ** 0.8;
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
  if (tied(kind)) {
    // Tied at the back: a knot, and two flat ends that hang down his neck.
    const c = new THREE.Color(hex);
    const own = [c.r, c.g, c.b, 0] as [number, number, number, number];
    const b = sk.spot(Math.PI, downTo(sk, Math.PI, 0.949), 0.019);
    const sides = level === 2 ? 4 : 6;
    tube(g, [[b[0] - 0.011, b[1], b[2]], [b[0], b[1] - 0.001, b[2] - 0.004], [b[0] + 0.011, b[1], b[2]]], () => 0.0095, sides, [0, 235, 128, KIND.gear], own);
    if (kind === "bandana") {
      // The third corner of the cloth, loose over his neck, and two short ends.
      const M = level === 2 ? 2 : 4;
      const N = level === 2 ? 4 : 8;
      const y0 = rim(kind, Math.PI) + 0.012;
      for (const face of [1, -1]) {
        const at = g.size;
        for (let m = 0; m <= M; m++)
          for (let n = 0; n <= N; n++) {
            const t = m / M;
            const az = Math.PI + ((n / N) * 2 - 1) * 0.86 * (1 - 0.93 * t);
            const el = downTo(sk, az, y0);
            const r = out(az, el, 0.0095) * Math.sin(el) + 0.007 * t + face * 0.0008;
            const p: V3 = [HC[0] + Math.sin(az) * r, y0 - 0.074 * t, HC[2] + Math.cos(az) * r];
            g.add(...p, Math.sin(az) * face, 0.1 * face, Math.cos(az) * face, n / N, 0.5, HEAD, ONE, 0, face > 0 ? 235 : 120, 0, 0, KINDS.hat, ...p, 1);
          }
        for (let m = 0; m < M; m++)
          for (let n = 0; n < N; n++) {
            const [a, b2] = [at + m * (N + 1) + n, at + (m + 1) * (N + 1) + n];
            if (face > 0) g.ix.push(a, b2, b2 + 1, a, b2 + 1, a + 1);
            else g.ix.push(a, b2 + 1, b2, a, a + 1, b2 + 1);
          }
      }
      for (const sd of [-1, 1]) tube(g, [[sd * 0.006, b[1] - 0.002, b[2] - 0.004], [sd * 0.024, b[1] - 0.006, b[2] - 0.012], [sd * 0.042, b[1] - 0.02, b[2] - 0.012]], (u) => 0.0075 + 0.003 * u, sides, [0, 235, 128, KIND.gear], own, { flat: 0.35 });
      return;
    }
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
        const el = downTo(sk, az, rim(kind, az) + 0.005);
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
        const root = place(az, downTo(sk, az, y0), out(az, downTo(sk, az, y0), 0.003));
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
  const low = downTo(sk, Math.PI / 2, 0.94);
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
/** A shoe drawn in round his ankle from a height up: to how much of it, over how far. */
const slimAbove = (p: Part, from: number, to = 0.6, over = 0.035, leg = false): Part => {
  const pos = p.pos.slice();
  for (let i = 0; i < p.v; i++) {
    const y = p.rest[i * 3 + 1]!;
    if (y <= from) continue;
    const k = lerp(1, to, smooth((y - from) / over));
    const side = Math.sign(p.rest[i * 3]!);
    // (`leg`: round the middle of his leg at that height, which leans, and not the shoe's own.)
    const t = leg ? smooth((y - from) / over) : 0;
    const up = clamp((y - 0.042) / 0.26);
    const [cx, cz] = [side * lerp(0.1105, lerp(0.1105, 0.0799, up), t), lerp(-0.004, lerp(0.0054, 0.0168, up), t)];
    pos[i * 3] = cx + (pos[i * 3]! - side * 0.1105) * k;
    pos[i * 3 + 2] = cz + (pos[i * 3 + 2]! + 0.004) * k;
  }
  return { ...p, pos };
};
/** Glasses: thick frames that sit on his own nose and ears. */
function glasses(g: Pile, sk: Skull, kind: string, hex: string, level: Level, /** Pushed up over his forehead: his eyes are seen. */ up = false) {
  const c = new THREE.Color(hex);
  const frame = [c.r, c.g, c.b, 0] as [number, number, number, number];
  const at = (az: number, h0: number, off: number): V3 => {
    // (Up: the front lies where his hair begins, the arms still come down to his ears.)
    const k = up ? 1 - smooth((Math.abs(az) - 0.8) / 0.8) : 0, h = h0 + 0.056 * k;
    const r = (up ? Math.max(sk.clear(az, h - 0.012, h + 0.006), sk.clear(az, 0.931, 0.962) * (1 - k)) + 0.011 * k : Math.max(sk.clear(az, 0.931, 0.962), Math.abs(az) < 0.75 ? 0.0635 : 0)) + off;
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
/** Long hair behind him folds up inside a hood: the ends of it came out through the cloth. */
const inHood = (hat?: (sk: Skull) => (x: number, y: number, z: number) => V3) => (sk: Skull) => {
  const under = hat?.(sk);
  return (x: number, y: number, z: number): V3 => {
    const p: V3 = under ? under(x, y, z) : [x, y, z];
    return p[1] < 0.85 && p[2] < -0.02 ? [p[0], 0.85 + (p[1] - 0.85) * 0.25, p[2]] : p;
  };
};
/** Hair under a hat lies flat on his head and comes out below it, whatever style it is. */
/** A cap, in the new look: it sits a little farther off his head, and hair goes in by where it lies under the cloth, not by how high it is. */
const snug = (kind: string) => arcadeOn() && (kind === "cap" || kind === "capback");
const tuckUnder = (kind: string) => (sk: Skull) => {
  // (A brim that goes all the way round has hair near its edge everywhere: there it stays flat until well below it.)
  const past = kind === "bucket" || tied(kind) ? 0.16 : snug(kind) ? 0.06 : null;
  const edge = past !== null ? Array.from({ length: 48 }, (_, i) => downTo(sk, (i / 48) * Math.PI * 2, rim(kind, (i / 48) * Math.PI * 2)) + past) : null;
  // (In the new look nothing sticks out over his forehead from under a hat: in front it lies flat.)
  const flat = arcadeOn() && (kind === "cap" || kind === "capback" || kind === "beanie" || kind === "bucket");
  return (x: number, y: number, z: number): V3 => {
    const d = [x - HC[0], y - HC[1], z - HC[2]] as const;
    const r = Math.hypot(...d);
    if (r < 1e-6) return [x, y, z];
    const az = Math.atan2(d[0], d[2]);
    const el = Math.acos(clamp(d[1] / r, -1, 1));
    const below = edge ? Math.max(0, el - edge[((Math.round((az / (Math.PI * 2)) * 48) % 48) + 48) % 48]!) * r * 0.7 : Math.max(0, rim(kind, az) - 0.002 - y) * 1.15;
    const most = sk.at(az, el) + 0.0028 + below * (flat && d[1] > -0.02 ? 1 - smooth((Math.cos(az) - 0.25) / 0.35) : 1);
    if (r <= most) return [x, y, z];
    const k = most / r;
    return [HC[0] + d[0] * k, HC[1] + d[1] * k, HC[2] + d[2] * k];
  };
};

// ── the paint ───────────────────────────────────────────────────────────────

const KINDS = { top: 30, low: 31, hat: 32, tee: 33, shorts: 34, chain: 35, runner: 36, hightop: 37, tank: 38, jeans: 39, jacket: 40, vest: 41, sock: 42, longs: 43, boots: 44, bag: 45, ltee: 46, polo: 47, zipped: 48, puffer: 49, track: 50, cargo: 51, slides: 52, court: 53 } as const;
const HEAD_GLSL = `
uniform vec3 printC; uniform int numX; uniform vec3 bagC, longA, longB, topA, topB, lowA, lowB, hatA, hatB, chainC; uniform float printOn; uniform int topP;
/**
 * An edge a pixel soft, from the size of a pixel on him (inkPx, worked out once): asking for it anew at every edge, inside a branch, makes
 * some computers prepare all the clothes there are as one piece, for ten seconds. soft: a distance in other units, so many to a height.
 */
float soft( float d, float unit ) { float w = max( inkPx * unit * 0.75, 1e-5 ); return 1.0 - smoothstep( - w, w, d ); }
float ca( float d ) { return soft( d, 1.0 ); }
/** His number: a place on the front half or the back half of its picture. */
vec3 numberAt( vec2 uv, bool front, float wide ) { float px = float( textureSize( kitT, 0 ).y ); vec3 t = textureLod( kitT, vec2( uv.x * 0.5 + ( front ? 0.0 : 0.5 ), uv.y ), max( 0.0, log2( max( inkPx * px / wide, 1e-4 ) ) ) ).rgb; 
  // (His number in two colors: the third one takes some of it. topA is the cloth it stands on: that stays.)
  float k = numX == 1 ? smoothstep( 0.30, 0.72, 1.0 - uv.y ) : numX == 2 ? step( uv.y, 0.5 ) : numX == 3 ? step( 0.5, fract( uv.y * 9.0 ) ) : numX == 4 ? step( 0.0, uv.x + uv.y - 1.0 ) : 0.0;
  return mix( t, printC, k * smoothstep( 0.02, 0.10, distance( t, topA ) ) ); }
/** Knitted cuffs and hems: soft ribs, gone before they could shimmer (fine: how many of them go into one height there). */
float ribs( float a, float fine ) { float w = inkPx * fine; return mix( mix( 0.80, 1.06, smoothstep( -0.35, 0.5, sin( a ) ) ), 0.95, smoothstep( 0.7, 1.8, w ) ); }
/**
 * Prints and patterns (art.ts), for every garment there is: a pattern all over it, then a drawing on his chest or his back. One picture for
 * everybody, asked for at most twice a point, at a size worked out from inkPx: no more versions of this paint, and nothing for it to unroll.
 * clothX, L, H, S: the pattern of his top, his legs, his hat and his shoes (cell, how big, 1 = laid on him once, 2 = only side by side, and where its
 * middle is), or a form it works out itself (-2, which one, and two heights). clothF, clothK: the drawings (cell, how wide, where its middle is).
 */
uniform sampler2D clothT; uniform vec4 clothX, clothL, clothH, clothS, clothF, clothK, clothB; uniform mat3 clothXC, clothLC, clothHC, clothSC; uniform vec3 printD, printL;
vec3 layers( vec3 col, float cell, vec2 p, float wide, mat3 ink ) {
  float per = inkPx * 128.0 / wide; vec3 t = textureLod( clothT, ( vec2( mod( cell, ${ART_COLS}.0 ), floor( cell / ${ART_COLS}.0 ) ) + p ) / vec2( ${ART_COLS}.0, 10.0 ), clamp( log2( max( per, 1e-4 ) ), 0.0, 3.0 ) ).rgb;
  float e = clamp( per * 0.045, 0.012, 0.45 ); vec3 m = smoothstep( 0.5 - e, 0.5 + e, t );
  return mix( mix( mix( col, ink[ 0 ], m.x ), ink[ 1 ], m.y ), ink[ 2 ], m.z );
}
/** The forms without a drawing. ax: how far from his middle. */
float form( int f, vec3 r, float ax, vec4 X ) {
  if ( f == 0 ) return smoothstep( X.z, X.z + X.w, r.y );
  float z = abs( r.z - 0.006 ), side = step( 0.022, ax - mix( 0.110, 0.080, clamp( ( r.y - 0.10 ) / 0.42, 0.0, 1.0 ) ) );
  float d = f == 1 ? - r.x : f == 2 ? abs( fract( r.y / 0.094 ) - 0.5 ) * 0.094 - 0.0235 : f == 3 ? abs( z - 0.0165 ) - 0.0062 : f == 4 ? z - 0.036 : f == 5 ? abs( r.y - 0.305 ) - 0.036
    : f == 6 ? 0.006 - r.z : f == 7 ? 0.062 - r.z + 0.25 * max( 0.0, r.y - 0.04 ) : f == 8 ? r.z + 0.008 - 0.35 * max( 0.0, r.y - 0.05 ) : f == 9 ? 0.113 - ax : r.y - 0.066 - 0.12 * max( 0.0, 0.05 - r.z );
  return ca( d ) * ( f == 3 || f == 4 ? side : 1.0 );
}
vec3 allOver( vec3 col, vec3 r, float ax, vec4 X, mat3 ink ) {
  if ( USE_FORM && X.x < -1.5 ) return mix( col, ink[ 0 ], form( int( X.y ), r, ax, X ) );
  if ( ! USE_TILE || X.x < 0.0 ) return col;
  vec2 p = vec2( r.z > -0.004 ? r.x : 0.7 - r.x, X.w - r.y ) / X.y; vec2 q = ( fract( p ) * 112.0 + 8.0 ) / 128.0;
  if ( X.z > 1.5 ) p = vec2( ( fract( p.x ) * 116.0 + 6.0 ) / 128.0, clamp( p.y + 0.5, 0.01, 0.985 ) ); else p = X.z > 0.5 ? clamp( p + 0.5, 0.01, 0.99 ) : q;
  return layers( col, X.x, p, X.y, ink );
}
${TOP_GLSL}`;
/** Which clothes are what, for the part that is worked out once for all of them. */
const isKind = (...k: (keyof typeof KINDS)[]) => k.map((x) => `kind == ${KINDS[x]}`).join(" || ");
/**
 * First, once for whatever this is: its plain color, the pattern on it and the drawing (art.ts). Asked for in every piece of clothing by itself
 * the graphics driver writes all of it out again each time, and the first open took ten seconds in place of four.
 */
const BODY_GLSL = `else if ( kind >= ${Math.min(...Object.values(KINDS))} && kind <= ${Math.max(...Object.values(KINDS))} ) {
  vec3 pr = vR.xyz; float pax = ax; vec4 pX = vec4( -1.0 ), pF = vec4( -1.0 ); mat3 pI = clothXC; vec2 pp = vec2( 0.0 ); col = topA;
  if ( ${isKind("top", "tee", "tank", "jacket", "vest", "ltee", "polo", "zipped", "puffer")} ) {
    if ( kind == ${KINDS.jacket} ) col = mix( topA, topB, step( 0.128, ax ) * ca( 0.012 - dot( vec3( ax, pr.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) ) ) );
    else if ( kind != ${KINDS.vest} && kind != ${KINDS.puffer} ) col = mix( topA, topB, topMark( pr ) );
    bool front = pr.z > -0.004; pX = clothX; if ( ax < 0.126 ) { if ( front ) pF = clothF; else pF = clothK; } pp = vec2( front ? pr.x : - pr.x, pF.w - pr.y );
  } else if ( ${isKind("low", "shorts", "jeans", "longs", "track", "cargo")} ) { col = lowA; pX = clothL; pI = clothLC; }
  else if ( ${isKind("runner", "hightop", "boots", "slides", "court")} ) { col = shoeC; pX = clothS; pI = clothSC; pr = pX.x < -1.5 ? vec3( 1.0, vR.y, vR.z ) : vec3( vR.z, vR.y, 1.0 ); }
  else if ( kind == ${KINDS.hat} ) { col = hatA; if ( vR.w > 0.5 && vR.w < 1.5 ) { pX = clothH; pI = clothHC; if ( pr.z * clothB.z > 0.0 ) pF = clothB; } pp = vec2( pr.x * clothB.z, clothB.w - pr.y ); }
  if ( USE_PATTERN && ( pX.x > -0.5 || pX.x < -1.5 ) ) col = allOver( col, pr, pax, pX, pI );
  if ( USE_DRAWING && pF.x > -0.5 ) { pp = pp / pF.y + 0.5; if ( pp.x > 0.01 && pp.x < 0.99 && pp.y > 0.01 && pp.y < 0.99 ) col = layers( col, pF.x, pp, pF.y, mat3( printC, printD, printL ) ); }
  if ( USE_NUMBER && printOn > 0.5 && ax < 0.12 && kind != ${KINDS.top} && ( ${isKind("tee", "tank", "jacket", "vest", "ltee", "polo", "puffer")} ) ) {
    // His number: front and back on a shirt; on what opens in front big across the back, and half as big on his chest beside the zip.
    bool front = pr.z > -0.004, coat = ${isKind("jacket", "vest", "polo", "puffer")}; float wide = front && coat ? 0.195 : 0.30;
    vec2 uv = front && coat ? ( pr.xy - vec2( 0.058, 0.735 ) ) / 0.195 + 0.5 : vec2( ( front ? pr.x : - pr.x ) / 0.30 + 0.5, ( pr.y - 0.575 ) / 0.30 );
    if ( uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ) { vec3 t = numberAt( uv, front, wide ); col = mix( col, t, smoothstep( 0.02, 0.10, distance( t, topA ) ) ); }
  }
  // What each piece adds, as numbers only: up to six cloths one over the other, each with how far its edge is (inside is below 0; 9.0: not there).
  // The edges, the knitted ribs and what is under a collar are drawn once, at the end, for all of them: written out in every piece, the driver
  // took about a second longer to get the paint ready.
  vec3 r = vR.xyz, c0 = col, c1 = topB, c2 = topB, c3 = topB, c4 = accentC, c5 = accentC * 0.22, cY = topB, cZ = topA * 0.42;
  float d0 = 9.0, d1 = 9.0, d2 = 9.0, d3 = 9.0, d4 = 9.0, d5 = 9.0, wY = 0.0, wZ = 0.0, ra = 0.0, rf = 0.0, rib2 = 1.0, ribY = 0.0, deep = 0.62, yLow = 0.4;
  if ( ${isKind("top", "tee", "tank", "jacket", "vest", "ltee", "polo", "zipped", "puffer")} ) {
    // al: along his shoulder, to a short sleeve's end. wr: along his forearm, to the cuff.
    float al = dot( vec3( ax, r.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) ), wr = downArm( r ); bool arm = ax > 0.2, hem = ! arm && r.y < 0.60, neck = r.y > 0.80 && ax < 0.13;
    vec3 o = vec3( ax, r.yz ) - vec3( 0.29351, 0.62271, 0.12442 ); float round1 = atan( r.x, r.z );
    if ( arm ) { ra = atan( o.z, o.x + o.y ) * 22.0; rf = 720.0; } else if ( hem ) { ra = round1 * 46.0; rf = 560.0; } else { ra = round1 * 40.0; rf = 620.0; }
    wZ = 1.0; rough = 0.84;
    if ( ${isKind("vest", "puffer")} ) {
      // A little shine, dark seams between the rolls, the zip and the inside of the collar in the second color.
      if ( ! arm ) { float s = abs( fract( ( r.y - 0.540 ) / 0.060 + 0.5 ) - 0.5 ) * 0.060; col *= mix( 0.62, 1.0, smoothstep( 0.0, 0.010, s + step( 0.5, vK.y ) ) ); if ( r.z > 0.02 ) d1 = ax - 0.0036; }
      else if ( kind == ${KINDS.puffer} ) d2 = - ( wr + 0.0225 );
      cZ = topB * 0.8; rough = 0.42;
    } else if ( kind == ${KINDS.top} ) {
      if ( ! arm && r.y > 0.55 && r.y < 0.72 && r.z > 0.02 ) { c0 = col * 0.66; d0 = abs( max( ax - 0.074 + 0.55 * max( r.y - 0.612, 0.0 ), abs( r.y - 0.6250 ) - 0.0390 ) + 0.0014 ) - 0.0016; }
      if ( arm ) d2 = - ( wr + 0.0305 ); else if ( hem ) d2 = r.y - 0.5665;
      cY = mix( vec3( 0.93 ), topB, 0.15 ); yLow = 0.45; cZ = topB * 0.62; wY = neck ? 1.0 : 0.0; wZ = neck && r.z > -0.055 ? 1.0 : 0.0; rough = 0.86;
    } else if ( kind == ${KINDS.zipped} ) {
      // A hoodie left open: the shirt under it in the second color, the zip's two edges pale.
      c2 = topA * 0.72; if ( arm ) d2 = - ( wr + 0.0305 ); else if ( hem ) d2 = r.y - 0.5665;
      if ( ! arm && r.z > 0.02 && r.y < 0.835 ) { c3 = vec3( 0.78 ); d3 = abs( ax - 0.0230 - 0.045 * max( r.y - 0.560, 0.0 ) - 0.0034 ) - 0.0018; }
      wY = 1.0; cZ = topA * 0.5; wZ = neck && r.z > -0.055 ? 1.0 : 0.0; rough = 0.86;
    } else if ( kind == ${KINDS.jacket} ) {
      // A varsity jacket: sleeves in the second color, ribs in the first with two lines, his number across the back.
      if ( r.z > 0.02 && ax < 0.03 ) { c0 = col * 0.5; d0 = ax - 0.0014; if ( r.y > 0.585 && r.y < 0.815 ) d1 = length( vec2( ax, abs( fract( ( r.y - 0.575 ) / 0.05 ) - 0.5 ) * 0.05 ) ) - 0.0072; }
      c2 = cY = topA * 0.62; if ( arm ) { d2 = - ( wr + 0.0305 ); d3 = abs( abs( wr + 0.0125 ) - 0.0062 ) - 0.0026; } else if ( hem ) { d2 = r.y - 0.5665; d3 = abs( abs( r.y - 0.5490 ) - 0.0062 ) - 0.0026; }
      wY = ribY = 1.0; cZ = topA * 0.35; rough = arm ? 0.55 : 0.86;
    } else if ( kind == ${KINDS.tank} ) {
      // A tank top: the shirt's paint without its sleeves, and a line of the second color round every opening.
      vec3 pc = ( vec3( ax, r.yz ) - vec3( 0.16055, 0.79948, 0.01148 ) ) / vec3( 0.0640, 0.0980, 0.1200 ), nc = ( r - vec3( 0.0, 0.8820, 0.022 ) ) / vec3( 0.0600, 0.0760, 0.0740 );
      if ( r.y > 0.68 ) d1 = min( ( length( pc ) - 1.0 ) * 0.075, ( length( nc ) - 1.0 ) * 0.065 ) - 0.0075; rough = 0.82;
    } else {
      // Shirts: a short sleeve's end or a long one's cuff, and the collar.
      wY = 1.0; ribY = kind == ${KINDS.polo} ? 0.0 : 1.0;
      // (Nearer his middle than 0.164 that band is the shirt's side under his arm, no longer the sleeve: it was a torn white patch in the armpit.)
      if ( kind == ${KINDS.ltee} ) { if ( arm ) d2 = - ( wr + 0.0225 ); } else if ( ax > 0.1385 && al < 0.120 ) d1 = max( ( kind == ${KINDS.polo} ? 0.0985 : 0.1005 ) - al, 0.1640 - ax );
      if ( kind == ${KINDS.polo} ) { rough = 0.80; if ( r.z > 0.02 && r.y > 0.738 && ax < 0.02 ) { c0 = col * 0.58; d0 = abs( ax - 0.0105 ) - 0.0008; d3 = length( vec2( ax, min( min( abs( r.y - 0.752 ), abs( r.y - 0.780 ) ), abs( r.y - 0.806 ) ) ) ) - 0.0056; } }
    }
  } else if ( ${isKind("low", "shorts", "jeans", "longs", "track", "cargo")} ) {
    // out1: how far out on his leg. The side of it is where stripes and seams are.
    float mid = kind == ${KINDS.shorts} ? mix( 0.095, 0.080, clamp( ( r.y - 0.32 ) / 0.20, 0.0, 1.0 ) ) : mix( 0.110, 0.082, clamp( ( r.y - 0.10 ) / 0.42, 0.0, 1.0 ) ), out1 = ax - mid, seam = abs( r.z - 0.006 );
    c1 = lowB; cZ = lowA * 0.42; rough = 0.84;
    if ( kind == ${KINDS.shorts} ) { d1 = min( out1 > 0.025 ? seam - 0.0150 : 9.0, r.y - 0.3320 ); wZ = 1.0; rough = 0.78; }
    else if ( kind == ${KINDS.longs} ) { d1 = min( r.y - 0.2660, abs( r.y - 0.2760 ) - 0.0028 ); wZ = 1.0; rough = 0.82; }
    else if ( kind == ${KINDS.track} ) { if ( out1 > 0.02 && r.y < 0.60 ) d1 = abs( seam - 0.0088 ) - 0.0044; rough = 0.60; }
    else if ( kind == ${KINDS.cargo} ) { if ( ax > 0.128 ) d1 = max( abs( r.y - 0.4360 ) - 0.0125, abs( r.z - 0.0120 ) - 0.0405 ); rough = 0.88; deep = 0.60; }
    else if ( kind == ${KINDS.low} ) { if ( out1 > 0.02 && r.y < 0.62 ) d1 = seam - 0.0135; c2 = lowB; d2 = r.y - 0.1465; ra = atan( r.z - 0.008, out1 ) * 20.0; rf = 640.0; }
    else {
      // Denim: worn lighter down the front of the leg, a seam down the side, a turned-up hem that shows its pale inside.
      float worn = smoothstep( 0.02, 0.06, r.z ) * exp( - pow( out1 / 0.034, 2.0 ) ) * smoothstep( 0.16, 0.30, r.y ) * ( 1.0 - smoothstep( 0.44, 0.54, r.y ) );
      col = mix( col, col * 1.5 + 0.05, worn * 0.6 ); if ( out1 > 0.02 ) { c1 = mix( col, lowB, 0.85 ); d1 = seam - 0.0016; } c3 = lowA * 0.4 + 0.42; d3 = r.y - 0.1525; rough = 0.9; deep = 0.60;
    }
  } else if ( ${isKind("runner", "hightop", "boots", "court")} ) {
    // Shoes: marks on the side and the heel, a toe, laces, the sole, a line on it, the dark inside his ankle.
    float x = ax - 0.113, y = r.y, z = r.z, hole = length( vec2( x, z + 0.005 ) ) - 0.0400, turnUp = smoothstep( 0.10, 0.15, z ), at = 0.0, per = 78.0, gap1 = 0.27; bool side = abs( x ) > 0.014, laced = abs( x ) < 0.0160 && y > 0.060 && z > 0.014 && z < 0.096;
    c1 = c3 = soleC; c2 = soleC; rib2 = 0.0;
    if ( kind == ${KINDS.boots} ) {
      if ( z < 0.092 && y < 0.10 ) { c0 = col * 0.70; d0 = abs( length( vec2( x * 1.1, z - 0.098 ) ) - 0.047 ) - 0.0013; } c1 = c2 = accentC; d1 = min( 0.1530 - y, y > 0.045 ? z + 0.040 : 9.0 );
      if ( side ) { c4 = col * 0.45; d4 = min( length( vec2( z - 0.008, max( 0.0, abs( y - 0.072 ) - 0.012 ) ) ), length( vec2( z - 0.030, max( 0.0, abs( y - 0.072 ) - 0.012 ) ) ) ) - 0.0042; }
      laced = abs( x ) < 0.0170 && y > 0.072 && y < 0.152 && z > 0.014; at = y - 0.6 * z; per = 62.0; gap1 = 0.24; d3 = y - 0.0385 - 0.008 * turnUp; if ( y > 0.160 ) d5 = hole; rough = 0.62;
    } else if ( kind == ${KINDS.court} ) {
      c0 = accentC; d0 = min( y > 0.04 ? z + 0.030 : 9.0, side ? min( min( length( vec2( z + 0.004, y - 0.058 ) ), length( vec2( z - 0.020, y - 0.070 ) ) ), length( vec2( z - 0.044, y - 0.058 ) ) ) - 0.0078 : 9.0 ); c1 = mix( shoeC, soleC, 0.5 ); d1 = 0.100 - z;
      laced = laced && y > 0.062 && z < 0.094; at = z; per = 76.0; d3 = y - 0.0350 - 0.010 * turnUp; d4 = min( y - 0.0105, abs( y - 0.0265 ) - 0.0022 ); if ( y > 0.098 ) d5 = hole + 0.0005; rough = y < 0.034 ? 0.55 : 0.36;
    } else {
      bool high = kind == ${KINDS.hightop}; float badge = length( vec2( z + 0.002, y - 0.112 ) ); c0 = accentC;
      // Ours: a small sun on a high one (a dot and six round it), a drop on a runner.
      if ( high ) { float a = mod( atan( y - 0.112, z + 0.002 ), 1.0472 ) - 0.5236, sun = min( badge - 0.0072, length( badge * vec2( cos( a ), sin( a ) ) - vec2( 0.0165, 0.0 ) ) - 0.0042 ); d0 = min( side ? sun : 9.0, y > 0.04 ? z + 0.036 : 9.0 ); d1 = 9.0; }
      else { vec2 q = vec2( z - 0.012, y - 0.060 ); float drop = q.y < 0.0 ? length( q ) - 0.0150 : max( abs( q.x ) * 0.87 + q.y * 0.50 - 0.0130, q.y - 0.030 ); d0 = min( side ? drop : 9.0, y > 0.05 ? z + 0.034 : 9.0 ); }
      at = high ? y - 0.6 * z : z; d3 = y - ( high ? 0.0325 : 0.0425 ) - 0.010 * turnUp; d4 = y - ( high ? 0.0085 : 0.0135 ); if ( y > ( high ? 0.158 : 0.084 ) ) d5 = hole; rough = y < 0.036 ? 0.55 : 0.38;
    }
    // (Between two laces it is the shoe, darker.)
    if ( laced ) { d2 = ( abs( fract( at * per ) - 0.5 ) - gap1 ) / per; col = shoeC * 0.55; d0 = d1 = 9.0; }
  } else if ( kind == ${KINDS.slides} ) {
    // (The sock is what stands out furthest there: the same round shapes it was made of, so its edge is a clean line and not the corners'.)
    vec3 q1 = vec3( ax - 0.113, r.yz ), k = ( q1 - vec3( 0.0, 0.048, 0.088 ) ) / vec3( 0.0365, 0.023, 0.054 ); float foot = ( length( k ) - 1.0 ) * 0.029;
    k = abs( q1 - vec3( 0.0, 0.050, 0.005 ) ) - vec3( 0.011, 0.001, 0.034 ); foot = min( foot, length( max( k, 0.0 ) ) - 0.022 ); foot = min( foot, length( q1 - vec3( -0.002, clamp( r.y, 0.060, 0.128 ), -0.009 ) ) - 0.0325 ) - 0.0035;
    k = abs( q1 - vec3( 0.0, 0.017, 0.040 ) ) - vec3( 0.032, 0.002, 0.093 ); float sole = min( length( max( k, 0.0 ) ) + min( max( k.x, max( k.y, k.z ) ), 0.0 ) - 0.015, ( length( ( q1 - vec3( 0.0, 0.030, 0.118 ) ) / vec3( 0.044, 0.019, 0.027 ) ) - 1.0 ) * 0.022 );
    float band = max( ( length( ( q1 - vec3( 0.0, 0.044, 0.066 ) ) / vec3( 0.049, 0.040, 0.042 ) ) - 1.0 ) * 0.042, abs( r.z - 0.062 ) - 0.031 ) - 0.0016;
    vec2 q = vec2( ax - 0.113, r.z - 0.058 ); c0 = accentC; d0 = q.y < 0.0 ? length( q ) - 0.0135 : max( abs( q.x ) * 0.87 + q.y * 0.50 - 0.0117, q.y - 0.027 ); c1 = soleC; d1 = r.y - 0.0310; c3 = longA; if ( r.y > 0.030 ) d3 = foot - min( sole, band ); rough = d3 < 0.0 ? 0.85 : 0.5;
  } else if ( kind == ${KINDS.bag} ) {
    float b = smoothstep( 0.4, 0.6, vK.y ); col = bagC * mix( 0.72, 1.0, b ); c1 = mix( col, bagC * 0.5 + 0.22, b ); d1 = abs( r.y - 0.664 ) - 0.0018; rough = 0.7;
  } else if ( kind == ${KINDS.sock} ) { col = longA; c1 = longB; d1 = abs( abs( r.y - vK.y * 0.3 + 0.030 ) - 0.0085 ) - 0.0048; rough = 0.85; }
  else if ( kind == ${KINDS.chain} ) { col = chainC * mix( 0.72, 1.25, smoothstep( -0.4, 0.8, sin( ( r.y + ax * 0.35 - r.z * 0.4 ) * 620.0 ) ) ); rough = 0.28; rimK = 1.6; deep = 0.7; }
  else if ( kind == ${KINDS.hat} ) {
    float a = vMapUv.x * 6.28318, v = vMapUv.y; c1 = c2 = c4 = hatB; deep = 0.6; rough = 0.85;
    if ( vR.w < 0.5 ) { col = ( abs( hatSeam ) > 0.5 ? hatA : hatB ) * 0.3; rimK = 0.0; }
    else if ( vR.w > 2.5 ) { col = hatSeam < -0.5 ? hatA : hatB; c0 = col * 0.84; if ( v > 0.1 ) d0 = ( abs( fract( v * 4.0 ) - 0.5 ) - 0.05 ) / 60.0; }
    else if ( vR.w > 1.5 ) { d2 = -9.0; ra = a * 34.0; rf = 500.0; }
    else if ( hatSeam == -3.0 ) d1 = min( v - 0.030, length( vec2( ( fract( vMapUv.x * 26.0 ) - 0.5 ) * 0.17, v - 0.115 ) ) - 0.034 ) / 7.0;
    else if ( hatSeam == -2.0 ) d1 = min( ( abs( fract( vMapUv.x * 2.0 + 0.5 ) - 0.5 ) - 0.012 ) / 3.5, ( v - 0.055 ) / 7.0 );
    else if ( hatSeam == -1.0 ) { if ( clothB.x < 0.0 ) d1 = ( abs( v - 0.20 ) - 0.085 ) / 7.0; }
    else if ( hatSeam == 1.0 ) {
      c0 = col * 0.72; d0 = ( abs( fract( vMapUv.x * 6.0 + 0.5 ) - 0.5 ) * ( 1.02 - v ) - 0.012 ) / 10.0; if ( v > 0.955 ) d1 = -9.0;
      // The gap over the strap, across from the brim: what tells a cap worn backwards from a beanie.
      float d = abs( fract( vMapUv.x ) - 0.5 ) * 6.28318, gap = length( vec2( d / 0.46, v / 0.36 ) ) - 1.0; rib2 = 0.0;
      c2 = hatA * 0.62; d2 = ( gap - 0.13 ) / 24.0; c3 = hairC * 0.75; d3 = gap / 24.0; if ( d < 0.62 ) d4 = ( v - 0.105 ) / 7.0;
    } else { c2 = col * 0.98; d2 = -9.0; ra = a * 28.0; rf = 1000.0; }
  }
  float edge = max( inkPx * 0.75, 1e-7 ), rib = ribs( ra, rf ); vec4 m = 1.0 - smoothstep( - edge, edge, vec4( d0, d1, d2, d3 ) ); vec2 m2 = 1.0 - smoothstep( - edge, edge, vec2( d4, d5 ) );
  col = mix( mix( mix( mix( col, c0, m.x ), c1, m.y ), c2 * mix( 1.0, rib, rib2 ), m.z ), c3, m.w ); col = mix( mix( col, c4, m2.x ), c5, m2.y );
  col = mix( col, cY * mix( 1.0, rib, ribY ), wY * smoothstep( yLow, 0.6, vK.y ) ); col = mix( col, cZ, wZ * smoothstep( 0.4, 0.6, vK.z ) ); col *= mix( deep, 1.0, vK.x );
}`;
const hexOf = (v: string | undefined, plain: string) => (/^#[0-9a-f]{6}$/i.test(v ?? "") ? v! : plain);
const color = (v: string | undefined, plain: string) => new THREE.Color(hexOf(v, plain));

/** The sheet of drawings: one small picture for everybody, asked for the first time somebody's clothes have one. */
let sheet: THREE.Texture | null = null;
let blank: THREE.DataTexture | null = null;
let sheetReady: Promise<void> = Promise.resolve();
/** For pictures: the drawings are there when this is done. */
export const loadPrints = (): Promise<void> => (clothSheet(), sheetReady);
function noSheet(): THREE.DataTexture {
  if (!blank) (blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)).needsUpdate = true;
  return blank;
}
function clothSheet(): THREE.Texture {
  if (sheet) return sheet;
  if (!CLOTH_FILE || typeof Image === "undefined" || typeof document === "undefined") return noSheet();
  // (Plain cloth until it is there: one black point says that nothing is printed.)
  const t = (sheet = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); // (not a clone of the blank: a clone shares its picture, and the blank would get this one too)
  t.needsUpdate = true;
  const im = new Image();
  im.src = `/rebuild-data/arcade/${CLOTH_FILE}`;
  sheetReady = im
    .decode()
    .then(() => {
      t.dispose();
      Object.assign(t, { isDataTexture: false, image: im, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, flipY: false, colorSpace: THREE.NoColorSpace });
      t.needsUpdate = true;
    })
    .catch(() => void (sheet = null));
  return t;
}
/** Where a pattern that starts at the hem has its middle, by what he has on his legs. */
const HEM: Record<string, number> = { shorts: 0.49, longs: 0.425, jeans: 0.32, joggers: 0.315, track: 0.31, cargo: 0.31 };
/** How high the middle of a drawing on a hat is. */
const HAT_FRONT: Record<string, number> = { cap: 1.02, capback: 1.0, beanie: 1.027, bucket: 1.02, wrap: 1.012, bandana: 1.012 };
const OFF = () => new THREE.Vector4(-1, 1, 0, 0);
/** Everything the paint has to know about what is printed on him. */
function printed(gear: GearPick) {
  const [a, b] = [color(gear["clTopA"], "#2b2f38"), color(gear["clTopB"], "#e8e4da")];
  const c = color(gear["clPrintC"], hexOf(gear["clTopB"], "#e8e4da"));
  const light = (x: THREE.Color) => x.r * 0.3 + x.g * 0.59 + x.b * 0.11;
  const all = (id: string | undefined, a1: THREE.Color, b1: THREE.Color, mid: number, fade: [number, number], k = 1, c1 = c) => {
    const how = TILE[id ?? ""];
    const ink = new THREE.Matrix3();
    const put = (n: number, q: THREE.Color) => ink.elements.splice(n * 3, 3, q.r, q.g, q.b);
    const f = FORM[id ?? ""];
    if (f !== undefined) return put(0, f >= 7 ? c1 : b1), [new THREE.Vector4(-2, f, ...fade), ink] as const;
    if (!how) return [OFF(), ink] as const;
    const dark = light(a1) > 0.03;
    const of = (x: string) =>
      x === "a-" ? (dark ? a1.clone().multiplyScalar(0.32) : a1.clone().lerp(new THREE.Color("#ffffff"), 0.06))
      : x === "m" ? a1.clone().lerp(b1, 0.45)
      : x === "p" ? a1.clone().lerp(new THREE.Color("#ffffff"), 0.72)
      : x === "p-" ? a1.clone().lerp(new THREE.Color("#ffffff"), 0.34)
      : x === "d" ? new THREE.Color("#1b1e26")
      : x === "c" ? c1 : x === "a" ? a1 : b1;
    how.ink.forEach((x, i) => put(i, of(x)));
    return [new THREE.Vector4(cellOf(id), how.size * k, id === "dye" ? 1 : id === "blaze" ? 2 : 0, mid), ink] as const;
  };
  const low = gear["clLow"] ?? "";
  const [x, xc] = all(gear["clTopX"], a, b, 0.7, [0.60, 0.17]);
  const [l, lc] = all(gear["clLowX"], color(gear["clLowA"], "#23262e"), color(gear["clLowB"], "#e8e4da"), gear["clLowX"] === "blaze" ? HEM[low] ?? 0.4 : 0.4, low === "shorts" ? [0.34, 0.16] : [0.16, 0.34]);
  const [h, hc] = all(gear["clHatX"], color(gear["clHatA"], "#2b2f38"), color(gear["clHatB"], "#e8e4da"), 1, [0.97, 0.06], 0.42);
  const [s, sc] = all(gear["clShoeX"] === "checks" ? "dots" : gear["clShoeX"], color(gear["shoeC"], "#f4f4f2"), color(gear["trimC"], "#1d4ed8"), 0.06, [0.03, 0.08], 0.5, color(gear["clShoeC2"], "#e8702a"));
  const at = (id: string | undefined, wide: number, y: number) => (id ? new THREE.Vector4(cellOf(id), wide, 0, y) : OFF());
  const [f, k] = [at(gear["clFront"], 0.2, 0.728), gear["clTop"] === "hoodie" || gear["clTop"] === "zipped" ? at(gear["clBack"], 0.2, 0.662) : at(gear["clBack"], 0.23, 0.715)];
  // (On a cap worn backwards it is over his neck, where the brim isn't: no room there. Then it stands on the other side.)
  const badge = gear["clHatF"] && gear["clHat"] !== "phones" && gear["clHat"] !== "none" ? new THREE.Vector4(cellOf(gear["clHatF"]), 0.05, gear["clHat"] === "capback" ? -1 : 1, HAT_FRONT[gear["clHat"] ?? ""] ?? 1.0) : OFF();
  // The line round a drawing: dark, and on dark cloth it disappears into it.
  const second = Math.abs(light(b) - light(c)) < 0.02 && b.equals(c) ? new THREE.Color(light(c) > 0.6 ? "#8b92a3" : "#f4f4f2") : b;
  return {
    clothT: { value: x.x >= 0 || l.x >= 0 || f.x >= 0 || k.x >= 0 || h.x >= 0 || s.x >= 0 || badge.x >= 0 ? clothSheet() : noSheet() },
    clothX: { value: x }, clothL: { value: l }, clothF: { value: f }, clothK: { value: k }, clothH: { value: h }, clothS: { value: s }, clothB: { value: badge },
    clothXC: { value: xc }, clothLC: { value: lc }, clothHC: { value: hc }, clothSC: { value: sc },
    numX: { value: Math.max(0, NUMBERS.findIndex((n) => n.v === gear["clNumX"])) },
    // (A number in two colors shows two of them, also before a third one is picked.)
    printC: { value: (gear["clNumX"] ?? "solid") !== "solid" && showsNumber(gear) && b.equals(c) ? second : c }, printD: { value: second }, printL: { value: new THREE.Color("#14161b") },
  };
}

/**
 * The clothes' part of the player's paint. All of it takes a computer about as long to get ready as the rest of him, so a game only has what
 * somebody in it wears: every garment, pattern, drawing and number that nobody has on is cut out of the text before it is handed over. One text for
 * everybody on the floor, uniforms too: one version to build. Whoever makes men says first who they are: `dressGame` for a game, `withPaint` for
 * a stage. The closet shows him in his own first and gets everything ready behind him.
 */
type Paint = { key: string; head: string; body: string; gold?: boolean };
const HEAD_TEXT = `${HEAD_GLSL}\nuniform float hatSeam;`;
const texts = new Map<string, Paint>();
/** What an outfit needs of it, as words: k33 a garment, t2 a two-color pattern, h-1 a kind of hat, f3 a worked-out form, pattern, drawing, n1 a number, gold what is of gold. */
export function needsOf(gear: GearPick): string[] {
  const [top, low] = [gear["clTop"], gear["clLow"]];
  if (!top || !low) return [];
  const out = [`k${top === "hoodie" ? KINDS.top : KINDS[top as "tee"]}`, `k${low === "joggers" ? KINDS.low : KINDS[low as "jeans"]}`];
  const shoes = gear["clShoes"] ?? "plain";
  if (shoes !== "plain") out.push(`k${KINDS[shoes as "runner"]}`);
  if (gear["clGold"]) out.push("gold");
  const hat = gear["clHat"] ?? "none";
  if (hat !== "none" && hat !== "phones") out.push(`k${KINDS.hat}`, `h${hatSeamOf(gear)}`);
  if ((gear["clChain"] ?? "none") !== "none") out.push(`k${KINDS.chain}`);
  if (gear["clBag"] === "yes") out.push(`k${KINDS.bag}`);
  if (highSocks(gear)) out.push(`k${KINDS.sock}`);
  const mark = PATTERNS.indexOf((gear["clTopP"] ?? "plain") as Pattern);
  if (mark > 0) out.push(`t${mark}`);
  if (showsNumber(gear)) out.push(`n${Math.max(0, NUMBERS.findIndex((n) => n.v === gear["clNumX"]))}`);
  for (const k of ["clTopX", "clLowX", "clHatX", "clShoeX"]) {
    const id = gear[k];
    if (!id || id === "none") continue;
    if (FORM[id] !== undefined) out.push(`f${FORM[id]}`);
    else if (TILE[id]) out.push("pattern");
  }
  for (const k of ["clFront", "clBack", "clHatF"]) if (gear[k] && gear[k] !== "none") out.push("drawing");
  return out;
}
/** The text for that much of it; "all": everything there is. */
export function paintFor(needs: Iterable<string> | "all"): Paint {
  const all = needs === "all";
  const has = new Set(all ? [] : needs);
  const key = `street-17-${all ? "all" : [...has].sort().join(".")}`;
  const had = texts.get(key);
  if (had) return had;
  const on = (k: string) => all || has.has(k);
  const some = (c: string) => all || [...has].some((k) => k[0] === c && /\d/.test(k));
  const cut = (text: string) =>
    text
      .replace(/\bkind == (\d+)/g, (m, k: string) => (on(`k${k}`) ? m : "false"))
      .replace(/\btopP == (\d)/g, (m, k: string) => (on(`t${k}`) ? m : "false"))
      .replace(/\bnumX == (\d)/g, (m, k: string) => (on(`n${k}`) ? m : "false"))
      .replace(/\bhatSeam == (-?\d)\.0/g, (m, k: string) => (on(`h${k}`) ? m : "false"))
      .replace(/\bf == (\d+)/g, (m, k: string) => (on(`f${k}`) ? m : "false"))
      .replace(/\bUSE_PATTERN\b/g, String(on("pattern") || some("f")))
      .replace(/\bUSE_TILE\b/g, String(on("pattern")))
      .replace(/\bUSE_FORM\b/g, String(some("f")))
      .replace(/\bUSE_DRAWING\b/g, String(on("drawing")))
      .replace(/\bUSE_NUMBER\b/g, String(some("n")));
  const made = { key, head: cut(HEAD_TEXT), body: cut(BODY_GLSL), ...(all ? GOLD.on : has.has("gold")) ? { gold: true } : {} };
  texts.set(key, made);
  return made;
}
/** What the men being made now have between them. Null: nobody has said, and each has his own. */
let asked: { needs: ReadonlySet<string> | "all"; paint: Paint } | null = null;
const ask = (needs: Iterable<string> | "all") => {
  const set: ReadonlySet<string> | "all" = needs === "all" ? "all" : new Set(needs);
  return (asked = set !== "all" && !set.size ? null : { needs: set, paint: paintFor(set) });
};
/** (arcade.ts's side of it: what every man's paint has, dressed or not.) */
const seam: { paint?: (Paint & { uniforms: () => Record<string, THREE.IUniform> }) | undefined } = street as object;
/** Hands it to the men in uniform too, or takes it back. */
const share = () => void (seam.paint = asked ? { ...asked.paint, uniforms: () => paintOf({}) } : undefined);
/** The paint for this man: the one of everybody here, which grows if he has on what nobody had said. */
function paintOn(gear: GearPick): Paint {
  const mine = needsOf(gear);
  if (!asked) return paintFor(mine);
  const has = asked.needs;
  if (has === "all" || mine.every((k) => has.has(k))) return asked.paint;
  const { paint } = ask([...has, ...mine])!;
  share();
  return paint;
}
/** Makes men who are together on one stage: `who` is everything they wear, or "all" for the closet. */
export function withPaint<T>(who: readonly (Outfit | undefined)[] | "all", make: () => T): T {
  const [was, wasShared] = [asked, seam.paint];
  ask(who === "all" ? who : who.flatMap((o) => (o ? needsOf(gearOfOutfit(o)) : [])));
  share();
  try {
    return make();
  } finally {
    asked = was;
    seam.paint = wasShared;
  }
}
const showsNumber = (gear: GearPick) => gear["clNum"] === "yes" && gear["clTop"] !== "hoodie" && gear["clTop"] !== "zipped";
const highSocks = (gear: GearPick) => gear["sock"] === "high" && (gear["clLow"] === "shorts" || gear["clLow"] === "longs");
/** Which hat, for the paint. */
const hatSeamOf = (gear: GearPick): number => ({ beanie: 0, bucket: -1, wrap: -2, bandana: -3 })[gear["clHat"] ?? ""] ?? 1;
/** What one man's outfit puts into it. A man in uniform beside dressed ones has the text too and uses none of it. */
const paintOf = (gear: GearPick): Record<string, THREE.IUniform> => ({
  topA: { value: color(gear["clTopA"], "#2b2f38") },
  topB: { value: color(gear["clTopB"], "#e8e4da") },
  topP: { value: Math.max(0, PATTERNS.indexOf((gear["clTopP"] ?? "plain") as Pattern)) },
  lowA: { value: color(gear["clLowA"], "#23262e") },
  lowB: { value: color(gear["clLowB"], "#e8e4da") },
  hatA: { value: color(gear["clHatA"], "#2b2f38") },
  hatB: { value: color(gear["clHatB"], "#e8e4da") },
  chainC: { value: color(gear["clChain"] === "silver" ? "#c9d1dc" : "#e0a92e", "#e0a92e") },
  printOn: { value: showsNumber(gear) ? 1 : 0 },
  hatSeam: { value: hatSeamOf(gear) },
  bagC: { value: color(gear["clBagC"], "#1b1e26") },
  longA: { value: color(highSocks(gear) ? gear["clSockC"] : undefined, "#f4f4f2") },
  longB: { value: color(gear["trimC"], "#1d4ed8") },
  // (Gloves: football's own, painted on his hands. 2: gold.)
  ...(gear["clGlove"] ? { gloveOn: { value: gear["clGold"] ? 2 : 1 }, gloveC: { value: color(gear["clGlove"], "#f4f4f2") }, edgeC: { value: color(gear["clGlove"], "#f4f4f2").multiplyScalar(0.55) } } : {}),
  ...printed(gear),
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
  const hats = tied(kind) || kind === "phones" || kind === "bucket" || kind === "cap" || kind === "capback" || kind === "beanie";
  // (What a big body or a long head came through: lib in rebuild/athlete/fit-mend.ts.)
  const loose = tank || kindOf === "zipped" || kindOf === "hoodie" || kindOf === "vest";
  const low2 = kind === "cap" || kind === "capback" || kind === "beanie" || kind === "bucket" || tied(kind);
  return {
    over:
      loose || low2
        ? {
            key: `${loose ? kindOf : ""}/${low2 ? kind : ""}`,
            cloth: ({ fit, skull, level: at, put }) => {
              const out: Float32Array[] = [];
              if (loose) out.push(wornBy(fit(top), put));
              if (low2) {
                const g = new Pile(put);
                g.mode = "head";
                hat(g, skull, kind, at, "#000000");
                out.push(Float32Array.from(g.p));
              }
              return out;
            },
          }
        : undefined,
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
          // Into the sock (or the high shoe) below, up into the shorts above. (Short ones ride up a raised knee: the thigh came through the cloth there.)
          const k = lerp(0.68, 1, smooth((y - rim + 0.016) / 0.02)) * (longs ? lerp(1, 0.66, smooth((y - 0.21) / 0.026)) : lerp(1, 0.5, smooth((y - 0.298) / 0.024)));
          out[0] = cx + (x - cx) * k;
          out[2] = cz + (z - cz) * k;
        }
      : undefined,
    dress({ g, part, fit, socks, skull, level }) {
      part(fit(top), kindOf === "hoodie" ? KINDS.top : KINDS[kindOf as "tee"]);
      part(fit(low), gear["clLow"] === "joggers" ? KINDS.low : KINDS[gear["clLow"] as "jeans"]);
      // (A high-top hides his sock; a low shoe needs one that goes down into it.)
      // (Over slides the high sock is one with the foot of it: down over its ankle, which is drawn in below.)
      if (long) socks({ kind: KINDS.sock, ...(shape === "slides" ? { low: 0.062 } : sunk ? { low: 0.062 } : tall ? { low: 0.15 } : {}) });
      else if (sunk) socks(legs ? { low: 0.062 } : { low: 0.062, top: 0.116 });
      else if ((legs || shape === "slides") && !tall) socks();
      if (pack) part(fit(pack), KINDS.bag);
      if (links) part(fit(links), KINDS.chain);
      // (Jeans fall over a high shoe: up inside them it is slimmer.)
      if (feet) part(tall && /^(jeans|track|cargo)$/.test(gear["clLow"] ?? "") ? slimAbove(feet, 0.092) : long && shape === "slides" ? slimAbove(feet, 0.058, 0.36, 0.05, true) : feet, KINDS[shape as "runner"]);
      if ((gear["clGlass"] ?? "none") !== "none") {
        g.mode = "head";
        glasses(g, skull, gear["clGlass"]!, hexOf(gear["clGlassC"], "#15171c"), level, !!gear["clGlassUp"] && (!hats || kind === "phones"));
        g.mode = "raw";
      }
      if (!hats) return;
      g.mode = "head";
      // (`head` mode keeps the paint's number as it is.)
      if (kind === "phones") phones(g, skull, hexOf(gear["clHatA"], "#2b2f38"), hexOf(gear["clHatB"], "#e8e4da"), level);
      else hat(g, skull, kind, level, hexOf(gear["clHatA"], "#2b2f38"));
      g.mode = "raw";
    },
    tuck: kindOf === "hoodie" || kindOf === "zipped" ? inHood(kind === "phones" ? pressed : hats ? tuckUnder(kind) : undefined) : kind === "phones" ? pressed : hats ? tuckUnder(kind) : undefined,
    paint: { ...paintOn(gear), uniforms: paintOf(gear) },
  };
}
