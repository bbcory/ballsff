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
}

const R = 0.62;
const bump = (dx: number, dy: number, rx: number, ry: number) => Math.exp(-((dx / rx) ** 2) - (dy / ry) ** 2);

// (How far the brow stands out: less under a hat, or it comes through the crown.)
let ridge = 0.045;

/** Where the face's surface is, in front, at (x, y) from the middle of the head. */
export function surface(x: number, y: number, jaw: number): number {
  const narrow = 1 - jaw * THREE.MathUtils.smoothstep(-y, 0.12, 0.62);
  const u = x / (R * 0.94 * narrow), v = y / (R * 1.04);
  const z = R * 0.96 * Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return z + relief(x, y);
}

/** What stands out of the ball and what goes in: brow, sockets, nose, cheeks, mouth, chin. */
function relief(x: number, y: number): number {
  const two = (cx: number, cy: number, rx: number, ry: number) => bump(x - cx, y - cy, rx, ry) + bump(x + cx, y - cy, rx, ry);
  const nose = y < 0.1 && y > -0.2 ? Math.exp(-((x / (0.05 + 0.3 * Math.max(0, 0.02 - y))) ** 2)) * THREE.MathUtils.smoothstep(0.1 - y, 0, 0.24) * THREE.MathUtils.smoothstep(y + 0.2, 0, 0.06) : 0;
  return (
    ridge * two(0.2, 0.2, 0.17, 0.07) - 0.05 * two(0.23, 0.04, 0.12, 0.1) + 0.12 * nose + 0.028 * two(0.32, -0.12, 0.14, 0.11) +
    0.03 * bump(x, y + 0.31, 0.15, 0.085) + 0.045 * bump(x, y + 0.5, 0.15, 0.1)
  );
}

