/**
 * Arcade football, everything painted on a canvas: block letters, the marks on the grass, the crowd's cut-outs and what the
 * screens show. Used by arcade-stadium.ts only (docs/arcade-style.md). Nothing here is downloaded.
 *
 * Most of these pictures are masks, not colors: red, green and blue each say "how much of paint one, two and three goes
 * here", and the shader picks the paints. That keeps one picture good for every team, and edges stay sharp at any size.
 */
/* eslint-disable @typescript-eslint/no-unused-expressions -- short one-line drawing steps, as in the other painters here */
import * as THREE from "three";

import { FIELD_W } from "@/lib/rebuild/play/design";

import type { Kit } from "./draw";

export type Ctx = CanvasRenderingContext2D;
export const HALF = FIELD_W / 2;

export function canvasOf(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement("canvas");
  cv.width = Math.round(w);
  cv.height = Math.round(h);
  return [cv, cv.getContext("2d") as Ctx];
}
/** Evenly scattered numbers from 0 to 1, the same ones every time. */
export const scatter = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------------------------------------------------------------- team colors

/** A team's color as arcade paint: the same hue, pushed to where it reads as a color under the lights. Greys stay grey. */
export function punch(hex: string, lo = 0.34, hi = 0.58): THREE.Color {
  const c = new THREE.Color(hex);
  const h = { h: 0, s: 0, l: 0 };
  c.getHSL(h, THREE.SRGBColorSpace);
  if (h.s < 0.14)
    return c.setHSL(h.h, h.s, Math.max(0.16, Math.min(0.94, h.l)), THREE.SRGBColorSpace);
  return c.setHSL(
    h.h,
    Math.min(0.96, h.s * 1.12 + 0.08),
    Math.max(lo, Math.min(hi, h.l)),
    THREE.SRGBColorSpace,
  );
}
export const css = (c: THREE.Color) => `#${c.getHexString(THREE.SRGBColorSpace)}`;
export const lumOf = (c: THREE.Color) => {
  const s = c.clone().convertLinearToSRGB();
  return 0.299 * s.r + 0.587 * s.g + 0.114 * s.b;
};
export interface Teams {
  home: THREE.Color;
  home2: THREE.Color;
  away: THREE.Color;
  /** The end zones: yours (behind the offense), then theirs. */
  near: THREE.Color;
  far: THREE.Color;
  nearName: string;
  farName: string;
  homeName: string;
  awayName: string;
  mark: string;
  awayMark: string;
}
/** Who's at home, who isn't, and what to call them (the test pages leave most of it out). */
export function teamsOf(kit: Kit): Teams {
  const own = kit.own?.c ?? kit.oc;
  const home = kit.mid?.c ?? own;
  const mineHome = home === own;
  const [nearName, farName] = [
    (kit.own?.name ?? "Home").toUpperCase(),
    (kit.ezName || "Visitors").toUpperCase(),
  ];
  const away = mineHome ? (kit.ez === home ? kit.dc : kit.ez) : own;
  const accent = kit.oc2 && mineHome && !kit.swap ? kit.oc2 : "#ffd21f";
  let home2 = punch(accent, 0.5, 0.97);
  if (Math.abs(lumOf(home2) - lumOf(punch(home))) < 0.18) home2 = new THREE.Color("#ffffff");
  const ab = (n: string) =>
    n
      .replace(/[^A-Z ]/g, "")
      .split(" ")
      .map((w) => w[0] ?? "")
      .join("")
      .slice(0, 3) || "BB";
  // (`swap`: you're the defense. The names and colors follow the end zones, the letters don't: yours come first as ever.)
  const abs = kit.swap ? [kit.abs?.[1], kit.abs?.[0]] : kit.abs;
  const [mine, theirs] = [abs?.[0] ?? ab(nearName), abs?.[1] ?? ab(farName)];
  return {
    home: punch(home),
    home2,
    away: punch(away),
    near: punch(own),
    far: punch(kit.ez),
    nearName,
    farName,
    homeName: mineHome ? nearName : farName,
    awayName: mineHome ? farName : nearName,
    mark: (kit.mid?.ab ?? "BB").toUpperCase(),
    awayMark: (mineHome ? theirs : mine).toUpperCase(),
  };
}

// ---------------------------------------------------------------- block letters

