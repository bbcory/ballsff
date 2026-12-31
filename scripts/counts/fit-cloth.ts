// Does every hat, jacket, shoe and trouser fit every body? Measured on the meshes, no pictures: how far skin that is still drawn
// comes out through the cloth, and how far the cloth stands off or sinks, each against the same piece on the ordinary body.
// bun scripts/counts/fit-cloth.ts
import { readFileSync } from "node:fs";
import { shaper } from "../../src/components/rebuild/athlete/athlete";
import { decode, Pile, shaped, street, type Shaped } from "../../src/components/rebuild/athlete/arcade";
import { ARCADE_FILES, ARCADE_UP as UP } from "../../src/components/rebuild/athlete/arcade-data";
import { fleshOf, FRAMES } from "../../src/components/rebuild/athlete/hero-look";
import { Skull, type Part } from "../../src/components/rebuild/athlete/hero-mesh";
import { loadStreet, LOWS, SHOES, TOPS } from "../../src/components/park/clothes/wear";
import { STREET_FILES, STREET_LEVELS } from "../../src/components/park/clothes/street-data";
import { forceArcade } from "../../src/lib/rebuild/arcade";
import { through as pokes, under, wornBy } from "../../src/components/rebuild/athlete/fit-mend";

/** `MEND=1` measures with the mend the game makes (rebuild/athlete/fit-mend.ts). */
const MEND = process.env.MEND === "1";