/** The head's shape: finer in front than behind. */
function skull(jaw: number): THREE.BufferGeometry {
  // (Angles round from the front, and heights: close together where the face is.)
  const round = [0, 0.11, 0.25, 0.42, 0.66, 1.05, 1.9, Math.PI];
  const down = [0, 0.55, 1.0, 1.25, 1.45, 1.62, 1.8, 1.97, 2.15, 2.45, Math.PI];
  const around = [...round.slice(1).map((a) => -a).reverse(), ...round];
  const pos: number[] = [], ix: number[] = [];
  for (const t of down)
    for (const a of around) {
      const y = R * 1.04 * Math.cos(t), s = Math.sin(t);
      const narrow = 1 - jaw * THREE.MathUtils.smoothstep(-y, 0.12, 0.62);
      const x = R * 0.94 * narrow * s * Math.sin(a), c = Math.cos(a);
      const z = R * 0.96 * s * c + (c > 0 ? relief(x, y) * Math.min(1, c * 2.2) : 0);
      pos.push(x, y, z);
    }
  const n = around.length;
  for (let j = 0; j + 1 < down.length; j++)
    for (let i = 0; i + 1 < n; i++) {
      const [a, b, c, d] = [j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1];
      if (j > 0) ix.push(a, c, b);
      if (j + 2 < down.length) ix.push(b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

export interface Face {
  skin: THREE.Color;
  hair: THREE.Color;
  age: number;
  stern: boolean;
  /** A hat comes down to where the brows are. */
  hat?: boolean;
  /** Which of them: no two neighbours the same nose, mouth and jaw. */
  n: number;
}

/** Everything of one head, round the middle (0, 0, 0), looking toward +z. */
export function plainHead({ skin, hair, age, stern, hat, n }: Face): Piece[] {
  ridge = hat ? 0 : 0.045;
  const k = (i: number) => (((n * 37 + i * 101) % 17) / 16) - 0.5;
  const child = age < 14;
  const jaw = (child ? 0.2 : 0.14) + k(1) * 0.12;
  const out: Piece[] = [];
  const add = (g: THREE.BufferGeometry, c: THREE.Color, s = false) => out.push({ g, c, skin: s });
  const tone = (r: number, g: number, b: number) => skin.clone().multiply(new THREE.Color(r, g, b));
  const lit = skin.getHSL({ h: 0, s: 0, l: 0 }).l;
  add(skull(jaw), skin, true);
  const at = (g: THREE.BufferGeometry, x: number, y: number, lift: number) => g.translate(x, y, surface(x, y, jaw) + lift);
  // (A patch of color lying on the face: its every corner put on the surface.)
  const lay = (g: THREE.BufferGeometry, x: number, y: number, lift: number) => {
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, surface(p.getX(i) + x, p.getY(i) + y, jaw) + lift);
    g.translate(x, y, 0);
    g.computeVertexNormals();
    return g;
  };
  const eyeY = 0.04, gap = 0.23 + k(2) * 0.03;
  const white = skin.clone().lerp(new THREE.Color("#e9e2da"), lit < 0.2 ? 0.45 : 0.65);
  const dark = new THREE.Color("#1d1512"), iris = new THREE.Color(["#2e1a10", "#3b2414", "#22150d"][n % 3]!);
  const lid = tone(0.62, 0.52, 0.5);
  const brow = hair.clone().lerp(new THREE.Color("#140d0a"), 0.35);
  if (age > 62) brow.lerp(new THREE.Color("#b9b3ad"), 0.22);
  for (const s of [-1, 1]) {
    add(lay(new THREE.CircleGeometry(0.104, 7).scale(1, 0.66, 1), s * gap, eyeY, 0.006), white);
    add(lay(new THREE.CircleGeometry(0.066, 8).scale(1, 1.05, 1), s * gap, eyeY - 0.002, 0.012), iris);
    add(at(new THREE.CircleGeometry(0.022, 6), s * gap + 0.024, eyeY + 0.02, 0.022), new THREE.Color("#f6efe6"));
    // The upper lid's line, and the brow over it.
    add(lay(new THREE.RingGeometry(0.097, 0.132, 5, 1, 0.35, Math.PI - 0.7).scale(1, 0.72, 1), s * gap, eyeY - 0.004, 0.018), dark.clone().lerp(skin, 0.15));
    add(lay(new THREE.RingGeometry(0.145, 0.165, 4, 1, 0.55, Math.PI - 1.1).scale(1, 0.72, 1), s * gap, eyeY - 0.002, 0.008), lid);
    const slope = (stern ? 0.22 : -0.03 + k(3) * 0.14) * s;
    // (Under a hat they would come through it.)
    if (!hat) add(lay(new THREE.PlaneGeometry(0.21 + k(4) * 0.04, 0.052 + k(5) * 0.02, 5, 1).rotateZ(slope), s * gap, eyeY + 0.18 - (stern ? 0.02 : 0), 0.014), brow);
    // Ears.
    const ear = new THREE.TorusGeometry(0.09, 0.045, 3, 6).scale(0.7, 1.15, 1).rotateY(s * 1.3).translate(s * R * 0.95, -0.02, -0.03);
    add(ear, tone(1.03, 0.93, 0.9), true);
    // Warmth on the cheeks.
    add(lay(new THREE.CircleGeometry(0.1, 6).scale(1.1, 0.7, 1), s * 0.33, -0.13, 0.004), skin.clone().lerp(tone(1.1, 0.8, 0.76), child ? 0.6 : 0.4), true);
  }
  // The nose's underside and its two sides.
  add(at(new THREE.SphereGeometry(0.052 + k(6) * 0.018, 6, 4).scale(1.15 + k(7) * 0.4, 0.8, 0.8), 0, -0.13, -0.022), tone(1.03, 0.95, 0.93), true);
  for (const s of [-1, 1]) add(at(new THREE.CircleGeometry(0.019, 6).scale(1.2, 0.7, 1), s * 0.035, -0.168, 0.006), tone(0.5, 0.4, 0.38));
  // Lips: the upper darker, the lower fuller and catching the light; the corners up unless he isn't in the mood.
  const wide = 0.105 + k(8) * 0.04, full = 1 + k(9) * 0.5, my = -0.295;
  const curve = (g: THREE.BufferGeometry) => {
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (stern ? -0.01 : 0.035) * (p.getX(i) / wide) ** 2);
    return g;
  };
  const rose = (r: number, g: number, b: number) => tone(r, g, b);
  add(lay(curve(new THREE.CircleGeometry(1, 7, 0, Math.PI).scale(wide, 0.034 * full, 1)), 0, my, 0.012), rose(0.76, 0.46, 0.48), true);
  add(lay(curve(new THREE.CircleGeometry(1, 7, Math.PI, Math.PI).scale(wide * 0.9, 0.048 * full, 1)), 0, my - 0.004, 0.012), rose(0.92, 0.57, 0.58), true);
  add(lay(curve(new THREE.PlaneGeometry(wide * 2.1, 0.012, 5, 1)), 0, my - 0.001, 0.018), tone(0.42, 0.26, 0.26));
  // The shade under the lower lip and under the chin.
  add(lay(new THREE.CircleGeometry(0.09, 6).scale(1, 0.28, 1), 0, my - 0.09 - 0.02 * full, 0.004), tone(0.82, 0.76, 0.76), true);
  if (age > 55) for (const s of [-1, 1]) add(lay(new THREE.PlaneGeometry(0.014, 0.15, 1, 4).rotateZ(s * 0.5), s * 0.16, -0.23, 0.006), tone(0.72, 0.62, 0.6), true);
  return out;
}