type Line = readonly (readonly [number, number])[];
/** Block letters, as strokes on a grid six high (cut corners, like a painted jersey number). First number: how wide. */
const O: Line = [
  [1, 0],
  [3, 0],
  [4, 1],
  [4, 5],
  [3, 6],
  [1, 6],
  [0, 5],
  [0, 1],
  [1, 0],
  [2, 0],
];
const GLYPHS: Record<string, readonly [number, ...Line[]]> = {
  A: [
    4,
    [
      [0, 6],
      [0, 1],
      [1, 0],
      [3, 0],
      [4, 1],
      [4, 6],
    ],
    [
      [0, 3.7],
      [4, 3.7],
    ],
  ],
  B: [
    4,
    [
      [1, 0],
      [3, 0],
      [4, 1],
      [4, 2.1],
      [3.1, 3],
      [4, 3.9],
      [4, 5],
      [3, 6],
      [0, 6],
      [0, 0],
      [1, 0],
    ],
    [
      [0, 3],
      [3.1, 3],
    ],
  ],
  C: [
    4,
    [
      [4, 1.7],
      [4, 1],
      [3, 0],
      [1, 0],
      [0, 1],
      [0, 5],
      [1, 6],
      [3, 6],
      [4, 5],
      [4, 4.3],
    ],
  ],
  D: [
    4,
    [
      [1, 0],
      [3, 0],
      [4, 1],
      [4, 5],
      [3, 6],
      [0, 6],
      [0, 0],
      [1, 0],
    ],
  ],
  E: [
    3.7,
    [
      [3.7, 0],
      [0, 0],
      [0, 6],
      [3.7, 6],
    ],
    [
      [0, 3],
      [3, 3],
    ],
  ],
  F: [
    3.7,
    [
      [3.7, 0],
      [0, 0],
      [0, 6],
    ],
    [
      [0, 3],
      [3, 3],
    ],
  ],
  G: [
    4,
    [
      [4, 1.6],
      [4, 1],
      [3, 0],
      [1, 0],
      [0, 1],
      [0, 5],
      [1, 6],
      [3, 6],
      [4, 5],
      [4, 3.4],
      [2.5, 3.4],
    ],
  ],
  H: [
    4,
    [
      [0, 0],
      [0, 6],
    ],
    [
      [4, 0],
      [4, 6],
    ],
    [
      [0, 3],
      [4, 3],
    ],
  ],
  I: [
    0,
    [
      [0, 0],
      [0, 6],
    ],
  ],
  J: [
    3.6,
    [
      [3.6, 0],
      [3.6, 5],
      [2.6, 6],
      [1, 6],
      [0, 5],
      [0, 4.2],
    ],
  ],
  K: [
    4,
    [
      [0, 0],
      [0, 6],
    ],
    [
      [4, 0],
      [0.7, 3.3],
    ],
    [
      [1.6, 2.6],
      [4, 6],
    ],
  ],
  L: [
    3.6,
    [
      [0, 0],
      [0, 6],
      [3.6, 6],
    ],
  ],
  M: [
    5.2,
    [
      [0, 6],
      [0, 0],
      [2.6, 3.6],
      [5.2, 0],
      [5.2, 6],
    ],
  ],
  N: [
    4.2,
    [
      [0, 6],
      [0, 0],
      [4.2, 6],
      [4.2, 0],
    ],
  ],
  O: [4, O],
  P: [
    4,
    [
      [0, 6],
      [0, 0],
      [3, 0],
      [4, 1],
      [4, 2.6],
      [3, 3.6],
      [0, 3.6],
    ],
  ],
  Q: [
    4,
    O,
    [
      [2.5, 4.3],
      [4.2, 6.3],
    ],
  ],
  R: [
    4,
    [
      [0, 6],
      [0, 0],
      [3, 0],
      [4, 1],
      [4, 2.4],
      [3, 3.4],
      [0, 3.4],
    ],
    [
      [2.1, 3.4],
      [4, 6],
    ],
  ],
  S: [
    4,
    [
      [4, 1.5],
      [4, 1],
      [3, 0],
      [1, 0],
      [0, 1],
      [0, 2],
      [1, 3],
      [3, 3],
      [4, 4],
      [4, 5],
      [3, 6],
      [1, 6],
      [0, 5],
      [0, 4.5],
    ],
  ],
  T: [
    4.2,
    [
      [0, 0],
      [4.2, 0],
    ],
    [
      [2.1, 0],
      [2.1, 6],
    ],
  ],
  U: [
    4,
    [
      [0, 0],
      [0, 5],
      [1, 6],
      [3, 6],
      [4, 5],
      [4, 0],
    ],
  ],
  V: [
    4.4,
    [
      [0, 0],
      [2.2, 6],
      [4.4, 0],
    ],
  ],
  W: [
    6.2,
    [
      [0, 0],
      [1.4, 6],
      [3.1, 1.6],
      [4.8, 6],
      [6.2, 0],
    ],
  ],
  X: [
    4.2,
    [
      [0, 0],
      [4.2, 6],
    ],
    [
      [4.2, 0],
      [0, 6],
    ],
  ],
  Y: [
    4.2,
    [
      [0, 0],
      [2.1, 3],
      [4.2, 0],
    ],
    [
      [2.1, 3],
      [2.1, 6],
    ],
  ],
  Z: [
    4,
    [
      [0, 0],
      [4, 0],
      [0, 6],
      [4, 6],
    ],
  ],
  "0": [4, O],
  "1": [
    2.6,
    [
      [0, 0.9],
      [1.3, 0],
      [1.3, 6],
    ],
    [
      [0, 6],
      [2.6, 6],
    ],
  ],
  "2": [
    4,
    [
      [0, 1.6],
      [0, 1],
      [1, 0],
      [3, 0],
      [4, 1],
      [4, 2.3],
      [0, 6],
      [4, 6],
    ],
  ],
  "3": [
    4,
    [
      [0, 0],
      [3, 0],
      [4, 1],
      [4, 2.1],
      [3.1, 3],
      [4, 3.9],
      [4, 5],
      [3, 6],
      [0, 6],
    ],
    [
      [1.5, 3],
      [3.1, 3],
    ],
  ],
  "4": [
    4,
    [
      [3.1, 6],
      [3.1, 0],
      [0, 4.1],
      [4, 4.1],
    ],
  ],
  "5": [
    4,
    [
      [4, 0],
      [0, 0],
      [0, 2.6],
      [3, 2.6],
      [4, 3.6],
      [4, 5],
      [3, 6],
      [1, 6],
      [0, 5],
      [0, 4.6],
    ],
  ],
  "6": [
    4,
    [
      [4, 1.4],
      [4, 1],
      [3, 0],
      [1, 0],
      [0, 1],
      [0, 5],
      [1, 6],
      [3, 6],
      [4, 5],
      [4, 3.7],
      [3, 2.7],
      [0, 2.7],
    ],
  ],
  "7": [
    4,
    [
      [0, 0],
      [4, 0],
      [1.6, 6],
    ],
  ],
  "8": [
    4,
    [
      [1, 0],
      [3, 0],
      [4, 1],
      [4, 2.1],
      [3.1, 3],
      [4, 3.9],
      [4, 5],
      [3, 6],
      [1, 6],
      [0, 5],
      [0, 3.9],
      [0.9, 3],
      [0, 2.1],
      [0, 1],
      [1, 0],
      [2, 0],
    ],
    [
      [0.9, 3],
      [3.1, 3],
    ],
  ],
  "9": [
    4,
    [
      [0, 4.6],
      [0, 5],
      [1, 6],
      [3, 6],
      [4, 5],
      [4, 1],
      [3, 0],
      [1, 0],
      [0, 1],
      [0, 2.3],
      [1, 3.3],
      [4, 3.3],
    ],
  ],
  "-": [
    2.4,
    [
      [0, 3],
      [2.4, 3],
    ],
  ],
  "'": [
    0,
    [
      [0, 0],
      [0, 1],
    ],
  ],
  ".": [
    0,
    [
      [0, 5.9],
      [0, 6],
    ],
  ],
  "!": [
    0,
    [
      [0, 0],
      [0, 3.8],
    ],
    [
      [0, 5.9],
      [0, 6],
    ],
  ],
};
export interface Block {
  /** From the top of a letter to its foot. */
  tall: number;
  /** Squeezed to fit inside this. */
  max?: number;
  /** And stretched out to it, up to a half wider. */
  fill?: boolean;
  /** Stroke, on the grid of six (1.45 = heavy). */
  heavy?: number;
  /** Leaning forward (0.16 = like speed lettering). */
  lean?: number;
  gap?: number;
}
/** How wide a word would be, on the grid. */
function widthOf(text: string, heavy: number, gap: number) {
  let w = 0;
  for (const ch of text) w += ch === " " ? 2.6 : (GLYPHS[ch]?.[0] ?? 0) + heavy + gap;
  return Math.max(0.1, w - gap);
}
/** A word in block letters, centred on x, y. Each layer is a color and how far it reaches past the letters (in the canvas's own units). */
export function blockText(
  c: Ctx,
  text: string,
  x: number,
  y: number,
  o: Block,
  layers: readonly (readonly [string, number, number?, number?])[],
) {
  const heavy = o.heavy ?? 1.45;
  const gap = o.gap ?? 0.55;
  const k = o.tall / (6 + heavy);
  const w = widthOf(text, heavy, gap) * k;
  const squeeze = o.max && (o.fill || w > o.max) ? Math.min(1.5, o.max / w) : 1;
  for (const [color, out, dx = 0, dy = 0] of layers) {
    c.save();
    c.translate(x + dx, y + dy);
    c.transform(squeeze, 0, -(o.lean ?? 0), 1, 0, 0);
    c.scale(k, k);
    c.translate(-widthOf(text, heavy, gap) / 2 + heavy / 2, -3);
    c.lineJoin = "miter";
    c.miterLimit = 2.4;
    c.lineCap = "square";
    c.strokeStyle = color;
    c.lineWidth = heavy + (out * 2) / k;
    let at = 0;
    for (const ch of text) {
      if (ch === " ") {
        at += 2.6;
        continue;
      }
      const g = GLYPHS[ch];
      if (!g) continue;
      const [gw, ...lines] = g;
      c.beginPath();
      for (const l of lines as Line[])
        l.forEach(([px, py], i) => (i ? c.lineTo(at + px, py) : c.moveTo(at + px, py)));
      c.stroke();
      at += gw + heavy + gap;
    }
    c.restore();
  }
}

