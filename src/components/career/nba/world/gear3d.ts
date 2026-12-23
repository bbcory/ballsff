/**
 * Career · Basketball world — draws what he wears onto the player model (gameday/player3d.ts).
 *
 * Everything that hugs him (sleeves, tights, pads, bands, socks) is cut out of his own body: the triangles of that part
 * of the arm or leg, clipped to a clean edge and lifted off the skin by the cloth's thickness. So it fits any build and
 * bends the way he does. All of it goes into the body's own geometry, painted through the corner colors, so a fully
 * dressed player costs the same one draw as a plain one.
 *
 * `dress(geometry, gear, him)` changes the geometry in place, standing pose, right after the body is built.
 * Lengths are in body heights, like the model. Colors are paint, so they are fixed values.
 */
import * as THREE from "three";
import { BI } from "@/components/rebuild/athlete/athlete";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import type { GearPick } from "@/lib/career/contract";
import { GEAR_DEFAULT } from "@/lib/career/nba/world/gear";

export interface Him {
  /** Height in feet, the scale of the geometry. */
  H: number;
  /** His build's arm length (1 = ordinary). */
  reach: number;
  /** Shoots right-handed (his right is the rig's −x). */
  righty: boolean;
}

/** Where things are painted in the model's texture (player3d.ts: AW, AH, R_*, SW). */
const AW = 1024;
const AH = 512;
type Rect = readonly [number, number, number, number];
const JERSEY: Rect = [0, 0, 512, 304];
const SHORTS: Rect = [0, 304, 512, 208];
const HEAD: Rect = [512, 0, 384, 384];
const SHOE: Rect = [896, 0, 128, 128];
const INK: Rect = [896, 128, 128, 256];
const swatch = (i: number): Rect => [512 + 64 * (i % 8), 384 + 64 * Math.floor(i / 8), 64, 64];
const SKIN = swatch(0);
const SOCK = swatch(1);
const PALM = swatch(5);
const WHITE = swatch(7);
const mid = (r: Rect): [number, number] => [(r[0] + r[2] / 2) / AW, 1 - (r[1] + r[3] / 2) / AH];
const inside = (r: Rect, u: number, v: number) => u * AW >= r[0] && u * AW <= r[0] + r[2] && (1 - v) * AH >= r[1] && (1 - v) * AH <= r[1] + r[3];

/** Parts of him, and which of the athlete's joints belong to each ("R" is his left side here, the mesh's +x). */
const BONE = { hips: 1, chest: 2, head: 3, armL: 4, foreL: 5, handL: 6, armR: 7, foreR: 8, handR: 9, legL: 10, shinL: 11, footL: 12, legR: 13, shinR: 14, footR: 15 };
const PART_OF: number[] = BONES.map((n) => {
  const s = n.endsWith("p") ? "R" : "L";
  const b = n.slice(0, -1);
  if (n === "hips") return BONE.hips;
  if (n === "head") return BONE.head;
  if (n === "spine" || n === "chest" || n === "neck" || b === "clav") return BONE.chest;
  const to = { arm: "arm", fore: "fore", twist: "fore", hand: "hand", fing: "hand", thigh: "leg", shin: "shin", foot: "foot", toe: "foot" }[b]!;
  return BONE[`${to}${s}` as "armL"];
});
type Part = "skin" | "head" | "jersey" | "shorts" | "sock" | "shoe" | "other";

/** One corner, with everything needed to cut and copy it. */
interface V {
  p: [number, number, number];
  n: [number, number, number];
  uv: [number, number];
  /** Bone → weight. */
  w: [number, number][];
  /** The baked shade under it. */
  k: number;
  bone: number;
}
type Tri = [V, V, V];
type Scalar = (v: V) => number;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

