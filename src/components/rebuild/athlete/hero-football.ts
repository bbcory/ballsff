/**
 * Football's own pieces for the modelled player: the helmet with its cage, chin strap, visor and lining, and what is
 * painted on his jersey. All of it goes into the body's one mesh (hero.ts), so a man in full uniform is one draw.
 * Lengths are heights, on the resting head (its middle is `C`). Colors are paint, so they are fixed values.
 */
import * as THREE from "three";
import { BI } from "./athlete";
import { KIND, lerp, type Sheet, smooth, tube, type V3 } from "./hero-mesh";

export interface FootballKit {
  pants: string;
  /** Down the side of the pants. */
  stripe: string;
  sock: string;
  glove: string;
  /** Glove color is his skin: bare hands. */
  bare?: boolean;
  /** Arcade man: a long tight sleeve under the jersey, a color for his own left and right arm. */
  sleeves?: { l?: string; r?: string };
  /** Team paint for the shell (body3d.ts paintHelmet), or null when he holds it: a bare head. */
  helmet: CanvasImageSource | null;
  cage: string;
  visor?: string | null;
  /** Letters on the jersey: fill and outline. */
  ink: string;
  outline: string;
}

const C: V3 = [0, 0.94, 0.0145];
const R: V3 = [0.0675, 0.078, 0.0815];
const HEAD = new Uint8Array([BI.head, 0, 0, 0]);
const ONE = new Uint8Array([255, 0, 0, 0]);

/** How far down the shell comes, going round from the face (0) to the back (π), as an elevation. */
function hem(a: number): number {
  const k = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  // Over the brow, down in front of the ear to the jaw, up a touch behind it, level round the back.
  return 0.34 - smooth((k - 0.7) / 0.26) * 1.0 - smooth((k - 0.95) / 0.3) * 0.24 + smooth((k - 1.55) / 0.6) * 0.3 - smooth((k - 2.4) / 0.6) * 0.06;
}
function onShell(a: number, el: number, off = 0): V3 {
  const [ce, se] = [Math.cos(el), Math.sin(el)];
  const back = 1 + 0.06 * Math.max(0, -Math.cos(a)) * ce;
  const tuck = 1 - 0.11 * Math.max(0, -se) * Math.abs(Math.sin(a));
  // A raised spine over the top, and flatter sides, the way real shells are pressed.
  const x = Math.sin(a) * ce;
  const spine = 0.0016 * smooth((0.2 - Math.abs(x)) / 0.05) * smooth((se + 0.1) / 0.4);
  const sq = 1 + 0.035 * Math.sin(2 * Math.abs(a)) ** 2 * ce;
  const k = 1 + (off + spine) / 0.075;
  return [C[0] + x * R[0] * tuck * sq * k, C[1] + se * R[1] * k, C[2] + Math.cos(a) * ce * R[2] * back * sq * k];
}

