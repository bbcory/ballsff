/**
 * What the new player wears besides his uniform. Everything that hugs him (sleeves, tights, pads, bands, tape, long socks,
 * an undershirt) is cut out of his own skin, clipped to a clean edge and lifted off it by the cloth's thickness, so it
 * fits any build and bends the way he does. It joins the body's own mesh: no extra draw. Lengths are heights.
 */
import * as THREE from "three";
import type { GearPick } from "@/lib/career/contract";
import { BI, hostOf } from "./athlete";
import { BONES } from "./athlete-data";
import { acrossHand, clamp, downArm, HC, KIND, lerp, type Part, type Sheet, type Skull, smooth, tube, type V3 } from "./hero-mesh";

interface V {
  p: V3;
  n: V3;
  uv: [number, number];
  /** Bone → weight (0…255). */
  w: [number, number][];
  ao: number;
  bone: number;
  /** Where it was before his own face and build. */
  y: number;
}
type Tri = [V, V, V];
type Scalar = (v: V) => number;

function between(a: V, b: V, t: number): V {
  const w = new Map<number, number>();
  for (const [q, x] of a.w) w.set(q, (w.get(q) ?? 0) + x * (1 - t));
  for (const [q, x] of b.w) w.set(q, (w.get(q) ?? 0) + x * t);
  const m = (k: "p" | "n"): V3 => [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t), lerp(a[k][2], b[k][2], t)];
  return { p: m("p"), n: m("n"), uv: [lerp(a.uv[0], b.uv[0], t), lerp(a.uv[1], b.uv[1], t)], w: [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), ao: lerp(a.ao, b.ao, t), bone: t < 0.5 ? a.bone : b.bone, y: lerp(a.y, b.y, t) };
}
/** Keeps the part of each triangle where lo ≤ f ≤ hi. */
export function slice(tris: Tri[], f: Scalar, lo: number, hi: number): Tri[] {
  const out: Tri[] = [];
  const side = (poly: V[], edge: number, sign: 1 | -1) => {
    const r: V[] = [];
    for (let i = 0; i < poly.length; i++) {
      const [a, b] = [poly[i]!, poly[(i + 1) % poly.length]!];
      const [da, db] = [(f(a) - edge) * sign, (f(b) - edge) * sign];
      if (da >= 0) r.push(a);
      if (da >= 0 !== db >= 0) r.push(between(a, b, da / (da - db)));
    }
    return r;
  };
  for (const t of tris) {
    const v = [f(t[0]), f(t[1]), f(t[2])];
    const [a, b] = [Math.min(...v), Math.max(...v)];
    if (b < lo || a > hi) continue;
    if (a >= lo && b <= hi) {
      out.push(t);
      continue;
    }
    const poly = side(side(t, lo, 1), hi, -1);
    for (let i = 1; i + 1 < poly.length; i++) out.push([poly[0]!, poly[i]!, poly[i + 1]!]);
  }
  return out;
}
const trisOf = (d: Part, keep: (bone: number, y: number) => boolean): Tri[] => {
  const vs = new Map<number, V>();
  const at = (i: number): V => {
    let v = vs.get(i);
    if (!v) {
      const w: [number, number][] = [];
      for (let q = 0; q < 4; q++) if (d.bw[i * 4 + q]) w.push([d.bi[i * 4 + q]!, d.bw[i * 4 + q]!]);
      v = { p: [d.pos[i * 3]!, d.pos[i * 3 + 1]!, d.pos[i * 3 + 2]!], n: [d.nor[i * 3]!, d.nor[i * 3 + 1]!, d.nor[i * 3 + 2]!], uv: [d.uv[i * 2]!, d.uv[i * 2 + 1]!], w, ao: d.ao[i]!, bone: d.bi[i * 4]!, y: d.rest[i * 3 + 1]! };
      vs.set(i, v);
    }
    return v;
  };
  const out: Tri[] = [];
  for (let t = 0; t < d.ix.length; t += 3) {
    const i = d.ix[t]!;
    if (keep(d.bi[i * 4]!, d.rest[i * 3 + 1]!)) out.push([at(i), at(d.ix[t + 1]!), at(d.ix[t + 2]!)]);
  }
  return out;
};

const SIDE = (k: string | undefined): (1 | -1)[] => ({ left: [1], right: [-1], both: [1, -1] } as Record<string, (1 | -1)[]>)[k ?? ""] ?? [];
const ARM = new Set(BONES.flatMap((n, i) => (/^(clav|arm|fore|twist|hand|fing)/.test(n) ? [i] : [])));
const LEG = new Set(BONES.flatMap((n, i) => (/^(thigh|shin|foot|hips)/.test(n) ? [i] : [])));
const HAND = new Set(BONES.flatMap((n, i) => (/^(hand|fing)/.test(n) ? [i] : [])));