function between(a: V, b: V, t: number): V {
  const w = new Map<number, number>();
  for (const [q, x] of a.w) w.set(q, (w.get(q) ?? 0) + x * (1 - t));
  for (const [q, x] of b.w) w.set(q, (w.get(q) ?? 0) + x * t);
  const top = [...w].filter(([, x]) => x > 0.002).sort((x, y) => y[1] - x[1]).slice(0, 4);
  const sum = top.reduce((s, [, x]) => s + x, 0) || 1;
  const mix = (i: 0 | 1 | 2, k: "p" | "n") => lerp(a[k][i], b[k][i], t);
  return { p: [mix(0, "p"), mix(1, "p"), mix(2, "p")], n: [mix(0, "n"), mix(1, "n"), mix(2, "n")], uv: [lerp(a.uv[0], b.uv[0], t), lerp(a.uv[1], b.uv[1], t)], w: top.map(([q, x]) => [q, x / sum]), k: lerp(a.k, b.k, t), bone: t < 0.5 ? a.bone : b.bone };
}
/** Keeps the part of each triangle where lo ≤ f ≤ hi. */
export function slice(tris: Tri[], f: Scalar, lo: number, hi: number): Tri[] {
  const out: Tri[] = [];
  const side = (poly: V[], edge: number, sign: 1 | -1) => {
    const r: V[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const da = (f(a) - edge) * sign;
      const db = (f(b) - edge) * sign;
      if (da >= 0) r.push(a);
      if (da >= 0 !== db >= 0) r.push(between(a, b, da / (da - db)));
    }
    return r;
  };
  for (const t of tris) {
    const v = [f(t[0]), f(t[1]), f(t[2])];
    if (Math.max(...v) < lo || Math.min(...v) > hi) continue;
    if (Math.min(...v) >= lo && Math.max(...v) <= hi) {
      out.push(t);
      continue;
    }
    const poly = side(side(t, lo, 1), hi, -1);
    for (let i = 1; i + 1 < poly.length; i++) out.push([poly[0]!, poly[i]!, poly[i + 1]!]);
  }
  return out;
}