export function helmet(g: Sheet, art: (s: number, t: number) => [number, number], kit: FootballKit, level: 0 | 1 | 2) {
  const [NA, NE] = ([[56, 18], [40, 12], [24, 7]] as [number, number][])[level]!;
  const flat = (p: V3, n: V3, k: number, c: V3) => g.add(...p, ...n, 0, 0, HEAD, ONE, 0, 235, 255, 255, k, ...c, 0);
  const rgb = (hex: string): V3 => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  };
  const dark: V3 = [0.012, 0.013, 0.016];
  // The shell, its rolled edge, and the dark lining inside.
  for (const inside of [false, true]) {
    if (inside && level === 2) continue;
    const base = g.size;
    const rows = inside ? 4 : NE;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= NA; j++) {
        // (Starts and ends at the face, where the picture does.)
        const a = (j / NA) * Math.PI * 2;
        const e0 = hem(a);
        const el = inside ? lerp(e0, Math.PI / 2, (i / rows) ** 1.2 * 0.9) : lerp(Math.PI / 2, e0, i / rows);
        const p = onShell(a, el, inside ? -0.0042 * smooth(i / 1.2) : 0);
        const d = [(p[0] - C[0]) / R[0] ** 2, (p[1] - C[1]) / R[1] ** 2, (p[2] - C[2]) / R[2] ** 2] as V3;
        const l = Math.hypot(...d) * (inside ? -1 : 1);
        const n: V3 = [d[0] / l, d[1] / l, d[2] / l];
        if (inside) flat(p, n, KIND.gear, dark);
        else {
          // The picture runs from the middle of his face round and back, crown at the top.
          const [s, t] = art(j / NA, 0.5 + el / Math.PI);
          const shade = 160 + 95 * smooth((i === rows ? 0 : 1) + 0.2);
          g.add(...p, ...n, s, t, HEAD, ONE, 0, shade, 255, 255, KIND.shell);
        }
      }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < NA; j++) {
        const a = base + i * (NA + 1) + j;
        const b = a + NA + 1;
        g.ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  // Edge trim.
  if (level < 2) {
    const rim: V3[] = [];
    for (let j = 0; j <= NA; j++) {
      const a = (j / NA - 0.5) * Math.PI * 2;
      rim.push(onShell(a, hem(a), 0));
    }
    tube(g, rim, () => 0.0014, 5, [0, 255, 255, KIND.rubber], [...dark, 0], { cap: false });
  }
  // Ear holes and vents.
  const spotOn = (a: number, el: number, ra: number, re: number) => {
    const mid = onShell(a, el, 0.0007);
    const n: V3 = [Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)];
    const m = flat(mid, n, KIND.gear, dark);
    const ring: number[] = [];
    for (let k = 0; k < 10; k++) ring.push(flat(onShell(a + Math.cos((k / 10) * 6.283) * ra, el + Math.sin((k / 10) * 6.283) * re, 0.0007), n, KIND.gear, dark));
    for (let k = 0; k < 10; k++) g.ix.push(m, ring[k]!, ring[(k + 1) % 10]!);
  };
  for (const s of [-1, 1]) {
    spotOn(s * 1.62, -0.2, 0.115, 0.115);
    if (level < 2) for (const [a, e] of [[0.62, 0.92], [2.3, 0.72], [2.62, 0.3]] as const) spotOn(s * a, e, 0.085, 0.03);
  }
  // The cage: bars bent round his face, uprights, and where it clips on.
  const cg: [number, number, number, number] = [...rgb(kit.cage), 0];
  const N = [14, 10, 6][level]!;
  const S = [7, 5, 4][level]!;
  const bar = (y0: number, y1: number, out: number, side: number, wide = 1.18, r = 0.00235) => {
    const pts: V3[] = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1;
      const a = u * wide;
      const k = Math.abs(u) ** 2.2;
      pts.push([Math.sin(a) * side, lerp(y0, y1, k), C[2] + Math.cos(a) * out]);
    }
    tube(g, pts, () => r, S, [0, 255, 255, KIND.rubber], cg, { cap: false });
  };
  bar(0.925, 0.93, 0.104, 0.0705);
  bar(0.903, 0.912, 0.109, 0.071);
  bar(0.88, 0.893, 0.106, 0.069, 1.12, 0.0026);
  if (level < 2) bar(0.8915, 0.9025, 0.1085, 0.0705, 0.5);
  const up = (x: number, top: number) => tube(g, [[x * 0.9, top, C[2] + 0.0835], [x, 0.944, C[2] + 0.095], [x * 1.05, 0.925, C[2] + 0.1005], [x * 1.05, 0.903, C[2] + 0.1055], [x, 0.88, C[2] + 0.1025]], () => 0.00225, S, [0, 255, 255, KIND.rubber], cg, { cap: false });
  up(-0.021, 0.968);
  up(0.021, 0.968);
  for (const s of [-1, 1]) {
    tube(g, [[s * 0.0655, 0.93, 0.041], [s * 0.0675, 0.912, 0.043], [s * 0.0655, 0.892, 0.047]], () => 0.0023, S, [0, 255, 255, KIND.rubber], cg, { cap: false });
    if (level < 2) tube(g, [[s * 0.0676, 0.9225, 0.029], [s * 0.0695, 0.9225, 0.029]], () => 0.0042, 7, [0, 255, 255, KIND.rubber], [0.5, 0.51, 0.53, 0]);
    // Chin strap: two straps and the cup.
    const w: [number, number, number, number] = [0.72, 0.72, 0.7, 0];
    tube(g, [[s * 0.062, 0.902, 0.034], [s * 0.053, 0.887, 0.058], [s * 0.028, 0.8755, 0.082], [s * 0.01, 0.872, 0.0905]], () => 0.0028, S, [0, 255, 255, KIND.gear], w, { flat: 0.5, cap: false });
  }
  {
    const base = flat([0, 0.8712, 0.0965], [0, -0.2, 0.98], KIND.gear, [0.7, 0.7, 0.68]);
    const ring: number[] = [];
    for (let k = 0; k < 10; k++) {
      const q = (k / 10) * 6.283;
      ring.push(flat([Math.cos(q) * 0.0155, 0.8712 + Math.sin(q) * 0.0082, 0.0895 - Math.abs(Math.cos(q)) * 0.0045], [Math.cos(q) * 0.7, Math.sin(q) * 0.7, 0.4], KIND.gear, [0.62, 0.62, 0.6]));
    }
    for (let k = 0; k < 10; k++) g.ix.push(base, ring[k]!, ring[(k + 1) % 10]!);
  }
  if (kit.visor) {
    const c = rgb(kit.visor);
    const base = g.size;
    const M = [18, 12, 8][level]!;
    for (const [y, out] of [[0.9655, 0.0865], [0.947, 0.0925], [0.9285, 0.0965]] as const)
      for (let i = 0; i <= M; i++) {
        const a = ((i / M) * 2 - 1) * 0.98;
        flat([Math.sin(a) * 0.069, y, C[2] + Math.cos(a) * out], [Math.sin(a), 0.15, Math.cos(a)], KIND.glass, c);
      }
    for (let r = 0; r < 2; r++) for (let i = 0; i < M; i++) {
      const a = base + r * (M + 1) + i;
      g.ix.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2);
    }
  }
}

