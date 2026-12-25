/**
 * Rebuild NBA · Gameday — shared by everything in the arcade building (arcade-scene.ts): the colors worked out from a
 * team's two, the heavy lettering, the invented team badge, and a way to glue painted shapes into one draw.
 * Fixed paint, not app theme (docs/arcade-style.md).
 */
import * as THREE from "three";

export const TAU = Math.PI * 2;
/** Middle of the floor, along its length. */
export const MID = 47;

export interface ArcadeKit {
  c: string;
  c2: string;
  ab: string;
  city: string;
  name: string;
}

/** A small repeatable random, so the building is the same one every night. */
export function roll(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const css = (c: THREE.Color) => `#${c.getHexString()}`;
export const mixed = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, t);
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** The night outside the light: everything far away goes toward this. */
export const NIGHT = new THREE.Color("#16143f");
export const INK = "#120f33";

export interface Colors {
  /** The team's color, as strong as paint gets. */
  main: THREE.Color;
  /** The same, deep: the apron and the dark end of every fade. */
  deep: THREE.Color;
  /** The painted lane: dark enough that a jersey of the same color stands out on it. */
  lane: THREE.Color;
  /** Big outlined letters on the team's color. Always light: the outline is dark. */
  letter: THREE.Color;
  /** The same, as light: tubes, beams, spill. */
  glow: THREE.Color;
  /** What reads on the team's color. */
  trim: THREE.Color;
  haze: THREE.Color;
}

export function colorsOf(kit: Pick<ArcadeKit, "c" | "c2">): Colors {
  let a = new THREE.Color(kit.c);
  let b = new THREE.Color(kit.c2);
  if (lum(a) < 0.02 || lum(a) > 0.7) [a, b] = [b, a];
  const h = { h: 0, s: 0, l: 0 };
  a.getHSL(h, THREE.SRGBColorSpace);
  const grey = h.s < 0.12;
  const s = grey ? h.s : Math.min(1, h.s * 1.15 + 0.12);
  const main = new THREE.Color().setHSL(
    h.h,
    s,
    Math.min(0.5, Math.max(0.36, h.l)),
    THREE.SRGBColorSpace,
  );
  // Yellows go to amber as they darken, not to olive.
  const yellow = !grey && h.h > 0.09 && h.h < 0.2;
  const deep = new THREE.Color().setHSL(
    yellow ? 0.085 : h.h,
    s * 0.92,
    yellow ? 0.4 : Math.min(0.3, Math.max(0.2, h.l * 0.72)),
    THREE.SRGBColorSpace,
  );
  const glow = new THREE.Color().setHSL(
    h.h,
    grey ? s : Math.min(1, s * 1.1),
    0.58,
    THREE.SRGBColorSpace,
  );
  let trim = b;
  if (Math.abs(lum(main) - lum(trim)) < 0.12)
    trim = new THREE.Color(lum(main) > 0.35 ? INK : "#ffffff");
  const lane =
    yellow || lum(main) > 0.42
      ? mixed(new THREE.Color("#2b2675"), main, 0.04)
      : mixed(deep, NIGHT, 0.3);
  const letter = lum(trim) > 0.28 ? trim : new THREE.Color("#ffffff");
  return { main, deep, lane, letter, glow, trim, haze: mixed(NIGHT, main, 0.14) };
}

// ── lettering ───────────────────────────────────────────────────────────────

const FACE = "BB Arcade";
let faceIn: Promise<void> | null = null;
/** The heavy condensed letters the app already ships, ready for a canvas. Without them the phone's own heavy face is used. */
export function letters(): Promise<void> {
  return (faceIn ??= (async () => {
    try {
      const f = await new FontFace(FACE, 'url("/fonts/barlow-condensed-latin-700.woff2")', {
        weight: "700",
      }).load();
      document.fonts.add(f);
    } catch {
      faceIn = null;
    }
  })());
}