/** A star with cut points. */
export function star(c: Ctx, x: number, y: number, r: number, inner = 0.46, points = 5) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const q = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
}

// ---------------------------------------------------------------- the grass

const [ONE, TWO, THREE_] = ["#ff0000", "#00ff00", "#0000ff"] as const;

/** Paint on the grass that isn't a plain line: numbers, end-zone names, the mark at midfield. Red = white paint, green = its dark edge, blue = the home color. */
export function paintMarks(
  t: Teams,
  crest: "shield" | "ring" | "diamond" | "star" = "shield",
): HTMLCanvasElement {
  const P = 24; // dots per yard
  const [cv, c] = canvasOf(FIELD_W * P, 120 * P);
  c.fillStyle = "#000";
  c.fillRect(0, 0, cv.width, cv.height);
  const yOf = (abs: number) => (110 - abs) * P;
  // Each paint only ever adds to its own channel, so an edge stays under the letter it belongs to.
  c.globalCompositeOperation = "lighter";
  // Numbers: twice what they were, one digit either side of the line, an arrow toward the nearer goal.
  for (let yd = 10; yd < 100; yd += 10) {
    const text = String(yd <= 50 ? yd : 100 - yd);
    for (const left of [true, false]) {
      c.save();
      c.translate((left ? 7.4 : FIELD_W - 7.4) * P, yOf(yd));
      c.rotate(left ? Math.PI / 2 : -Math.PI / 2);
      const digit = (ch: string, x: number) =>
        blockText(c, ch, x * P, 0, { tall: 3.4 * P, heavy: 1.6 }, [
          [TWO, 0.075 * P],
          [ONE, 0],
        ]);
      digit(text[0] as string, -1.65);
      digit(text[1] as string, 1.65);
      if (yd !== 50) {
        const s = (yd > 50 ? -1 : 1) * (left ? 1 : -1);
        for (const [col, o] of [
          [TWO, 0.07],
          [ONE, 0],
        ] as const) {
          c.fillStyle = c.strokeStyle = col;
          c.lineWidth = o * 2 * P;
          c.lineJoin = "bevel";
          c.beginPath();
          c.moveTo(s * P * 4.35, 0);
          c.lineTo(s * P * 3.5, -P * 0.6);
          c.lineTo(s * P * 3.5, P * 0.6);
          c.closePath();
          c.fill();
          if (o) c.stroke();
        }
      }
      c.restore();
    }
  }
  // End-zone names, wall to wall.
  for (const far of [true, false]) {
    const word = far ? t.farName : t.nearName;
    blockText(
      c,
      word,
      cv.width / 2,
      yOf(far ? 105 : -5),
      { tall: 6.9 * P, max: cv.width * 0.9, heavy: 1.75, gap: word.length > 9 ? 0.6 : 1 },
      [
        [TWO, 0.2 * P, 0, 0.08 * P],
        [ONE, 0],
      ],
    );
  }
  // Midfield: a shield, and the home side's letters across it.
  const [mx, my] = [cv.width / 2, yOf(50)];
  const shield = (r: number) => {
    c.beginPath();
    if (crest === "ring") return void c.ellipse(mx, my, r * 1.14, r * 1.02, 0, 0, Math.PI * 2);
    if (crest === "diamond") {
      for (const [x, y] of [
        [-1.72, 0],
        [-1.45, -0.24],
        [0, -1.12],
        [1.45, -0.24],
        [1.72, 0],
        [1.45, 0.24],
        [0, 1.12],
        [-1.45, 0.24],
      ] as const)
        c.lineTo(mx + x * r, my + y * r);
      return c.closePath();
    }
    if (crest === "star") return star(c, mx, my, r * 1.62, 0.66);
    for (const [x, y] of [
      [-1, -0.62],
      [-0.72, -0.9],
      [0.72, -0.9],
      [1, -0.62],
      [1, 0.2],
      [0.62, 0.72],
      [0, 1.02],
      [-0.62, 0.72],
      [-1, 0.2],
    ] as const)
      c.lineTo(mx + x * r * 1.08, my + y * r);
    c.closePath();
  };
  c.fillStyle = TWO;
  shield(6.75 * P);
  c.fill();
  c.fillStyle = ONE;
  shield(6.45 * P);
  c.fill();
  // (Blue wins over red in the shader, so the home color lies on top of the white rim.)
  c.fillStyle = THREE_;
  shield(5.75 * P);
  c.fill();
  c.globalCompositeOperation = "source-over";
  blockText(c, t.mark, mx, my - 0.35 * P, { tall: 5.6 * P, max: 9.6 * P, heavy: 1.8 }, [
    [TWO, 0.2 * P, 0, 0.08 * P],
    [ONE, 0],
  ]);
  return cv;
}