/** How high the sock on the shoe goes, and whether the leg above it is dressed. */
export const sockTop = (k: string | undefined) => ({ no: 0.074, ankle: 0.092, crew: 0.128, high: 0.243 })[k ?? "crew"] ?? 0.128;
export const shortsCut = (g: GearPick) => ({ long: { short: 0.7, mid: 0.9, long: 1.16 }[g["shorts"] ?? "mid"] ?? 1, wide: { slim: 0.96, reg: 1.07, baggy: 1.22 }[g["fit"] ?? "reg"] ?? 1 });
/** Moves a corner of the shorts to the length and fit he likes. */
export function tailor(g: GearPick): (x: number, y: number, z: number, out: number[]) => void {
  const { long, wide } = shortsCut(g);
  return (x, y, z, out) => {
    const k = smooth((0.48 - y) / 0.09);
    const cx = x < 0 ? -0.066 : 0.066;
    out[0] = y < 0.48 ? cx + (x - cx) * lerp(1, wide, k) : x;
    out[1] = y < 0.48 ? 0.48 - (0.48 - y) * long : y;
    out[2] = z * lerp(1, wide, k);
  };
}
/** `up`, `fat`: higher and thicker, for the arcade man's brow. */
export const bandOf = (g: GearPick, up = 0, fat = 1) => {
  const k = g["band"] ?? "none";
  if (k === "none") return null;
  const half = (k === "thin" || k === "tie" ? 0.0034 : 0.0092) * fat;
  const y0 = (k === "low" ? 0.9565 : 0.9655) + up;
  // Rides on the forehead and dips toward the back.
  return { half, y: (az: number) => y0 - 0.0105 * (1 - Math.cos(az)) * 0.5, color: k === "gold" ? "#d4af37" : (g["bandC"] ?? "#f4f4f2") };
};