const LEVEL = 1;
const MM = 1900; // the model is about one unit tall
const file = (name: string) => {
  const b = readFileSync(`public/rebuild-data/arcade/${name}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
(globalThis as any).fetch = async (url: string) => ({ ok: true, arrayBuffer: async () => file(url.split("/").pop()!) });
forceArcade(true);
await loadStreet(LEVEL);
const body = decode(file(ARCADE_FILES[LEVEL]!), LEVEL);
const pieces: Record<string, Shaped> = {};
for (const k of Object.keys(STREET_FILES[LEVEL]!)) pieces[k] = decode(file(STREET_FILES[LEVEL]![k]!), LEVEL, { [k]: STREET_LEVELS[LEVEL]![k]! })[k]!;

type Mesh = { p: Float32Array; n: Float32Array; v: number };
function normals(p: Float32Array, ix: ArrayLike<number>): Float32Array {
  const n = new Float32Array(p.length);
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t]! * 3, ix[t + 1]! * 3, ix[t + 2]! * 3];
    const [ux, uy, uz] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
    const [vx, vy, vz] = [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) (n[i]! += x), (n[i + 1]! += y), (n[i + 2]! += z);
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
    (n[i]! /= l), (n[i + 1]! /= l), (n[i + 2]! /= l);
  }
  return n;
}
/** The mesh as he wears it: the body's shapes, then his joints. */
function worn(d: Part, put: ReturnType<typeof shaper>, at?: (x: number, y: number, z: number, out: number[]) => void): Mesh {
  const p = new Float32Array(d.v * 3), v = [0, 0, 0], out = [0, 0, 0];
  for (let i = 0; i < d.v; i++) {
    [v[0], v[1], v[2]] = [d.pos[i * 3]!, d.pos[i * 3 + 1]!, d.pos[i * 3 + 2]!];
    at?.(v[0]!, v[1]!, v[2]!, v);
    put(v[0]!, v[1]!, v[2]!, d.bi, d.bw, i * 4, out);
    p.set(out, i * 3);
  }
  return { p, n: normals(p, d.ix), v: d.v };
}
const CELL = 0.02;
function grid(m: Mesh) {
  const g = new Map<string, number[]>();
  for (let i = 0; i < m.v; i++) {
    const k = `${Math.floor(m.p[i * 3]! / CELL)},${Math.floor(m.p[i * 3 + 1]! / CELL)},${Math.floor(m.p[i * 3 + 2]! / CELL)}`;
    (g.get(k) ?? g.set(k, []).get(k)!).push(i);
  }
  return (x: number, y: number, z: number, r: number, each: (i: number, d: number) => void) => {
    const n = Math.ceil(r / CELL), [cx, cy, cz] = [Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)];
    for (let a = cx - n; a <= cx + n; a++)
      for (let b = cy - n; b <= cy + n; b++)
        for (let c = cz - n; c <= cz + n; c++)
          for (const i of g.get(`${a},${b},${c}`) ?? []) {
            const d = Math.hypot(m.p[i * 3]! - x, m.p[i * 3 + 1]! - y, m.p[i * 3 + 2]! - z);
            if (d <= r) each(i, d);
          }
  };
}
/** Signed: how far the point stands off the skin (negative: inside it). */
const off = (skin: Mesh, i: number, x: number, y: number, z: number) => (x - skin.p[i * 3]!) * skin.n[i * 3]! + (y - skin.p[i * 3 + 1]!) * skin.n[i * 3 + 1]! + (z - skin.p[i * 3 + 2]!) * skin.n[i * 3 + 2]!;
/** Skin that is drawn, has cloth right by it, and is outside all of it by more than about 2 mm. */
function through(skin: Mesh, kept: number[], cloth: Mesh, r: number): number {
  const near = grid(cloth);
  let n = 0;
  for (const s of kept) {
    let most = -Infinity;
    near(skin.p[s * 3]!, skin.p[s * 3 + 1]!, skin.p[s * 3 + 2]!, r, (c) => void (most = Math.max(most, off(skin, s, cloth.p[c * 3]!, cloth.p[c * 3 + 1]!, cloth.p[c * 3 + 2]!))));
    if (most > -Infinity && most < -0.001) n++;
  }
  return n;
}
function standoff(skin: Mesh, cloth: Mesh): Float32Array {
  const near = grid(skin), out = new Float32Array(cloth.v).fill(NaN);
  for (let c = 0; c < cloth.v; c++) {
    const [x, y, z] = [cloth.p[c * 3]!, cloth.p[c * 3 + 1]!, cloth.p[c * 3 + 2]!];
    let best = -1, bd = Infinity;
    near(x, y, z, 0.05, (i, d) => void (d < bd && ((bd = d), (best = i))));
    if (best >= 0) out[c] = off(skin, best, x, y, z);
  }
  return out;
}

const SIZES: [string, number][] = [["slim", -0.5], ["ordinary", 0], ["big", 0.5], ["very big", 1]];
function man(frame: (typeof FRAMES)[number], size: number) {
  const { w, k } = fleshOf({ frame: frame.v } as never, size, 1, true);
  const shapes: Partial<Record<string, number>> = { ...w };
  for (const [key, most] of [["belly", 0.75], ["fat", 0.6]] as const) if ((shapes[key] ?? 0) > most) shapes[key] = most;
  const ease = (v: number, t: number) => 1 + (v - 1) * t, chest = 1 + size * 0.27;
  const put = shaper({ shoulders: 1, waist: 1, neck: 1, reach: 1, chest: ease(chest, 0.4) * ease(k[0], 0.6), arms: ease(k[1], 0.6), legs: ease(k[2], 0.6) });
  return { w: shapes, put };
}

interface Row { piece: string; body: string; through: number; of: number; sinks: number; floats: number }
const rows: Row[] = [];
const WEAR: [string, string, Record<string, string>][] = [
  ...TOPS.map((t) => [t, t, { clTop: t, clLow: "joggers" }] as [string, string, Record<string, string>]),
  ...LOWS.map((t) => [t, t, { clTop: "tee", clLow: t }] as [string, string, Record<string, string>]),
  ...SHOES.map((t) => [t, t, { clTop: "tee", clLow: "shorts", ...(t === "plain" ? {} : { clShoes: t }) }] as [string, string, Record<string, string>]),
];
const ordinary = man(FRAMES[0]!, 0);
const skullOf = (skin: Part) => new Skull({ ...skin, pos: skin.pos.map((v, i) => (i % 3 === 1 ? v - UP : v)) }, true);
function plainOf(over: { cloth(o: { fit(p: Shaped): Part; skull: Skull; level: typeof LEVEL; put: ReturnType<typeof shaper> }): Float32Array[] }) {
  const bare = shaped(body["skin"]!, ordinary.w);
  return pokes({ v: bare.v, pos: wornBy(bare, ordinary.put), nor: bare.nor }, over.cloth({ fit: (p) => shaped(p, ordinary.w), skull: skullOf(bare), level: LEVEL, put: ordinary.put }));
}
for (const [name, key, gear] of WEAR) {
  const own = street.wear!(gear, LEVEL);
  const piece = name === "plain" ? body["shoes"]! : pieces[key];
  if (!own || !piece) { console.log(`(no ${name} to measure)`); continue; }
  const measure = (m: ReturnType<typeof man>) => {
    const skinPart = shaped(body["skin"]!, m.w), clothPart = shaped(piece, m.w);
    const over = MEND ? own.over : undefined;
    const drawn = over ? under(skinPart, over.cloth({ fit: (p) => shaped(p, m.w), skull: skullOf(skinPart), level: LEVEL, put: m.put }), plainOf(over), wornBy(skinPart, m.put)) : skinPart;
    const skin = worn(drawn, m.put, own.slim ? (x, y, z, out) => own.slim!(x, y, z, out, 0.135) : undefined);
    const cloth = worn(clothPart, m.put);
    const kept: number[] = [];
    for (let i = 0; i < skinPart.v; i++) if (own.keep(skinPart.rest[i * 3]!, skinPart.rest[i * 3 + 1]!, skinPart.rest[i * 3 + 2]!, 0.135)) kept.push(i);
    return { n: through(skin, kept, cloth, 0.014), of: kept.length, d: standoff(skin, cloth) };
  };
  const base = measure(ordinary);
  for (const f of FRAMES)
    for (const [sizeName, size] of SIZES) {
      const now = measure(man(f, size));
      const delta = [...now.d].map((v, i) => (v - base.d[i]!) * MM).filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
      rows.push({ piece: name, body: `${f.label}, ${sizeName}`, through: now.n - base.n, of: now.n, sinks: delta[Math.floor(delta.length * 0.02)] ?? 0, floats: delta[Math.floor(delta.length * 0.98)] ?? 0 });
    }
}

// Hats are made to each head: the scalp against the hat, for the head shapes there are.
const HEADS: [string, Partial<Record<string, number>>][] = [["ordinary head", {}], ["wide jaw", { "jaw+": 1 }], ["wide head", { "headw+": 1 }], ["long head", { "headl+": 1 }], ["square head", { square: 1 }], ["narrow chin", { tri: 1 }], ["heavy face", { "heft+": 1 }]];
const HATS = ["cap", "capback", "beanie", "bucket", "wrap", "bandana"];
const same = (x: number, y: number, z: number, _bi: ArrayLike<number>, _bw: ArrayLike<number>, _at: number, out: number[]) => void ((out[0] = x), (out[1] = y), (out[2] = z));
for (const hat of HATS) {
  const own = street.wear!({ clTop: "tee", clLow: "joggers", clHat: hat }, LEVEL)!;
  let first = 0;
  for (const [headName, w] of HEADS) {
    const skin = shaped(body["skin"]!, w);
    const skull = new Skull({ ...skin, pos: skin.pos.map((v, i) => (i % 3 === 1 ? v - UP : v)) }, true);
    const g = new Pile(same as never);
    own.dress({ g, part: () => {}, fit: (p) => p, socks: () => {}, skull, level: LEVEL });
    const scalp = MEND && own.over ? under(skin, own.over.cloth({ fit: (p) => p, skull, level: LEVEL, put: same as never }), pokes(shaped(body["skin"]!, {}), own.over.cloth({ fit: (p) => p, skull: skullOf(shaped(body["skin"]!, {})), level: LEVEL, put: same as never }))) : skin;
    const made = g as unknown as { p: number[]; n: number[] };
    const cloth: Mesh = { p: Float32Array.from(made.p), n: Float32Array.from(made.n), v: made.p.length / 3 };
    const head: Mesh = { p: scalp.pos, n: normals(skin.pos, skin.ix), v: skin.v };
    // (The top of his head, ears left out: a hat is over this whatever its brim does.)
    const crown: number[] = [];
    for (let i = 0; i < skin.v; i++) if (skin.pos[i * 3 + 1]! - UP > 0.975) crown.push(i);
    const n = through(head, crown, cloth, 0.012);
    if (headName === "ordinary head") first = n;
    rows.push({ piece: `hat: ${hat}`, body: headName, through: n - first, of: n, sinks: 0, floats: 0 });
  }
}

const show = (title: string, list: Row[]) => {
  console.log(`\n${title}`);
  for (const r of list) console.log(`  ${r.piece.padEnd(14)} ${r.body.padEnd(26)} skin through ${String(r.of).padStart(4)} (${r.through >= 0 ? "+" : ""}${r.through} on the ordinary body)  sinks ${r.sinks.toFixed(0)} mm  stands off ${r.floats.toFixed(0)} mm`);
};
console.log(`${rows.length} fits measured (${WEAR.length} pieces on ${FRAMES.length * SIZES.length} bodies, ${HATS.length} hats on ${HEADS.length} heads). Gloves are paint on the hand: nothing to fit.`);
show("twenty worst: skin through the cloth, more than on the ordinary body", [...rows].sort((a, b) => b.through - a.through).slice(0, 20));
show("ten worst: cloth sinking into the body", [...rows].sort((a, b) => a.sinks - b.sinks).slice(0, 10));
show("ten worst: cloth standing off the body", [...rows].sort((a, b) => b.floats - a.floats).slice(0, 10));
show("worst through on the ordinary body itself", rows.filter((r) => r.body === `${FRAMES[0]!.label}, ordinary` || r.body === "ordinary head").sort((a, b) => b.of - a.of).slice(0, 10));

// What the mend costs: the extra work when one man is put together (the game does it once a man; points and draws are the same as before).
if (MEND) {
  const own = street.wear!({ clTop: "hoodie", clLow: "joggers", clHat: "beanie" }, LEVEL)!;
  const men = Array.from({ length: 22 }, (_, i) => man(FRAMES[i % FRAMES.length]!, SIZES[i % SIZES.length]![1]));
  const dressed = men.map((m) => shaped(body["skin"]!, m.w));
  const skulls = dressed.map(skullOf);
  const ref = plainOf(own.over!);
  const run = () => {
    const t = performance.now();
    men.forEach((m, i) => {
      const s = dressed[i]!;
      under(s, own.over!.cloth({ fit: (p) => shaped(p, m.w), skull: skulls[i]!, level: LEVEL, put: m.put }), ref, wornBy(s, m.put), (v) => own.keep(s.rest[v * 3]!, s.rest[v * 3 + 1]!, s.rest[v * 3 + 2]!, 0.135));
    });
    return performance.now() - t;
  };
  run();
  const all = [run(), run(), run()].sort((a, b) => a - b)[1]!;
  console.log(`\ncost: ${(all / 22).toFixed(1)} ms a man, ${all.toFixed(0)} ms for 22, on the GitHub machine (a phone is slower); no more points, triangles or draws`);
}