// ---------------------------------------------------------------- the crowd

export const FAN_W = 96;
export const FAN_H = 144;
export const FAN_KINDS = 16;
/**
 * The people in the stands: sixteen of them, each sitting (top row) and on his feet with his arms up (bottom row). Red = what he
 * wears, green = skin, blue = the extra (cap, foam finger, sign); black = hair and outlines. Two steps of light, no more.
 */
export function paintFans(): HTMLCanvasElement {
  const [cv, c] = canvasOf(FAN_W * FAN_KINDS, FAN_H * 2);
  const [S, K, A] = [
    (v: number) => `rgb(${v * 255},0,0)`,
    (v: number) => `rgb(0,${v * 255},0)`,
    (v: number) => `rgb(0,0,${v * 255})`,
  ];
  const INK = "#000000";
  c.lineCap = c.lineJoin = "round";
  for (let k = 0; k < FAN_KINDS; k++)
    for (const up of [false, true]) {
      c.save();
      c.beginPath();
      c.rect(k * FAN_W + 1, (up ? FAN_H : 0) + 1, FAN_W - 2, FAN_H - 2);
      c.clip();
      c.translate(k * FAN_W + FAN_W / 2, up ? FAN_H : 0);
      const top = up ? 38 : 46;
      const bare = k === 5;
      const [lit, dim] = bare ? [K(1), K(0.6)] : [S(1), S(0.52)];
      const limb = (pts: readonly (readonly [number, number])[], w: number, col: string) => {
        for (const [style, width] of [
          [INK, w + 7],
          [col, w],
        ] as const) {
          c.strokeStyle = style;
          c.lineWidth = width;
          c.beginPath();
          pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.stroke();
        }
      };
      const ball = (x: number, y: number, r: number, col: string) => {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(x, y, r + 3.2, 0, 7);
        c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      };
      const sh = top + 27;
      const arms = (raised: boolean) => {
        for (const s of [-1, 1]) {
          const mine = raised && !(k % 4 === 1 && s < 0);
          if (mine) {
            const reach = k % 3 === 0 ? 40 : 34;
            limb(
              [
                [s * 21, sh + 9],
                [s * 33, sh - 6],
                [s * reach, sh - 32],
              ],
              12,
              s < 0 ? K(1) : K(0.66),
            );
            limb(
              [
                [s * 21, sh + 9],
                [s * 30, sh - 1],
              ],
              16,
              s < 0 ? lit : dim,
            );
            ball(s * reach, sh - 36, 8, s < 0 ? K(1) : K(0.8));
          } else {
            limb(
              [
                [s * 24, sh + 10],
                [s * 31, sh + 34],
                [s * 14, sh + 47],
              ],
              12,
              s < 0 ? K(1) : K(0.66),
            );
            limb(
              [
                [s * 24, sh + 10],
                [s * 30, sh + 26],
              ],
              16,
              s < 0 ? lit : dim,
            );
          }
        }
      };
      if (up) arms(true);
      // Body: lit on the left, a hard step to the shade side.
      c.fillStyle = INK;
      c.beginPath();
      c.roundRect(-30, sh - 6, 60, 110, 20);
      c.fill();
      c.save();
      c.beginPath();
      c.roundRect(-26.5, sh - 2.5, 53, 110, 17);
      c.clip();
      c.fillStyle = lit;
      c.fillRect(-30, sh - 10, 60, 120);
      c.fillStyle = dim;
      c.beginPath();
      c.moveTo(8, sh - 10);
      c.lineTo(40, sh - 10);
      c.lineTo(40, sh + 120);
      c.lineTo(-2, sh + 120);
      c.closePath();
      c.fill();
      // Something on the front of it: a number, a stripe, a chevron, or nothing.
      c.fillStyle = c.strokeStyle = bare ? S(1) : A(0.95);
      c.lineWidth = 8;
      if (k % 5 === 0) c.fillRect(-30, sh + 26, 60, 12);
      else if (k % 5 === 1)
        blockText(c, String([12, 7, 88, 24][k % 4]), 0, sh + 30, { tall: 27, heavy: 1.7 }, [
          [A(0.95), 0],
        ]);
      else if (k % 5 === 3)
        (c.beginPath(),
          c.moveTo(-32, sh + 14),
          c.lineTo(0, sh + 36),
          c.lineTo(32, sh + 14),
          c.stroke());
      c.restore();
      if (!up) arms(false);
      // Head, big, with the shade side and a grin when he's on his feet.
      ball(0, top, 17.5, K(1));
      c.save();
      c.beginPath();
      c.arc(0, top, 17.5, 0, 7);
      c.clip();
      c.fillStyle = K(0.64);
      c.beginPath();
      c.arc(26, top + 6, 24, 0, 7);
      c.fill();
      c.fillStyle = INK;
      for (const s of [-1, 1])
        (c.beginPath(), c.ellipse(s * 6, top + 1, 2.4, 3.6, 0, 0, 7), c.fill());
      c.beginPath();
      if (up) (c.ellipse(0, top + 9, 6.5, 5.5, 0, 0, 7), c.fill());
      else
        ((c.lineWidth = 2.6),
          (c.strokeStyle = INK),
          c.moveTo(-4, top + 9),
          c.lineTo(4, top + 9),
          c.stroke());
      c.restore();
      if (k === 10) {
        c.strokeStyle = INK;
        c.lineWidth = 2.6;
        for (const s of [-1, 1]) (c.beginPath(), c.arc(s * 6.5, top + 1, 5.6, 0, 7), c.stroke());
        c.beginPath();
        c.moveTo(-1.5, top);
        c.lineTo(1.5, top);
        c.stroke();
      }
      if (k === 11) {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(0, top + 3, 17.5, 0.12 * Math.PI, 0.88 * Math.PI);
        c.lineTo(-9, top + 9);
        c.quadraticCurveTo(0, top + 3, 9, top + 9);
        c.fill();
      }
      // Hair, caps and the rest.
      c.fillStyle = INK;
      const cap = (col: string, brim: boolean) => {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(0, top - 3, 21.5, Math.PI, 0);
        c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.arc(0, top - 4, 18.5, Math.PI, 0);
        c.fill();
        c.fillStyle = INK;
        if (brim) (c.beginPath(), c.roundRect(-23, top - 7, 46, 8, 4), c.fill());
        c.fillStyle = col;
        if (brim) (c.beginPath(), c.roundRect(-20, top - 6, 40, 4, 2), c.fill());
      };
      if (k === 1 || k === 6 || k === 8 || k === 13) cap(k === 8 ? S(0.9) : A(1), true);
      else if (k === 4) (cap(A(0.9), false), ball(0, top - 25, 5.5, A(1)));
      else if (k === 14) {
        // Nothing on top.
      } else if (k === 15) {
        c.beginPath();
        c.arc(0, top - 4, 20, Math.PI, 0);
        c.lineTo(15, top - 8);
        c.lineTo(-15, top - 8);
        c.fill();
        c.beginPath();
        c.ellipse(21, top + 4, 7.5, 17, -0.35, 0, 7);
        c.fill();
      } else if (k === 2 || k === 9 || k === 12) {
        // Long hair either side of the face.
        c.beginPath();
        c.arc(0, top - 3, 21, Math.PI, 0);
        c.lineTo(23, top + 24);
        c.lineTo(14, top + 24);
        c.lineTo(15, top - 5);
        c.lineTo(-15, top - 5);
        c.lineTo(-14, top + 24);
        c.lineTo(-23, top + 24);
        c.fill();
      } else {
        c.beginPath();
        c.arc(0, top - 4, 20, Math.PI * (k === 7 ? 0.9 : 1), Math.PI * (k === 7 ? 0.1 : 0));
        c.lineTo(15, top - 8);
        c.lineTo(-15, top - 8);
        c.fill();
      }
      if (k === 4)
        ((c.fillStyle = A(0.9)), c.beginPath(), c.roundRect(-22, sh - 9, 44, 12, 6), c.fill());
      // What he's holding up.
      if (up && k === 3) {
        // A foam finger.
        c.fillStyle = INK;
        c.beginPath();
        c.roundRect(16, 1, 34, 48, 9);
        c.fill();
        c.fillStyle = A(1);
        c.beginPath();
        c.roundRect(20, 22, 26, 23, 7);
        c.roundRect(24, 2, 12, 26, 6);
        c.fill();
      } else if (up && k === 6) {
        // A sign held over his head.
        c.fillStyle = INK;
        c.beginPath();
        c.roundRect(-46, 0, 92, 34, 5);
        c.fill();
        c.fillStyle = A(1);
        c.fillRect(-42, 4, 84, 26);
        c.fillStyle = S(0.8);
        for (const x of [-26, 0, 26]) (star(c, x, 17, 10), c.fill());
      } else if (up && (k === 13 || k === 14)) {
        // A name from the story, on a board over his head.
        c.fillStyle = INK;
        c.beginPath();
        c.roundRect(-46, 0, 92, 36, 5);
        c.fill();
        c.fillStyle = A(1);
        c.fillRect(-42, 4, 84, 28);
        blockText(c, k === 13 ? "LOUD" : "HI MOM", 0, 18, { tall: 21, max: 76, heavy: 1.6 }, [[INK, 0]]);
      } else if (up && k === 12) {
        // A towel swung over his head.
        c.fillStyle = INK;
        c.beginPath();
        c.moveTo(30, sh - 40);
        c.quadraticCurveTo(10, -4, -34, 8);
        c.lineTo(-30, 34);
        c.quadraticCurveTo(4, 22, 40, sh - 32);
        c.fill();
        c.fillStyle = A(1);
        c.beginPath();
        c.moveTo(30, sh - 38);
        c.quadraticCurveTo(10, 1, -30, 12);
        c.lineTo(-27, 30);
        c.quadraticCurveTo(4, 18, 37, sh - 33);
        c.fill();
      } else if (up && k === 7)
        limb(
          [
            [-34, sh - 36],
            [0, sh - 44],
            [34, sh - 36],
          ],
          11,
          A(1),
        );
      c.restore();
    }
  return cv;
}