export function wearGear(g: Sheet, skin: Part, shorts: Part, skull: Skull, pick: GearPick, o: { righty: boolean; level: 0 | 1 | 2; hair: number; jersey: (s: number, t: number) => [number, number]; arcade?: boolean }) {
  const big = o.arcade ? 1.34 : 1;
  const has = (k: string) => pick[k] !== undefined && pick[k] !== "none";
  const c3 = (hex: string | undefined, plain: string): V3 => {
    const c = new THREE.Color(/^#[0-9a-f]{6}$/i.test(hex ?? "") ? hex : plain);
    return [c.r, c.g, c.b];
  };
  const bi = new Uint8Array(4);
  const bw = new Uint8Array(4);
  const put = (tris: Tri[], c: V3, kind: number, uv?: (v: V) => [number, number]) => {
    const ids = new Map<V, number>();
    for (const t of tris)
      for (const v of t) {
        let i = ids.get(v);
        if (i === undefined) {
          const sum = v.w.reduce((s, [, x]) => s + x, 0) || 1;
          bi.fill(0);
          bw.fill(0);
          v.w.forEach(([q, x], j) => ((bi[j] = q), (bw[j] = Math.round((x / sum) * 255))));
          bw[0] = bw[0]! + 255 - (bw[0]! + bw[1]! + bw[2]! + bw[3]!);
          const [a, b] = uv ? uv(v) : v.uv;
          i = g.add(...v.p, ...v.n, a, b, bi, bw, 0, v.ao, 255, 255, kind, ...c, 0);
          ids.set(v, i);
        }
        g.ix.push(i);
      }
  };
  const lift = (tris: Tri[], by: (v: V) => number): Tri[] => {
    const seen = new Map<V, V>();
    const up = (v: V): V => {
      let r = seen.get(v);
      if (!r) {
        const d = by(v) / (Math.hypot(...v.n) || 1);
        seen.set(v, (r = { ...v, p: [v.p[0] + v.n[0] * d, v.p[1] + v.n[1] * d, v.p[2] + v.n[2] * d] }));
      }
      return r;
    };
    return tris.map((t) => [up(t[0]), up(t[1]), up(t[2])]);
  };
  /** A band of cloth between the first and last stop of `prof` (where, how thick), cut from `from`. */
  const wrap = (from: Tri[], f: Scalar, prof: [number, number][], c: V3, more?: (v: V) => number, kind: number = KIND.gear) => {
    for (let i = 0; i + 1 < prof.length; i++) {
      const [[a, ta], [b, tb]] = [prof[i]!, prof[i + 1]!];
      put(lift(slice(from, f, a, b), (v) => lerp(ta, tb, clamp((f(v) - a) / (b - a || 1))) + (more?.(v) ?? 0)), c, kind);
    }
  };
  const cloth = (from: Tri[], f: Scalar, a: number, b: number, t: number, c: V3, more?: (v: V) => number, kind?: number) => {
    const e = Math.min(0.005, (b - a) / 4);
    wrap(from, f, [[a, t * 0.2], [a + e, t], [b - e, t], [b, t * 0.2]], c, more, kind);
  };
  const arm = (sd: 1 | -1) => trisOf(skin, (b, y) => ARM.has(b) && y > 0.3).filter((t) => (t[0].p[0] + t[1].p[0] + t[2].p[0]) * sd > 0);
  const leg = (sd: 1 | -1) => trisOf(skin, (b) => LEG.has(b)).filter((t) => (t[0].p[0] + t[1].p[0] + t[2].p[0]) * sd > 0);
  const down: Scalar = (v) => downArm(...v.p);
  const y: Scalar = (v) => v.p[1];

  // ── arms ──────────────────────────────────────────────────────────────────
  if (has("under")) {
    const c = c3(pick["underC"], "#15171c");
    const torso = trisOf(skin, (b, h) => h > 0.6 && h < 0.86 && !HAND.has(b));
    // A crew neck: round, a little lower in front.
    const neck: Scalar = (v) => v.p[1] - 0.2 * clamp(v.p[2], -0.05, 0.05);
    if (pick["under"] === "short") {
      const f: Scalar = (v) => Math.max(Math.abs(v.p[0]) > 0.052 ? -1 : neck(v) - 0.8375 - 0.02 * smooth((Math.abs(v.p[0]) - 0.03) / 0.022), (downArm(...v.p) - 0.1) * 0.6);
      wrap(torso, f, [[-1, 0.0016], [-0.004, 0.0019], [0, 0.0004]], c);
    } else {
      const f: Scalar = (v) => Math.max(neck(v) - 0.826, (Math.abs(v.p[0]) - 0.103) * 0.8);
      wrap(torso, f, [[-1, 0.0014], [-0.004, 0.0017], [0, 0.0004]], c);
    }
  }
  for (const [k, sd] of [["sleeveL", 1], ["sleeveR", -1]] as const) {
    if (!has(k)) continue;
    const [a, b] = ({ full: [0.07, 0.318], half: [0.07, 0.198], shooter: [0.13, 0.318] }[pick[k]!] ?? [0.07, 0.318]) as [number, number];
    cloth(arm(sd), down, a, b, 0.0017, c3(pick["sleeveC"], "#15171c"));
  }
  const wc = c3(pick["wristC"], "#f4f4f2");
  for (const sd of SIDE(pick["elbow"])) cloth(arm(sd), down, 0.112, 0.134, 0.0036, wc);
  for (const sd of SIDE(pick["wrist"])) {
    cloth(arm(sd), down, 0.274, 0.303, 0.0044, wc);
    if (pick["wide"] === "two") cloth(arm(sd), down, 0.24, 0.269, 0.0044, wc);
  }
  if (has("tape")) {
    const c = c3(pick["tapeC"], "#f4f4f2");
    const side: Scalar = (v) => acrossHand(...v.p);
    const ring = (sd: 1 | -1, lo: number, hi: number) => {
      const hand = slice(arm(sd).filter((t) => HAND.has(o.arcade ? hostOf(t[0].bone) : t[0].bone)), side, lo * big, hi * big);
      for (const a of [0.382, 0.402]) put(lift(slice(hand, down, 0.32 + (a - 0.32) * big, 0.32 + (a + 0.011 - 0.32) * big), () => 0.0011 * big * big), c, KIND.gear);
    };
    if (pick["tape"] === "two") ring(o.righty ? -1 : 1, -0.012, 0.011);
    if (pick["tape"] === "four") for (const sd of [1, -1] as const) ring(sd, -0.03, 0.022);
    if (pick["tape"] === "wrist") for (const sd of [1, -1] as const) cloth(arm(sd), down, 0.29, 0.326, 0.0013, c);
  }

  // ── legs ──────────────────────────────────────────────────────────────────
  const hem = 0.48 - 0.15 * shortsCut(pick).long + 0.03;
  {
    const t = pick["tights"] ?? "none";
    const who = t === "left" ? [1] : t === "right" ? [-1] : t === "none" ? [] : [1, -1];
    for (const sd of who as (1 | -1)[]) wrap(leg(sd), y, t === "three" ? [[0.178, 0.0004], [0.183, 0.0017], [Math.max(hem, 0.37), 0.0017]] : [[Math.max(0.082, sockTop(pick["sock"]) - 0.012), 0.0004], [Math.max(hem, 0.37), 0.0017]], c3(pick["tightsC"], "#15171c"));
  }
  const lc = c3(pick["legC"], "#15171c");
  for (const sd of SIDE(pick["calf"])) cloth(leg(sd), y, 0.095, 0.236, 0.0026, lc);
  for (const sd of SIDE(pick["knee"])) {
    const kind = pick["kneeK"] ?? "plain";
    const front = (v: V) => smooth((v.n[2] / (Math.hypot(...v.n) || 1) - 0.25) / 0.5);
    // A pad is raised cells on the front; a brace has a bar down each side.
    const more = kind === "pad" ? (v: V) => 0.0085 * front(v) * smooth(1 - ((v.p[1] - 0.29) / 0.044) ** 2) : undefined;
    cloth(leg(sd), y, 0.24, 0.343, 0.0034, lc, more);
    if (kind === "brace") {
      const dark: V3 = [lerp(lc[0], 0.28, 0.6), lerp(lc[1], 0.3, 0.6), lerp(lc[2], 0.34, 0.6)];
      cloth(leg(sd), y, 0.322, 0.336, 0.0056, dark, undefined, KIND.rubber);
      cloth(leg(sd), y, 0.246, 0.26, 0.0056, dark, undefined, KIND.rubber);
      const flank: Scalar = (v) => Math.abs(v.n[0]) / (Math.hypot(...v.n) || 1);
      put(lift(slice(slice(leg(sd), y, 0.25, 0.332), flank, 0.955, 2), () => 0.0066), dark, KIND.rubber);
    }
  }
  if (pick["sock"] === "high") for (const sd of [1, -1] as const) wrap(leg(sd), y, [[0.116, 0.0024], [0.231, 0.0026], [0.233, 0.0038], [0.242, 0.0038], [0.243, 0.0006]], c3(pick["sockC"], "#f4f4f2"));

  // ── a jersey worn out: the shorts' own top, let hang over the band ─────────
  if ((pick["jersey"] ?? "tuck") !== "tuck") {
    let top = trisOf(shorts, () => true);
    if (pick["jersey"] === "half") top = slice(top, (v) => v.p[2], -1, 0.012);
    const over = lift(slice(top, y, 0.526, 0.61), (v) => lerp(0.0145, 0.0115, smooth((v.p[1] - 0.526) / 0.06)));
    put(over, [0, 0, 0], KIND.kit, (v) => o.jersey(v.uv[0], 0.02 + 0.12 * clamp((v.p[1] - 0.526) / 0.074)));
  }

  // ── head ──────────────────────────────────────────────────────────────────
  const HEAD = new Uint8Array([BI.head, 0, 0, 0]);
  const ONE = new Uint8Array([255, 0, 0, 0]);
  const band = o.arcade ? bandOf(pick, 0.0245, 1.25) : bandOf(pick);
  if (band) {
    const c = c3(band.color, "#f4f4f2");
    const n = [44, 30, 18][o.level]!;
    const prof: [number, number][] = [[-1.04, 0], [-0.9, 0.0024 * big ** 3], [0, 0.0032 * big ** 3], [0.9, 0.0024 * big ** 3], [1.04, 0]];
    const base = g.size;
    for (const [q, out] of prof)
      for (let j = 0; j <= n; j++) {
        const az = (j / n) * Math.PI * 2;
        const [h, mid] = [band.y(az) + q * band.half, band.y(az)];
        // Straight up and down, but leaning with his forehead.
        const [low, top] = [skull.clear(az, mid - band.half, mid), skull.clear(az, mid, mid + band.half)];
        const r = lerp(Math.max(low, top * 0.99), Math.min(low, Math.max(top, low * 0.95)), (q + 1) / 2) + (pick["band"] === "low" ? 0.0026 : 0.0006) + out * (band.half < 0.005 ? 0.7 : 1) + Math.min(0.0032, o.hair * 0.3);
        const [sx, cz] = [Math.sin(az), Math.cos(az)];
        g.add(HC[0] + sx * r, h, HC[2] + cz * r, sx * 0.95, q * 0.3, cz * 0.95, (j / n) * 0.35, 0.5 + q * 0.02, HEAD, ONE, 0, 235, 255, 128, KIND.gear, ...c, 0);
      }
    for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < n; j++) {
      const a = base + i * (n + 1) + j;
      const b = a + n + 1;
      g.ix.push(a, a + 1, b + 1, a, b + 1, b);
    }
    if (pick["band"] === "tie") {
      const k = skull.spot(Math.PI, skull.down(Math.PI, band.y(Math.PI)), 0.005);
      const paint = [...c, 0] as [number, number, number, number];
      for (const sd of [1, -1]) tube(g, [k, [k[0] + sd * 0.006, k[1] - 0.008, k[2] - 0.007], [k[0] + sd * 0.013, k[1] - 0.028, k[2] - 0.006], [k[0] + sd * 0.017, k[1] - 0.05, k[2] - 0.001]], () => 0.0024, 6, [0, 255, 128, KIND.gear], paint, { flat: 2.2 });
      tube(g, [[k[0], k[1] + 0.005, k[2]], [k[0], k[1] - 0.005, k[2]]], () => 0.0046, 7, [0, 255, 128, KIND.gear], paint);
    }
  }
  if (has("goggles")) {
    const c = c3(pick["gogglesC"], "#15171c");
    const paint = [...c, 0] as [number, number, number, number];
    const at = (az: number, h: number, off = 0.0062): V3 => {
      const r = Math.max(skull.clear(az, 0.929, 0.951 + (o.arcade ? 0.012 : 0)), Math.abs(az) < 0.75 ? 0.0635 : 0) + off * 0.55;
      return [HC[0] + Math.sin(az) * r, h, HC[2] + Math.cos(az) * r];
    };
    const sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
    const K = o.level === 2 ? 10 : 20;
    for (const sd of [-1, 1]) {
      const rim: V3[] = [];
      for (let k = 0; k <= K; k++) {
        const q = (k / K) * Math.PI * 2;
        rim.push(at(sd * (o.arcade ? 0.445 + 0.335 * sq(Math.cos(q)) : 0.37 + 0.25 * sq(Math.cos(q))), o.arcade ? 0.9435 + 0.0215 * sq(Math.sin(q)) : 0.9395 + 0.0112 * sq(Math.sin(q)), o.arcade ? 0.0105 : 0.0078));
      }
      tube(g, rim, () => (o.arcade ? 0.0036 : 0.0015), 6, [0, 255, 128, KIND.rubber], paint, { cap: false });
      // The lens.
      const lens = pick["goggles"] === "tint" ? ([0.012, 0.014, 0.02, 0] as const) : null;
      if (lens) {
        const mid = at(sd * (o.arcade ? 0.445 : 0.37), o.arcade ? 0.9435 : 0.9395, o.arcade ? 0.0125 : 0.0084);
        const l0 = g.add(...mid, sd * 0.35, 0, 0.94, 0, 0, HEAD, ONE, 0, 255, 255, 128, KIND.rubber, ...lens);
        const ring = rim.map((p) => g.add(...p, sd * 0.35, 0, 0.94, 0, 0, HEAD, ONE, 0, 255, 255, 128, KIND.rubber, ...lens));
        for (let k = 0; k < K; k++) sd > 0 ? g.ix.push(l0, ring[k + 1]!, ring[k]!) : g.ix.push(l0, ring[k]!, ring[k + 1]!);
      }
      const strap: V3[] = [];
      for (let k = 0; k <= 8; k++) strap.push(at(sd * lerp(o.arcade ? 0.76 : 0.62, Math.PI, k / 8), lerp(0.941, 0.946, k / 8), k < 2 ? 0.006 : 0.003 + Math.min(0.0065, o.hair * 0.5)));
      tube(g, strap, () => (o.arcade ? 0.0042 : 0.0021), 5, [0, 255, 128, KIND.gear], paint, { flat: 0.55 });
    }
    tube(g, [at(-0.13, 0.941, 0.0078), at(0, 0.942, 0.0052), at(0.13, 0.941, 0.0078)], () => (o.arcade ? 0.0032 : 0.0014), 6, [0, 255, 128, KIND.rubber], paint);
  }
  if (has("guard")) {
    const paint = [...c3(pick["guardC"], "#f4f4f2"), 0] as [number, number, number, number];
    const m = (az: number, h: number, off: number) => skull.spot(az, skull.down(az, h), off);
    if (pick["guard"] === "in") tube(g, [-0.2, -0.1, 0, 0.1, 0.2].map((a) => m(a, 0.9018, 0.0006)), () => 0.0016, 5, [0, 255, 128, KIND.rubber], paint);
    else tube(g, [m(0.12, 0.9018, 0), m(0.16, 0.8995, 0.006), m(0.2, 0.892, 0.0085), m(0.21, 0.885, 0.0075)], () => 0.0026, 6, [0, 255, 128, KIND.rubber], paint, { flat: 2 });
  }
}