/** One word in the arcade hand: heavy, leaning, `h` tall, centered on x, y. `out` is a thick outline behind it. */
export function word(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  h: number,
  ink: string,
  o: { max?: number; out?: string; outW?: number; lean?: number; drop?: string } = {},
) {
  c.save();
  c.translate(x, y);
  c.transform(1, 0, -(o.lean ?? 0.16), 1, 0, 0);
  c.font = `700 ${Math.round(h * 1.38)}px "${FACE}", ui-sans-serif, system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  const w = c.measureText(text).width + h * 0.1;
  if (o.max && w > o.max) c.scale(o.max / w, Math.max(0.8, o.max / w));
  const base = h * 0.49;
  if (o.drop) {
    c.fillStyle = c.strokeStyle = o.drop;
    c.lineWidth = h * (o.outW ?? 0.3);
    for (let k = 1; k <= 4; k++) {
      c.strokeText(text, h * 0.03 * k, base + h * 0.035 * k);
    }
  }
  if (o.out) {
    c.strokeStyle = o.out;
    c.lineWidth = h * (o.outW ?? 0.3);
    c.strokeText(text, 0, base);
  }
  c.fillStyle = c.strokeStyle = ink;
  c.lineWidth = h * 0.075;
  c.strokeText(text, 0, base);
  c.fillText(text, 0, base);
  c.restore();
}

/** Slanted bars, the pattern the building uses wherever a flat color needs some speed in it. */
export function speed(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ink: string,
  step: number,
  fat = 0.45,
) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = ink;
  for (let k = x - h; k < x + w + h; k += step) {
    c.beginPath();
    c.moveTo(k, y + h);
    c.lineTo(k + h * 0.6, y);
    c.lineTo(k + h * 0.6 + step * fat, y);
    c.lineTo(k + step * fat, y + h);
    c.fill();
  }
  c.restore();
}

export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) {
  c.fillStyle = ink;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.46 : r;
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath();
  c.fill();
}

/** The invented badge: a burst disc, a ball coming up behind, and the letters breaking out of it. Radius r about 0, 0. */
export function badge(c: CanvasRenderingContext2D, r: number, kit: ArcadeKit, k: Colors) {
  const disc = (R: number, f: string | CanvasGradient) => {
    c.fillStyle = f;
    c.beginPath();
    c.arc(0, 0, R, 0, TAU);
    c.fill();
  };
  disc(r, INK);
  disc(r * 0.955, css(k.letter));
  disc(r * 0.875, INK);
  const g = c.createRadialGradient(0, -r * 0.2, r * 0.05, 0, 0, r * 0.86);
  g.addColorStop(0, css(k.glow));
  g.addColorStop(0.6, css(k.main));
  g.addColorStop(1, css(k.deep));
  disc(r * 0.84, g);
  // The burst.
  c.save();
  c.beginPath();
  c.arc(0, 0, r * 0.84, 0, TAU);
  c.clip();
  c.fillStyle = "rgba(255,255,255,0.13)";
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    c.beginPath();
    c.moveTo(0, r * 0.1);
    c.lineTo(Math.cos(a) * r * 1.2, r * 0.1 + Math.sin(a) * r * 1.2);
    c.lineTo(Math.cos(a + 0.22) * r * 1.2, r * 0.1 + Math.sin(a + 0.22) * r * 1.2);
    c.fill();
  }
  // The ball rising behind the letters.
  c.translate(0, -r * 0.27);
  disc(r * 0.42, INK);
  const b = c.createRadialGradient(-r * 0.12, -r * 0.14, r * 0.03, 0, 0, r * 0.38);
  b.addColorStop(0, "#ffb255");
  b.addColorStop(1, "#f0660f");
  disc(r * 0.375, b);
  c.strokeStyle = INK;
  c.lineWidth = r * 0.032;
  c.beginPath();
  c.arc(0, 0, r * 0.38, 0, TAU);
  c.clip();
  c.beginPath();
  c.moveTo(0, -r * 0.38);
  c.lineTo(0, r * 0.38);
  c.moveTo(-r * 0.38, 0);
  c.lineTo(r * 0.38, 0);
  c.stroke();
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(s * r * 0.5, 0, r * 0.32, 0, TAU);
    c.stroke();
  }
  c.restore();
  star(c, -r * 0.62, -r * 0.3, r * 0.1, css(k.letter));
  star(c, r * 0.62, -r * 0.3, r * 0.1, css(k.letter));
  word(c, kit.ab.toUpperCase(), 0, r * 0.06, r * 0.6, css(k.letter), {
    max: r * 1.85,
    out: INK,
    outW: 0.26,
    drop: INK,
  });
  // The banner with the town on it.
  c.save();
  c.translate(0, r * 0.6);
  c.fillStyle = css(k.letter);
  c.beginPath();
  c.roundRect(-r * 0.7, -r * 0.135, r * 1.4, r * 0.27, r * 0.05);
  c.fill();
  word(c, kit.city.toUpperCase(), 0, 0, r * 0.17, INK, { max: r * 1.2, lean: 0.1 });
  c.restore();
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d")!];
}

// ── many shapes, one draw ───────────────────────────────────────────────────

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m3 = new THREE.Matrix3();
const _c = new THREE.Color();

/** Shapes with their paint (and, if asked, their light) worked in, glued into one geometry. */
export class Mass {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private kinds: number[] = [];
  /** What the next shapes are made of (read by the material: arcade-floor.ts). */
  kind = 0;

  /** `paint` is a color, or a rule from a point and the way it faces to a color. */
  add(
    g0: THREE.BufferGeometry,
    paint: THREE.Color | ((p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void),
    at?: THREE.Matrix4,
  ): this {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    if (at) _m3.getNormalMatrix(at);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i);
      _n.fromBufferAttribute(n, i);
      if (at) {
        _v.applyMatrix4(at);
        _n.applyMatrix3(_m3).normalize();
      }
      if (paint instanceof THREE.Color) _c.copy(paint);
      else paint(_v, _n, _c);
      this.pos.push(_v.x, _v.y, _v.z);
      this.nor.push(_n.x, _n.y, _n.z);
      this.col.push(_c.r, _c.g, _c.b);
      this.kinds.push(this.kind);
    }
    if (g !== g0) g.dispose();
    g0.dispose();
    return this;
  }

  quad(
    a: THREE.Vector3Like,
    b: THREE.Vector3Like,
    c: THREE.Vector3Like,
    d: THREE.Vector3Like,
    ca: THREE.Color,
    cc: THREE.Color = ca,
  ): this {
    // Facing the middle of the floor, whichever way round its corners were given.
    _v.set(b.x - a.x, b.y - a.y, b.z - a.z)
      .cross(_n.set(c.x - a.x, c.y - a.y, c.z - a.z))
      .normalize();
    if (_v.x * -a.x + _v.y * (30 - a.y) + _v.z * (MID - a.z) < 0) _v.negate();
    for (const [p, k] of [
      [a, ca],
      [b, ca],
      [c, cc],
      [a, ca],
      [c, cc],
      [d, cc],
    ] as const) {
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(_v.x, _v.y, _v.z);
      this.col.push(k.r, k.g, k.b);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    if (this.kind) g.setAttribute("aKind", new THREE.Float32BufferAttribute(this.kinds, 1));
    return g;
  }
}

export const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1),
  );
