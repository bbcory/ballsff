/**
 * City · the plain ones' head, in the same one shape and draw as the rest of them (figures.ts): in place of the courts' ball with two dots, a
 * head with a brow, a nose, lips, cheeks, a chin and ears as shapes, and eyes with a lid like the full people's. Colors come from the skin
 * they already have; nothing here changes anybody's skin tone or hair. About 600 triangles, most of them in front.
 */
import * as THREE from "three";

/** One piece: its shape where it goes, and its color. `skin`: the finish treats it as skin. */
export interface Piece {
  g: THREE.BufferGeometry;
  c: THREE.Color;
  skin: boolean;
  /** Painted with strands, as the rest of his hair. */
  hair?: boolean;
}

const R = 0.62;
const bump = (dx: number, dy: number, rx: number, ry: number) => Math.exp(-((dx / rx) ** 2) - (dy / ry) ** 2);
const step = (v: number, a: number, b: number) => THREE.MathUtils.smoothstep(v, a, b);

/** Who somebody is in the face. */
export interface Who {
  /** How much the jaw draws in toward the chin, and how broad and far out the chin is. */
  jaw: "square" | "round" | "long";
  nose: "broad" | "narrow" | "hooked" | "button";
  lips: number;
  mood: "smile" | "laugh" | "grumpy" | "calm";
  beard?: "full" | "goatee" | "mustache";
  freckles?: boolean;
  glasses?: boolean;
  fade?: boolean;
}
const w = (jaw: Who["jaw"], nose: Who["nose"], lips: number, mood: Who["mood"], more: Partial<Who> = {}): Who => ({ jaw, nose, lips, mood, ...more });
/** One for each of the sixteen (people.ts FIGURES, in their order): all of them made up. */
export const FACES: readonly Who[] = [
  w("round", "broad", 0.8, "smile", { beard: "mustache", glasses: true }),
  w("long", "hooked", 0.75, "calm"),
  w("long", "button", 1, "calm", { freckles: true }),
  w("round", "button", 1.1, "laugh"),
  w("round", "button", 1, "smile", { freckles: true }),
  w("long", "narrow", 1.5, "calm"),
  w("square", "broad", 1.2, "laugh", { beard: "full" }),
  w("round", "narrow", 1.1, "smile", { freckles: true, glasses: true }),
  w("square", "hooked", 0.7, "grumpy", { beard: "full" }),
  w("round", "broad", 1.55, "calm"),
  w("long", "broad", 1.35, "calm", { beard: "goatee", fade: true }),
  w("square", "narrow", 0.85, "smile", { beard: "mustache" }),
  w("long", "narrow", 1.45, "smile"),
  w("long", "hooked", 0.9, "smile", { beard: "goatee" }),
  w("round", "button", 0.95, "grumpy"),
  w("square", "broad", 0.8, "calm", { beard: "mustache" }),
];

interface Shape { narrow: number; chinW: number; chin: number; noseW: number; noseOut: number; hook: number; ridge: number }
const SHAPES = (who: Who, child: boolean, hat: boolean): Shape => ({
  narrow: who.jaw === "square" ? 0.03 : who.jaw === "round" ? (child ? 0.08 : 0.07) : 0.26,
  chinW: who.jaw === "square" ? 0.27 : who.jaw === "long" ? 0.12 : 0.17,
  chin: who.jaw === "square" ? 0.075 : who.jaw === "long" ? 0.085 : 0.035,
  noseW: who.nose === "broad" ? 1.65 : who.nose === "narrow" ? 0.75 : who.nose === "button" ? 0.95 : 1,
  noseOut: child ? 0.07 : who.nose === "button" ? 0.085 : who.nose === "hooked" ? 0.15 : 0.125,
  hook: who.nose === "hooked" ? 0.06 : 0,
  // (Less under a hat, or it comes through the crown.)
  ridge: hat || child ? 0 : 0.045,
});