/** Which paint a piece of his skin takes under a football uniform: -1 = never seen. */
export function skinUnder(y: number, bone: number, kit: FootballKit, covered: boolean): number {
  if (HANDS.has(bone) && !kit.bare) return 1;
  if (LEGS.has(bone)) return y > 0.29 ? -1 : 2;
  if (BODY.has(bone) && y < 0.8) return -1;
  if (covered && y > 0.978) return -1;
  return 0;
}
const HANDS = new Set<number>([BI.handp, BI.handn, BI.fingp, BI.fingn]);
const LEGS = new Set<number>([BI.thighp, BI.thighn, BI.shinp, BI.shinn, BI.footp, BI.footn, BI.toep, BI.toen, BI.hips]);
const BODY = new Set<number>([BI.spine, BI.chest]);

/** Number front and back, his name across the shoulders. `into` places the jersey in the picture. */
export function letterJersey(c: CanvasRenderingContext2D, w: number, h: number, num: string, name: string, font: string, kit: FootballKit) {
  const word = (t: string, x: number, y: number, px: number, max: number, line: number) => {
    c.save();
    c.translate(x, y);
    c.font = `800 ${px}px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const m = c.measureText(t).width;
    c.scale(Math.min(1.1, max / Math.max(1, m)), 1);
    c.shadowColor = "rgba(0,0,0,0.4)";
    c.shadowBlur = px * 0.02;
    c.shadowOffsetY = px * 0.012;
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = kit.outline;
      c.strokeText(t, 0, 0);
    }
    c.fillStyle = kit.ink;
    c.fillText(t, 0, 0);
    c.restore();
  };
  word(num, w * 0.25, h * 0.5, 520, 470, 40);
  word(num, w * 0.75, h * 0.54, 610, 540, 44);
  if (name.length > 1) word(name, w * 0.75, h * 0.2, 124, 640, 0);
}