// ---------------------------------------------------------------- the screens

/** Where each thing sits in the screens' one picture (2048 × 1024). */
export const LED = {
  w: 2048,
  h: 1024,
  wall: [0, 0, 2048, 120],
  deck: [0, 128, 2048, 120],
  main: [0, 256, 1200, 440],
  left: [0, 704, 600, 316],
  right: [608, 704, 600, 316],
} as const;
export const WORDS = ["TOUCHDOWN", "INTERCEPTION", "FUMBLE", "SACK"] as const;

/** Team colors in full: names on the walls, the big board, a mark for each side. */
export function paintScreens(t: Teams): HTMLCanvasElement {
  const [cv, c] = canvasOf(LED.w, LED.h);
  const [home, away, accent] = [css(t.home), css(t.away), css(t.home2)];
  const DARK = "#0c1030";
  const ink = (bg: THREE.Color) => (lumOf(bg) > 0.62 ? DARK : "#ffffff");
  /** Round the letters: never dark round dark ones, or a light team's letters run into one dark patch. */
  const rim = (bg: THREE.Color) => (ink(bg) === DARK ? "#ffffff" : DARK);
  const slab = (x0: number, x1: number, y: number, h: number, lean: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(x0 + lean, y);
    c.lineTo(x1 + lean, y);
    c.lineTo(x1 - lean, y + h);
    c.lineTo(x0 - lean, y + h);
    c.closePath();
    c.fill();
  };
  // Two strips: long slanted slabs, few words, lots of color.
  for (const [strip, words] of [
    [
      LED.wall,
      [
        [t.homeName, t.home],
        ["BB SPORTS", null],
        [t.homeName, t.home],
        ["GAMEDAY", null],
      ],
    ],
    [
      LED.deck,
      [
        ["GAMEDAY", null],
        [t.homeName, t.home],
        ["BB SPORTS", null],
        [t.awayName, t.away],
      ],
    ],
  ] as const) {
    const [, y, w, h] = strip;
    c.save();
    c.beginPath();
    c.rect(0, y, w, h);
    c.clip();
    c.fillStyle = DARK;
    c.fillRect(0, y, w, h);
    const seg = w / words.length;
    words.forEach(([word, bg], i) => {
      if (bg) {
        for (const wrap of [0, -w, w])
          (slab(i * seg - 26 + wrap, (i + 1) * seg + 26 + wrap, y, h, 26, accent),
            slab(i * seg - 8 + wrap, (i + 1) * seg + 8 + wrap, y, h, 26, css(bg)));
      }
    });
    words.forEach(([word, bg], i) =>
      blockText(
        c,
        word,
        (i + 0.5) * seg,
        y + h / 2 + 2,
        { tall: h * 0.62, max: seg * 0.8, lean: 0.16, heavy: 1.65 },
        [[bg ? ink(bg) : accent, 0]],
      ),
    );
    c.restore();
  }
  // The big board: both names in slanted slabs, one over the other.
  {
    const [x, y, w, h] = LED.main;
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.fillStyle = DARK;
    c.fillRect(x, y, w, h);
    slab(x - 60, x + w * 0.93, y + 22, h * 0.4, 34, accent);
    slab(x - 60, x + w * 0.915, y + 22, h * 0.4, 34, home);
    slab(x + w * 0.07, x + w + 60, y + h * 0.56, h * 0.4, 34, "#ffffff");
    slab(x + w * 0.085, x + w + 60, y + h * 0.56, h * 0.4, 34, away);
    blockText(
      c,
      t.homeName,
      x + w * 0.45,
      y + 26 + h * 0.2,
      { tall: h * 0.29, max: w * 0.76, lean: 0.16, heavy: 1.7 },
      [
        [rim(t.home), 9, 6, 7],
        [ink(t.home), 0],
      ],
    );
    blockText(
      c,
      t.awayName,
      x + w * 0.56,
      y + h * 0.765,
      { tall: h * 0.29, max: w * 0.76, lean: 0.16, heavy: 1.7 },
      [
        [rim(t.away), 9, 6, 7],
        [ink(t.away), 0],
      ],
    );
    c.restore();
  }
  // One screen for each side, the home team's and the visitors': letters on a burst of rays.
  for (const [box, bg, mark, edge] of [
    [LED.left, t.home, t.mark, t.home2],
    [LED.right, t.away, t.awayMark, new THREE.Color("#ffffff")],
  ] as const) {
    const [x, y, w, h] = box;
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.fillStyle = css(bg);
    c.fillRect(x, y, w, h);
    c.fillStyle = css(bg.clone().multiplyScalar(0.45));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      c.beginPath();
      c.moveTo(x + w / 2, y + h / 2);
      c.lineTo(x + w / 2 + Math.cos(a) * 700, y + h / 2 + Math.sin(a) * 700);
      c.lineTo(x + w / 2 + Math.cos(a + 0.35) * 700, y + h / 2 + Math.sin(a + 0.35) * 700);
      c.fill();
    }
    const e = ink(bg) === DARK ? (lumOf(edge) > 0.45 ? css(edge) : "#ffffff") : lumOf(edge) > 0.9 ? DARK : css(edge);
    blockText(
      c,
      mark,
      x + w / 2,
      y + h / 2,
      { tall: h * 0.62, max: w * 0.72, heavy: 1.8, lean: 0.1 },
      [
        [DARK, 26, 8, 10],
        [e, 14],
        [ink(bg), 0],
      ],
    );
    c.restore();
  }
  return cv;
}

/** The big-play words, one to a row, as masks: red = letters, green = their dark edge. */
export function paintWords(words: readonly string[] = WORDS.map((w) => `${w}!`)): HTMLCanvasElement {
  const [cv, c] = canvasOf(1024, 512);
  c.fillStyle = "#000";
  c.fillRect(0, 0, 1024, 512);
  c.globalCompositeOperation = "lighter";
  // Every word fills its row from end to end.
  words.forEach((w, i) =>
    blockText(
      c,
      w,
      512,
      i * 128 + 62,
      { tall: 88, max: 930, fill: true, lean: 0.16, heavy: 1.75 },
      [
        [TWO, 9, 5, 6],
        [ONE, 0],
      ],
    ),
  );
  return cv;
}