/** Where the face's surface is, in front, at (x, y) from the middle of the head. */
export function surface(x: number, y: number, f: Shape): number {
  const narrow = 1 - f.narrow * step(-y, 0.12, 0.62);
  const u = x / (R * 0.94 * narrow), v = y / (R * 1.04);
  return R * 0.96 * Math.sqrt(Math.max(0, 1 - u * u - v * v)) + relief(x, y, f);
}

/** What stands out of the ball and what goes in: brow, sockets, nose, cheeks, mouth, chin. */
function relief(x: number, y: number, f: Shape): number {
  const two = (cx: number, cy: number, rx: number, ry: number) => bump(x - cx, y - cy, rx, ry) + bump(x + cx, y - cy, rx, ry);
  const wide = (0.05 + 0.3 * Math.max(0, 0.02 - y)) * f.noseW;
  const nose = y < 0.1 && y > -0.2 ? Math.exp(-((x / wide) ** 2)) * step(0.1 - y, 0, 0.24) * step(y + 0.2, 0, 0.06) : 0;
  return (
    f.ridge * two(0.2, 0.2, 0.17, 0.07) - 0.05 * two(0.23, 0.04, 0.12, 0.1) + f.noseOut * nose + f.hook * bump(x, y - 0.02, 0.055, 0.06) + 0.028 * two(0.32, -0.12, 0.14, 0.11) +
    0.03 * bump(x, y + 0.31, 0.15, 0.085) + f.chin * bump(x, y + 0.5, f.chinW, 0.1)
  );
}