export function dress(geo: THREE.BufferGeometry, pick: GearPick, him: Him): void {
  const g = (k: string) => pick[k] ?? GEAR_DEFAULT[k] ?? "none";
  const { H } = him;
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  const uvs = geo.getAttribute("uv");
  const si = geo.getAttribute("skinIndex");
  const sw = geo.getAttribute("skinWeight");
  const col = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
  const ix = geo.getIndex();
  if (!ix || !col) return;

  // ── what is where ─────────────────────────────────────────────────────────
  const verts: V[] = [];
  for (let i = 0; i < pos.count; i++) {
    const w: [number, number][] = [];
    for (let q = 0; q < 4; q++) {
      const x = sw.getComponent(i, q);
      if (x > 0) w.push([si.getComponent(i, q), x]);
    }
    const bone = PART_OF[[...w].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0]!;
    verts.push({ p: [pos.getX(i) / H, pos.getY(i) / H, pos.getZ(i) / H], n: [nor.getX(i), nor.getY(i), nor.getZ(i)], uv: [uvs.getX(i), uvs.getY(i)], w, k: col.getX(i), bone });
  }
  const partOf = (v: V): Part => {
    const [a, b] = v.uv;
    if (inside(SHOE, a, b)) return "shoe";
    if (inside(SOCK, a, b)) return "sock";
    if (inside(HEAD, a, b)) return "head";
    if (inside(SHORTS, a, b)) return "shorts";
    if (inside(JERSEY, a, b)) return "jersey";
    if (inside(SKIN, a, b) || inside(PALM, a, b) || inside(INK, a, b)) return "skin";
    return "other";
  };
  const by: Record<Part, Tri[]> = { skin: [], head: [], jersey: [], shorts: [], sock: [], shoe: [], other: [] };
  for (let t = 0; t < ix.count; t += 3) {
    const tri: Tri = [verts[ix.getX(t)]!, verts[ix.getX(t + 1)]!, verts[ix.getX(t + 2)]!];
    by[partOf(tri[0])].push(tri);
  }

  // ── cloth of its own shape: the shorts ────────────────────────────────────
  const long = { short: 0.7, mid: 1.08, long: 1.36 }[g("shorts")] ?? 1;
  const wide = { slim: 0.93, reg: 1, baggy: 1.16 }[g("fit")] ?? 1;
  for (const v of verts) {
    if (partOf(v) !== "shorts" || v.p[1] > 0.48) continue;
    const down = smooth((0.48 - v.p[1]) / 0.09);
    const cx = v.p[0] < 0 ? -0.052 : 0.052;
    v.p[0] = cx + (v.p[0] - cx) * lerp(1, wide, down);
    v.p[2] *= lerp(1, wide, down);
    v.p[1] = 0.48 - (0.48 - v.p[1]) * long;
  }

  // ── building ──────────────────────────────────────────────────────────────
  const out: { v: V; c: THREE.Color; uv: [number, number] }[] = [];
  const white = mid(WHITE);
  const one = new THREE.Color(1, 1, 1);
  /** The white patch isn't pure white; this takes it back out so a color comes out as picked. */
  const unwhite = new THREE.Color("#f4f4f2");
  const paint = (hex: string) => {
    const c = new THREE.Color(/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#f4f4f2");
    return new THREE.Color(c.r / unwhite.r, c.g / unwhite.g, c.b / unwhite.b);
  };
  const put = (tris: Tri[], c: THREE.Color | null, uv?: (v: V) => [number, number]) => {
    for (const t of tris) for (const v of t) out.push({ v, c: c ?? one, uv: uv ? uv(v) : c ? white : v.uv });
  };
  const lift = (tris: Tri[], by: (v: V) => number): Tri[] => {
    const up = (v: V): V => {
      const l = Math.hypot(...v.n) || 1;
      const d = by(v) / l;
      return { ...v, p: [v.p[0] + v.n[0] * d, v.p[1] + v.n[1] * d, v.p[2] + v.n[2] * d] };
    };
    return tris.map((t) => [up(t[0]), up(t[1]), up(t[2])]);
  };
  /** A band of cloth between the first and last stop of `prof` (where, how thick), cut from `from`. */
  const wrap = (from: Tri[], f: Scalar, prof: [number, number][], hex: string, more?: (v: V) => number) => {
    const c = paint(hex);
    for (let i = 0; i + 1 < prof.length; i++) {
      const [a, ta] = prof[i]!;
      const [b, tb] = prof[i + 1]!;
      put(lift(slice(from, f, a, b), (v) => lerp(ta, tb, clamp((f(v) - a) / (b - a || 1), 0, 1)) + (more?.(v) ?? 0)), c);
    }
  };
  /** An ordinary piece: rolled edges, even in the middle. */
  const cloth = (from: Tri[], f: Scalar, a: number, b: number, t: number, hex: string, more?: (v: V) => number) => {
    const e = Math.min(0.006, (b - a) / 4);
    wrap(from, f, [[a, t * 0.25], [a + e, t], [b - e, t], [b, t * 0.25]], hex, more);
  };
  const sides = (k: string): (1 | -1)[] => ({ left: [1], right: [-1], both: [1, -1] } as Record<string, (1 | -1)[]>)[k] ?? [];
  const on = (sd: 1 | -1, bones: number[], tris = by.skin) => tris.filter((t) => bones.includes(t[0].bone) || bones.includes(t[1].bone) || bones.includes(t[2].bone)).filter((t) => (t[0].p[0] + t[1].p[0] + t[2].p[0]) * sd > 0);
  const { armL, foreL, handL, armR, foreR, handR, legL, shinL, footL, legR, shinR, footR, chest } = BONE;
  const arm = (sd: 1 | -1) => on(sd, [armL, foreL, handL, armR, foreR, handR]);
  const leg = (sd: 1 | -1) => on(sd, [legL, shinL, footL, legR, shinR, footR]);
  const y: Scalar = (v) => v.p[1];
  /** Down the arm from the shoulder: elbow 0.168, wrist 0.32. */
  const down: Scalar = (v) => (0.808 - v.p[1]) / him.reach;

  // ── arms ──────────────────────────────────────────────────────────────────
  if (g("under") !== "none") {
    const c = g("underC");
    const torso = by.skin.filter((t) => t.some((v) => v.bone === chest));
    if (g("under") === "short") {
      put(lift(slice(torso, y, 0.6, 0.852), () => 0.0016), paint(c));
      for (const sd of [1, -1] as const) wrap(on(sd, [armL, armR]), down, [[-0.06, 0.002], [0.05, 0.0035], [0.098, 0.006], [0.102, 0.002]], c);
    } else for (const sd of [1, -1] as const) put(lift(slice(slice(torso, y, 0.6, 0.846), (v) => v.p[0] * sd, 0, 0.112), () => 0.0016), paint(c));
  }
  for (const [k, sd] of [["sleeveL", 1], ["sleeveR", -1]] as const) {
    const s = g(k);
    if (s === "full") cloth(arm(sd), down, 0.066, 0.319, 0.0022, g("sleeveC"));
    if (s === "half") cloth(arm(sd), down, 0.066, 0.196, 0.0024, g("sleeveC"));
    if (s === "shooter") cloth(arm(sd), down, 0.138, 0.319, 0.0024, g("sleeveC"));
  }
  for (const sd of sides(g("elbow"))) cloth(arm(sd), down, 0.118, 0.14, 0.0042, g("wristC"));
  for (const sd of sides(g("wrist"))) {
    cloth(arm(sd), down, 0.276, 0.304, 0.0056, g("wristC"));
    if (g("wide") === "two") cloth(arm(sd), down, 0.243, 0.271, 0.0056, g("wristC"));
  }
  {
    const tape = g("tape");
    const c = paint(g("tapeC"));
    const shoots = him.righty ? -1 : 1;
    const hand = (sd: 1 | -1) => on(sd, [handL, handR]);
    const z: Scalar = (v) => v.p[2];
    const ring = (sd: 1 | -1, z0: number, z1: number, a: number, b: number) => put(lift(slice(slice(hand(sd), down, a, b), z, z0, z1), () => 0.0014), c);
    if (tape === "two") for (const a of [0.382, 0.402]) ring(shoots, -0.0135, 0.0065, a, a + 0.011);
    if (tape === "four") for (const sd of [1, -1] as const) for (const a of [0.382, 0.402]) ring(sd, -0.04, 0.0175, a, a + 0.011);
    if (tape === "wrist") for (const sd of [1, -1] as const) cloth(arm(sd), down, 0.292, 0.327, 0.0016, g("tapeC"));
  }

  // ── legs ──────────────────────────────────────────────────────────────────
  {
    const t = g("tights");
    // Nothing under the shorts needs drawing, and it would show through slim ones.
    const hem = 0.48 - 0.155 * long + 0.03;
    const who = t === "left" ? [1] : t === "right" ? [-1] : t === "none" ? [] : [1, -1];
    for (const sd of who as (1 | -1)[]) wrap(leg(sd), y, t === "three" ? [[0.178, 0.0006], [0.184, 0.002], [hem, 0.002]] : [[0.045, 0.0018], [hem, 0.002]], g("tightsC"));
  }
  for (const sd of sides(g("calf"))) cloth(leg(sd), y, 0.088, 0.232, 0.0036, g("legC"));
  for (const sd of sides(g("knee"))) {
    const kind = g("kneeK");
    const front = (v: V) => smooth((v.n[2] / (Math.hypot(...v.n) || 1) - 0.25) / 0.5);
    // A pad is a raised oval on the front; a brace has a bar down each side.
    const more = kind === "pad" ? (v: V) => 0.0105 * front(v) * smooth(1 - ((v.p[1] - 0.284) / 0.042) ** 2) : undefined;
    cloth(leg(sd), y, 0.235, 0.34, 0.0044, g("legC"), more);
    if (kind === "brace") {
      const dark = `#${new THREE.Color(g("legC")).lerp(new THREE.Color("#8d929c"), 0.55).getHexString()}`;
      cloth(leg(sd), y, 0.32, 0.334, 0.0068, dark);
      cloth(leg(sd), y, 0.241, 0.255, 0.0068, dark);
      const flank: Scalar = (v) => Math.abs(v.n[0]) / (Math.hypot(...v.n) || 1);
      put(lift(slice(slice(leg(sd), y, 0.246, 0.33), flank, 0.86, 2), () => 0.0078), paint(dark));
    }
  }
  const sockTop = { no: 0, ankle: 0.088, crew: 0.135, high: 0.243 }[g("sock")] ?? 0.135;
  if (sockTop) for (const sd of [1, -1] as const) wrap(leg(sd), y, [[0.04, 0.0044], [sockTop - 0.012, 0.0044], [sockTop - 0.01, 0.0058], [sockTop, 0.0056], [sockTop + 0.001, 0.001]], g("sockC"));

  // ── shoes ─────────────────────────────────────────────────────────────────
  {
    // Up the side of the shoe in the texture: sole, upper, a stripe, the collar.
    const up: Scalar = (v) => 1 - ((1 - v.uv[1]) * AH - SHOE[1]) / SHOE[3];
    const upper = g("shoeC");
    const soft = `#${new THREE.Color(upper).multiplyScalar(0.72).getHexString()}`;
    put(slice(by.shoe, up, -1, 0.27), paint(g("soleC")));
    put(slice(by.shoe, up, 0.27, 0.46), paint(upper));
    put(slice(by.shoe, up, 0.46, 0.6), paint(g("trimC")));
    put(slice(by.shoe, up, 0.6, 0.84), paint(upper));
    put(slice(by.shoe, up, 0.84, 2), paint(soft));
    const top = { low: 0.066, mid: 0.086, high: 0.112 }[g("cut")] ?? 0.086;
    for (const sd of [1, -1] as const) {
      wrap(leg(sd), y, [[0.035, 0.0135], [0.06, 0.0112], [top - 0.004, 0.0088]], upper);
      if (g("cut") !== "low") wrap(leg(sd), y, [[top - 0.004, 0.0096], [top + 0.003, 0.0088], [top + 0.005, 0.003]], g("trimC"));
    }
  }

  // ── jersey ────────────────────────────────────────────────────────────────
  if (g("jersey") !== "tuck") {
    let hem = by.shorts.filter((t) => t.some((v) => v.p[1] > 0.5));
    if (g("jersey") === "half") hem = slice(hem, (v) => v.p[2], -1, 0.012);
    const round = (v: V) => {
      const f = Math.atan2(v.p[2], -v.p[0]) / (Math.PI * 2);
      return f < 0 ? f + 1 : f;
    };
    const cut = lift(slice(hem, y, 0.528, 0.62), (v) => lerp(0.016, 0.0035, smooth((v.p[1] - 0.528) / 0.085)));
    for (const t of cut) {
      const f = t.map(round);
      const wrapOver = Math.max(...f) - Math.min(...f) > 0.5;
      t.forEach((v, i) => {
        const s = wrapOver && f[i]! < 0.5 ? 1 : f[i]!;
        const h = clamp((v.p[1] - 0.528) / 0.09, 0, 1);
        out.push({ v, c: one, uv: [(JERSEY[0] + 3 + s * (JERSEY[2] - 6)) / AW, 1 - (JERSEY[1] + JERSEY[3] * (0.985 - h * 0.12)) / AH] });
      });
    }
  }

  // ── head ──────────────────────────────────────────────────────────────────
  /** Across the face (0.5 = the nose) and down it (eyes about 0.44, mouth about 0.645). */
  const across: Scalar = (v) => (v.uv[0] * AW - HEAD[0]) / HEAD[2];
  const drop: Scalar = (v) => ((1 - v.uv[1]) * AH - HEAD[1]) / HEAD[3];
  const off: Scalar = (v) => Math.abs(across(v) - 0.5);
  const skull = by.head.filter((t) => t.every((v) => v.bone === BONE.head));
  const patch = (s0: number, s1: number, t0: number, t1: number, thick: number, hex: string) => put(lift(slice(slice(skull, off, s0, s1), drop, t0, t1), () => thick), paint(hex));
  if (g("band") === "low") {
    const tilt: Scalar = (v) => v.p[1] - 0.05 * (0.06 - v.p[2]);
    cloth(skull, tilt, 0.9425, 0.9595, 0.0075, g("bandC"));
  }
  if (g("band") === "tie") {
    // Two tails off a knot at the back.
    for (const sd of [1, -1] as const)
      ribbon(out, [[sd * 0.003, 0.957, -0.05], [sd * 0.009, 0.944, -0.06], [sd * 0.014, 0.922, -0.062], [sd * 0.019, 0.898, -0.058]], 0.0062, 0.0016, paint(g("bandC")), white, BONE.head);
    ribbon(out, [[0, 0.966, -0.051], [0, 0.951, -0.051]], 0.0065, 0.004, paint(g("bandC")), white, BONE.head);
  }
  if (g("goggles") !== "none") {
    const c = g("gogglesC");
    const tint = g("goggles") === "tint";
    // A rim round each eye, a bridge, and the strap round the back.
    if (tint) patch(0.018, 0.112, 0.392, 0.5, 0.0062, "#2b2f38");
    patch(0.012, 0.118, 0.378, 0.394, 0.0078, c);
    patch(0.012, 0.118, 0.496, 0.512, 0.0078, c);
    patch(0.1, 0.12, 0.378, 0.512, 0.0078, c);
    patch(0.008, 0.024, 0.378, 0.512, 0.0072, c);
    patch(0, 0.014, 0.4, 0.424, 0.0066, c);
    // The strap runs behind the ears, over the hair.
    patch(0.118, 0.19, 0.42, 0.452, 0.0045, c);
    patch(0.29, 0.5, 0.42, 0.452, 0.0098, c);
  }
  if (g("guard") !== "none") {
    const c = g("guardC");
    if (g("guard") === "in") patch(0, 0.026, 0.6415, 0.6495, 0.0012, c);
    else {
      let lip: V | null = null;
      let near = 9;
      for (const t of skull) for (const v of t) {
        const d = Math.abs(across(v) - 0.545) + Math.abs(drop(v) - 0.648);
        if (d < near) [near, lip] = [d, v];
      }
      if (lip) {
        const [a, b, z] = lip.p;
        ribbon(out, [[a, b + 0.001, z], [a * 1.1, b - 0.003, z + 0.006], [a * 1.2, b - 0.013, z + 0.007]], 0.0042, 0.0017, paint(c), white, BONE.head);
      }
    }
  }

  // ── back into the geometry ────────────────────────────────────────────────
  // His shoes and socks from the model go; the shorts go back in their new shape.
  const keep = [...by.skin, ...by.head, ...by.jersey, ...by.shorts, ...by.other];
  const all = [...keep.flatMap((t) => t.map((v) => ({ v, c: one, uv: v.uv }))), ...out];
  const at = new Map<V, number>();
  const list: typeof all = [];
  const index: number[] = [];
  all.forEach((e, i) => {
    // Corners of the body itself are shared, as they were; the gear's are its own.
    const body = i < keep.length * 3;
    let n = body ? at.get(e.v) : undefined;
    if (n === undefined) {
      n = list.length;
      list.push(e);
      if (body) at.set(e.v, n);
    }
    index.push(n);
  });
  const P = new Float32Array(list.length * 3);
  const N = new Float32Array(list.length * 3);
  const C = new Float32Array(list.length * 3);
  const T = new Float32Array(list.length * 2);
  const I = new Uint16Array(list.length * 4);
  const Wt = new Float32Array(list.length * 4);
  list.forEach(({ v, c, uv }, i) => {
    const l = Math.hypot(...v.n) || 1;
    for (let q = 0; q < 3; q++) {
      P[i * 3 + q] = v.p[q]! * H;
      N[i * 3 + q] = v.n[q]! / l;
    }
    C[i * 3] = c.r * v.k;
    C[i * 3 + 1] = c.g * v.k;
    C[i * 3 + 2] = c.b * v.k;
    T[i * 2] = uv[0];
    T[i * 2 + 1] = uv[1];
    v.w.forEach(([q, x], j) => ((I[i * 4 + j] = q), (Wt[i * 4 + j] = x)));
  });
  geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(C, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(T, 2));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(I, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(Wt, 4));
  geo.setIndex(index);
}

/** A flat strip of cloth through `at`, half-width `w`, half-thickness `t`, moving with one bone. */
function ribbon(out: { v: V; c: THREE.Color; uv: [number, number] }[], at: [number, number, number][], w: number, t: number, c: THREE.Color, uv: [number, number], bone: number) {
  const box: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const row = (i: number) => box.map(([x, z]): [number, number, number] => [at[i]![0] + x * w, at[i]![1], at[i]![2] + z * t]);
  const quad = (a: [number, number, number], b: [number, number, number], d: [number, number, number], e: [number, number, number], n: [number, number, number]) => {
    const v = (p: [number, number, number]): V => ({ p, n, uv, w: [[BI.head, 1]], k: 1, bone });
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const ad = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
    const f = [ab[1] * ad[2] - ab[2] * ad[1], ab[2] * ad[0] - ab[0] * ad[2], ab[0] * ad[1] - ab[1] * ad[0]] as const;
    const good = f[0] * n[0] + f[1] * n[1] + f[2] * n[2] >= 0;
    for (const p of good ? [a, b, d, a, d, e] : [a, d, b, a, e, d]) out.push({ v: v(p), c, uv });
  };
  const N: [number, number, number][] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (let i = 0; i + 1 < at.length; i++) {
    const a = row(i);
    const b = row(i + 1);
    for (let s = 0; s < 4; s++) quad(a[s]!, a[(s + 1) % 4]!, b[(s + 1) % 4]!, b[s]!, N[s]!);
  }
  const first = row(0);
  const last = row(at.length - 1);
  quad(first[0]!, first[1]!, first[2]!, first[3]!, [0, 1, 0]);
  quad(last[0]!, last[1]!, last[2]!, last[3]!, [0, -1, 0]);
}