/** The head's shape: finer in front than behind. */
function skull(f: Shape): THREE.BufferGeometry {
  // (Angles round from the front, and heights: close together where the face is.)
  const round = [0, 0.11, 0.25, 0.42, 0.66, 1.05, 1.9, Math.PI];
  const down = [0, 0.55, 1.0, 1.25, 1.45, 1.66, 1.9, 2.15, 2.45, Math.PI];
  const around = [...round.slice(1).map((a) => -a).reverse(), ...round];
  const pos: number[] = [];
  for (const t of down)
    for (const a of around) {
      const y = R * 1.04 * Math.cos(t), s = Math.sin(t);
      const narrow = 1 - f.narrow * step(-y, 0.12, 0.62);
      const x = R * 0.94 * narrow * s * Math.sin(a), c = Math.cos(a);
      pos.push(x, y, R * 0.96 * s * c + (c > 0 ? relief(x, y, f) * Math.min(1, c * 2.2) : 0));
    }
  return mesh(pos, around.length, down.length);
}
/** A sheet of `n` across and `m` down, as triangles. */
function mesh(pos: number[], n: number, m: number): THREE.BufferGeometry {
  const ix: number[] = [];
  for (let j = 0; j + 1 < m; j++)
    for (let i = 0; i + 1 < n; i++) {
      const [a, b, c, d] = [j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1];
      ix.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Where hair ends, going round from the front: a hairline, back at the temples, a sideburn before the ear, up behind it, down to the nape. */
const LINE: readonly (readonly [a: number, y: number])[] = [[0, 0.4], [0.45, 0.43], [0.8, 0.34], [1.05, 0.3], [1.22, -0.1], [1.4, -0.12], [1.52, 0.14], [1.95, 0.12], [2.3, -0.2], [Math.PI, -0.3]];
function lineAt(a: number): number {
  const i = LINE.findIndex(([at]) => at >= a);
  if (i <= 0) return LINE[0]![1];
  const [[a0, y0], [a1, y1]] = [LINE[i - 1]!, LINE[i]!];
  return y0 + ((y1 - y0) * (a - a0)) / (a1 - a0);
}
/**
 * The courts' cap, let out to go round one of these heads: they are bigger than the doll's it was cut for, and only
 * the peak showed. A point of it from the middle of the head (x, y, z); the peak keeps its length, moved out with it.
 */
export function letOut(x: number, y: number, z: number): [number, number, number] {
  if (y < -0.3) return [x, y, z];
  const peak = z > 0.6 || z < -0.62;
  return [x * 1.2, y * 1.35, peak ? z + Math.sign(z) * 0.1 : z * 1.2];
}

/** A cap of hair from the crown to the line. `out`: how far off the skull; `from`, `to`: which part of the way down (1 = the line). */
function hairCap(out: number, from: number, to: number, curl: number): THREE.BufferGeometry {
  const half = [0, 0.45, 0.8, 1.05, 1.22, 1.4, 1.52, 1.95, 2.3, 2.72, Math.PI];
  const around = [...half.slice(1).map((a) => -a).reverse(), ...half];
  const rows = 4, pos: number[] = [];
  for (let j = 0; j < rows; j++)
    for (const a of around) {
      const edge = Math.acos(lineAt(Math.abs(a)) / (R * 1.04));
      const t = edge * (from + ((to - from) * j) / (rows - 1));
      const k = out + curl * Math.abs(Math.sin(a * 9 + j * 2.1) * Math.cos(j * 2.6 + a * 4));
      // (Thin where it ends, so it grows out of the skin and doesn't sit on it.)
      const thin = 1 + (k - 1) * (to >= 1 ? Math.min(1, ((rows - 1 - j) / 1.5) + 0.25) : 1);
      pos.push(R * 0.94 * thin * Math.sin(t) * Math.sin(a), R * 1.04 * thin * Math.cos(t), R * 0.96 * thin * Math.sin(t) * Math.cos(a));
    }
  return mesh(pos, around.length, rows);
}

export interface Face {
  skin: THREE.Color;
  hair: THREE.Color;
  age: number;
  stern: boolean;
  /** A hat comes down to where the brows are. */
  hat?: boolean;
  /** What grows on top, where no hat covers it (else it is left to whoever draws the hat). */
  cut?: "short" | "full" | "back" | undefined;
  /** Which of them (FACES). */
  n: number;
}

/** Everything of one head, round the middle (0, 0, 0), looking toward +z. */
export function plainHead({ skin, hair, age, stern, hat, cut, n }: Face): Piece[] {
  const who = FACES[n % FACES.length]!;
  const child = age < 12;
  const mood = stern ? "grumpy" : who.mood;
  const f = SHAPES(who, child, !!hat);
  const out: Piece[] = [];
  const add = (g: THREE.BufferGeometry, c: THREE.Color, sk = false) => out.push({ g, c, skin: sk });
  const tone = (r: number, g: number, b: number) => skin.clone().multiply(new THREE.Color(r, g, b));
  const lit = skin.getHSL({ h: 0, s: 0, l: 0 }).l;
  add(skull(f), skin, true);
  const at = (g: THREE.BufferGeometry, x: number, y: number, lift: number) => g.translate(x, y, surface(x, y, f) + lift);
  // (A patch of color lying on the face: its every corner put on the surface.)
  const lay = (g: THREE.BufferGeometry, x: number, y: number, lift: number) => {
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, surface(p.getX(i) + x, p.getY(i) + y, f) + lift);
    g.translate(x, y, 0);
    g.computeVertexNormals();
    return g;
  };
  const eyeY = 0.04, gap = child ? 0.24 : who.jaw === "long" ? 0.21 : 0.235, big = child ? 1.15 : 1;
  const open = mood === "laugh" ? 0.6 : mood === "grumpy" ? 0.75 : 1;
  const white = skin.clone().lerp(new THREE.Color("#e9e2da"), lit < 0.2 ? 0.45 : 0.65);
  const dark = new THREE.Color("#140c09"), iris = new THREE.Color(["#2e1a10", "#3b2414", "#1c110a"][n % 3]!);
  const grey = age > 55;
  const brow = hair.clone().lerp(dark, 0.6);
  if (grey) brow.lerp(new THREE.Color("#8f8984"), 0.55);
  const beardy = grey ? hair.clone().lerp(new THREE.Color("#6f6862"), 0.5) : hair.clone().lerp(dark, 0.15).lerp(skin, 0.12);
  for (const s of [-1, 1]) {
    add(lay(new THREE.CircleGeometry(0.108 * big, 7).scale(1, 0.7 * open, 1), s * gap, eyeY, 0.006), white);
    add(lay(new THREE.CircleGeometry(0.084 * big, 8).scale(1, open, 1), s * gap, eyeY - 0.002, 0.012), iris);
    add(at(new THREE.CircleGeometry(0.025, 6), s * gap + 0.03, eyeY + 0.026 * open, 0.024), new THREE.Color("#f6efe6"));
    // The upper lid: a clear dark line.
    add(lay(new THREE.RingGeometry(0.092 * big, 0.14 * big, 5, 1, 0.3, Math.PI - 0.6).scale(1, 0.74 * (0.4 + 0.6 * open), 1), s * gap, eyeY - 0.004, 0.018), dark);
    const slope = (mood === "grumpy" ? 0.27 : mood === "laugh" ? -0.12 : who.jaw === "square" ? 0.04 : -0.06) * s;
    const thick = child ? 0.04 : who.jaw === "square" ? 0.095 : who.lips > 1.3 ? 0.062 : 0.078;
    add(lay(new THREE.PlaneGeometry(0.25, thick, 5, 1).rotateZ(slope), s * (gap + 0.01), eyeY + (hat ? 0.135 : 0.175) - (mood === "grumpy" ? 0.025 : 0), 0.02), brow);
    // Ears.
    add(new THREE.TorusGeometry(0.09, 0.045, 3, 5).scale(0.7, 1.15, 1).rotateY(s * 1.3).translate(s * R * 0.95, -0.02, -0.03), tone(1.03, 0.93, 0.9), true);
    add(lay(new THREE.CircleGeometry(0.1, 6).scale(1.1, 0.7, 1), s * 0.33, -0.13, 0.004), skin.clone().lerp(tone(1.1, 0.8, 0.76), child ? 0.6 : 0.4), true);
    if (who.glasses) {
      const rim = new THREE.Color("#2a2226");
      add(at(new THREE.TorusGeometry(0.15, 0.016, 3, 8), s * gap, eyeY, 0.07), rim);
      // (Its arm, from the rim back to the ear.)
      const from = new THREE.Vector3(s * (gap + 0.14), eyeY + 0.02, surface(gap + 0.14, eyeY, f) + 0.06), to = new THREE.Vector3(s * R * 0.93, eyeY, 0.02), along = to.clone().sub(from);
      add(new THREE.BoxGeometry(0.022, 0.022, along.length()).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), along.normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), rim);
      if (s > 0) add(at(new THREE.PlaneGeometry(2 * gap - 0.29, 0.022), 0, eyeY + 0.03, 0.09), rim);
    }
    if (who.freckles) for (const [dx, dy] of [[0.24, -0.1], [0.31, -0.14], [0.29, -0.05]] as const) add(lay(new THREE.CircleGeometry(0.016, 4), s * dx, dy, 0.01), tone(0.62, 0.45, 0.38), true);
    // Wrinkles: from the nose to the mouth's corner, and at the eye's.
    if (age > 55) {
      const line = tone(0.66, 0.55, 0.52);
      add(lay(new THREE.PlaneGeometry(0.02, 0.17, 1, 4).rotateZ(s * 0.5), s * 0.17, -0.23, 0.008), line, true);
      for (const a of [-0.35, 0.3]) add(lay(new THREE.PlaneGeometry(0.085, 0.016, 2, 1).rotateZ(s * a), s * (gap + 0.17), eyeY + a * 0.09, 0.008), line, true);
      add(lay(new THREE.PlaneGeometry(0.24, 0.016, 4, 1), 0, eyeY + 0.29, 0.008), line, true);
    }
  }
  // The nose's underside and its two sides.
  const tip = who.nose === "hooked" ? -0.15 : -0.128;
  add(at(new THREE.SphereGeometry((child || who.nose === "button" ? 0.046 : 0.062), 6, 4).scale(f.noseW * 1.1, who.nose === "hooked" ? 1.15 : 0.8, 0.8), 0, tip, -0.022), tone(1.03, 0.92, 0.9), true);
  for (const s of [-1, 1]) add(at(new THREE.CircleGeometry(0.021, 6).scale(1.2, 0.7, 1), s * 0.033 * f.noseW, tip - 0.04, 0.008), tone(0.42, 0.32, 0.3));
  // Lips: the upper darker, the lower fuller; the corners as the mood is.
  const wide = 0.118 + (mood === "laugh" ? 0.05 : who.lips > 1.3 ? 0.02 : 0), full = who.lips, my = -0.295;
  const bend = mood === "grumpy" ? -0.035 : mood === "calm" ? 0.012 : mood === "laugh" ? 0.06 : 0.045;
  const curve = (g: THREE.BufferGeometry) => {
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + bend * (p.getX(i) / wide) ** 2);
    return g;
  };
  add(lay(curve(new THREE.CircleGeometry(1, 7, 0, Math.PI).scale(wide, 0.035 * full, 1)), 0, my, 0.016), tone(0.66, 0.38, 0.4), true);
  if (mood === "laugh") {
    // Open: dark inside, the lower lip under it.
    add(lay(curve(new THREE.CircleGeometry(1, 7, Math.PI, Math.PI).scale(wide * 0.92, 0.1, 1)), 0, my, 0.02), new THREE.Color("#3a1416"));
    add(lay(curve(new THREE.RingGeometry(0.88, 1.12, 7, 1, Math.PI + 0.35, Math.PI - 0.7).scale(wide * 0.92, 0.1, 1)), 0, my, 0.024), tone(0.8, 0.45, 0.46), true);
  } else add(lay(curve(new THREE.CircleGeometry(1, 7, Math.PI, Math.PI).scale(wide * 0.9, 0.048 * full, 1)), 0, my - 0.004, 0.016), tone(0.82, 0.47, 0.48), true);
  add(lay(curve(new THREE.PlaneGeometry(wide * 2.15, 0.02, 5, 1)), 0, my - 0.001, 0.024), tone(0.28, 0.16, 0.17));
  add(lay(new THREE.CircleGeometry(0.09, 6).scale(1, 0.28, 1), 0, my - (mood === "laugh" ? 0.135 : 0.095), 0.004), tone(0.8, 0.73, 0.73), true);
  if (who.beard === "full") {
    add(lay(new THREE.RingGeometry(0.55, 1, 10, 2, Math.PI - 0.25, Math.PI + 0.5).scale(0.46, 0.42, 1), 0, -0.19, 0.012), beardy);
    add(lay(new THREE.CircleGeometry(1, 8).scale(0.19, 0.1, 1), 0, -0.49, 0.014), beardy);
  }
  if (who.beard === "goatee") add(lay(new THREE.CircleGeometry(1, 8).scale(0.11, 0.1, 1), 0, -0.48, 0.014), beardy);
  if (who.beard) for (const s of [-1, 1]) add(lay(new THREE.PlaneGeometry(0.14, who.beard === "mustache" ? 0.065 : 0.042, 3, 1).rotateZ(-s * 0.3), s * 0.07, -0.232, 0.026), beardy);
  if (cut) {
    const before = out.length;
    const k = cut === "full" ? 1.16 : 1.095, curl = cut === "full" ? 0.07 : 0;
    if (who.fade && cut === "short") {
      add(hairCap(1.095, 0, 0.6, 0.012), hair);
      add(hairCap(1.075, 0.5, 0.82, 0), hair.clone().lerp(skin, 0.35));
      add(hairCap(1.06, 0.74, 1, 0), hair.clone().lerp(skin, 0.68));
    } else add(hairCap(k, 0, 1, curl), hair);
    for (const p of out.slice(before)) p.hair = true;
  }
  return out;
}
