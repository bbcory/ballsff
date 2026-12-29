/**
 * City · the side and back of Lou's stand, and the chalk board on the front of its counter. He can walk round it, and the career's
 * story writes a name on the board (`setLou`).
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { HAND, SIGN, text } from "./corner-paint";
import { WALLS } from "./walls";

type Slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more?: { glow?: THREE.Color; dayGlow?: THREE.Color }) => unknown;

/** What the board says until somebody writes on it. */
let words = "THE ROOKIE", part = 1, size = 1, smear = 0, under = "", below = 1, paint = false;
/** Writes the board of the stand that was built last: only that one. A list of them all held every Coral Street ever built, 137 MB each. */
let redraw: () => void = () => {};
/** The name the sandwich goes by (the career's: his own, or whoever Lou gave it to). */
/** `part`: how much of it is written yet (0 to 1); `big`: a size bigger; `wiped`: how far a cloth has gone over it (0 to 1). */
export function setLou(name: string, o: { part?: number; big?: boolean; wiped?: number; /** Small under the name, and how much of it is written yet. */ under?: string; below?: number; /** Painted, not chalked. */ paint?: boolean } = {}) {
  words = name.toUpperCase().slice(0, 18);
  [part, size, smear] = [o.part ?? 1, o.big ? 1.28 : 1, o.wiped ?? 0];
  [under, below, paint] = [o.under ?? "", o.below ?? 1, !!o.paint];
  redraw();
}

/** (Outside `louStand`: made inside it, the drawing kept the street's whole builder alive with it.) */
function chalk(cv: HTMLCanvasElement, map: THREE.CanvasTexture): () => void {
  return () => {
    const c = cv.getContext("2d")!;
    c.fillStyle = "#1c2a26";
    c.fillRect(0, 0, 360, 270);
    c.strokeStyle = "#a9804c";
    c.lineWidth = 16;
    c.strokeRect(0, 0, 360, 270);
    text(c, "TODAY'S SANDWICH", 180, 48, SIGN(30), "#8fd0cc", "center", 320);
    // (Written from the left; a cloth goes over it from the left too, and leaves it cloudy.)
    c.save();
    c.beginPath();
    c.rect(18 + smear * 324, 60, 324 * Math.max(0, part - smear), 112);
    c.clip();
    if (paint) {
      c.fillStyle = "#c8423a";
      c.fillRect(20, 70, 320, 88);
      text(c, words, 183, 137, HAND(72 * size), "#1b2233", "center", 300);
    }
    text(c, words, 180, under ? 122 : 134, HAND((under ? 60 : 72) * size), paint ? "#ffd978" : "#f6efe2", "center", paint ? 300 : 316);
    c.restore();
    if (smear > 0) {
      c.save();
      c.beginPath();
      c.rect(18, 60, smear * 324, 112);
      c.clip();
      c.fillStyle = "rgba(246,239,226,.1)";
      for (let i = 0; i < 5; i++) c.fillRect(24 + i * 9, 74 + i * 17, 300 - i * 14, 13);
      c.restore();
    }
    if (under) {
      c.save();
      c.beginPath();
      c.rect(18, 142, 324 * below, 36);
      c.clip();
      text(c, under, 180, 170, HAND(34), "#f6efe2", "center", 300);
      c.restore();
    }
    c.fillStyle = "#f0b84a";
    c.fillRect(56, 180, 248, 4);
    text(c, "4", 180, 226, HAND(52), "#f0b84a");
    map.needsUpdate = true;
  };
}

export function louStand(o: { slab: Slab; group: THREE.Group; night: boolean; sx0: number; sx1: number; sz0: number; sz1: number }) {
  const { slab, sx0, sx1, sz0, sz1 } = o;
  // The big screen at Lou's, hung under the roof at the front corner of the counter: a set, and on it a man at a desk (nobody: a drawn shape)
  // with the words' bar under him. It gives its own light, day and night. (The story's man on the TV talks from here: street-tales.ts.)
  {
    const x = sx0 - 0.1, z0 = -2.6, z1 = 0.6, y0 = 6.75, y1 = 8.3;
    const lit = (xa: number, ya: number, yb: number, za: number, zb: number, hex: string, deep = 0.04) => {
      const c = new THREE.Color(hex);
      slab(xa - deep, xa, ya, yb, za, zb, c, { glow: c.clone().multiplyScalar(0.95), dayGlow: c });
    };
    slab(x, x + 0.22, y0 - 0.12, y1 + 0.12, z0 - 0.12, z1 + 0.12, new THREE.Color("#171b24"));
    lit(x, y0, y1, z0, z1, "#2c7fc4");
    lit(x - 0.04, y0 + 0.4, y0 + 0.78, -1.65, -0.35, "#232a44");
    lit(x - 0.04, y0 + 0.78, y0 + 1.2, -1.27, -0.73, "#c98a62");
    lit(x - 0.08, y0 + 1.12, y0 + 1.28, -1.3, -0.7, "#3a2a22");
    lit(x - 0.08, y0 + 0.44, y0 + 0.74, -1.08, -0.92, "#f0b84a");
    lit(x - 0.08, y0 + 0.05, y0 + 0.4, z0 + 0.1, z1 - 0.1, "#f3e6cc");
    lit(x - 0.12, y0 + 0.14, y0 + 0.3, z0 + 0.25, z0 + 1.7, "#c8423a");
    for (const z of [z0 + 0.5, z1 - 0.5]) slab(x + 0.06, x + 0.14, y1, 8.6, z - 0.05, z + 0.05, new THREE.Color("#2b2f36"));
  }

  const wood = [col("#8a5a3a"), col("#7d5034"), col("#966440")];
  const [dark, iron, teal, brass] = [col("#4a2f20"), col("#2b2f36"), col("#1f6f74"), col("#d9a441")];

  // The back (toward +x): upright planks to the eaves, a door at the near end.
  for (let z = sz0, i = 0; z < sz1 - 0.05; z += 0.9, i++) slab(sx1, sx1 + 0.14, 0.5, 8.5, z + 0.04, Math.min(sz1, z + 0.9) - 0.04, wood[i % 3]!);
  slab(sx1 - 0.02, sx1 + 0.06, 0.5, 8.5, sz0, sz1, dark);
  slab(sx1 + 0.1, sx1 + 0.24, 0.5, 7.5, sz1 - 3.9, sz1 - 0.9, teal);
  for (const [z0, z1] of [[sz1 - 4.1, sz1 - 3.9], [sz1 - 0.9, sz1 - 0.7]] as const) slab(sx1 + 0.1, sx1 + 0.3, 0.5, 7.7, z0, z1, dark);
  slab(sx1 + 0.1, sx1 + 0.3, 7.5, 7.7, sz1 - 3.9, sz1 - 0.9, dark);
  slab(sx1 + 0.24, sx1 + 0.3, 5.2, 6.6, sz1 - 3.2, sz1 - 1.6, col("#e9d9b4"));
  slab(sx1 + 0.24, sx1 + 0.42, 3.9, 4.15, sz1 - 1.5, sz1 - 1.15, brass);
  if (WALLS) {
    // A service hatch with its shutter half down, a lit shelf under it, a lamp over it, bills peeling, a pipe at the corner.
    const at = sx1 + 0.14, [h0, h1] = [-2.8, 1.5];
    slab(at, at + 0.1, 3.7, 7, h0, h1, col("#171310"), { glow: col("#e8a24a").multiplyScalar(0.5) });
    for (let y = 5.5, i = 0; y < 6.95; y += 0.36, i++) slab(at + 0.1, at + 0.24, y, y + 0.3, h0, h1, i % 2 ? col("#9aa3a8") : col("#7f878d"));
    for (const [z0, z1] of [[h0 - 0.24, h0], [h1, h1 + 0.24]] as const) slab(at, at + 0.34, 3.7, 7.2, z0, z1, dark);
    slab(at, at + 0.4, 7, 7.3, h0 - 0.24, h1 + 0.24, dark);
    slab(at, at + 0.95, 3.45, 3.7, h0 - 0.5, h1 + 0.5, col("#b98a52"));
    [col("#c8423a"), col("#f0b84a"), col("#58a85a"), col("#f3e6cc")].forEach((c, i) => slab(at + 0.3, at + 0.62, 3.7, 4.35 + (i % 2) * 0.3, h0 + 0.4 + i * 0.95, h0 + 0.8 + i * 0.95, c));
    slab(at, at + 0.7, 7.75, 7.9, -0.85, -0.45, iron);
    slab(at + 0.45, at + 0.85, 7.45, 7.75, -0.9, -0.4, col("#f6e2b0"), { glow: col("#ffd27a").multiplyScalar(2.2) });
    slab(at, at + 0.22, 0.5, 8.6, sz0 + 0.02, sz0 + 0.3, col("#6f7a80"));
    for (const y of [2.6, 5, 7.4]) slab(at, at + 0.3, y, y + 0.18, sz0 - 0.04, sz0 + 0.36, iron);
  }
  // (Two crates and a sack of corn by it.)
  const crate = (x: number, y: number, z: number, s: number, c: THREE.Color) => {
    slab(x, x + s, y, y + s * 0.72, z, z + s, c);
    for (const h of [0.14, 0.5]) slab(x - 0.03, x + s + 0.03, y + s * h, y + s * (h + 0.1), z - 0.03, z + s + 0.03, dark);
  };
  crate(sx1 + 0.2, 0.5, sz0 + 0.4, 2.1, col("#b98a52"));
  crate(sx1 + 0.35, 2.02, sz0 + 0.7, 1.6, col("#a97a46"));
  crate(sx1 + 0.3, 0.5, sz0 + 2.8, 1.4, col("#c8423a"));

  // The side (toward -z): the same planks, a shelf, and Lou's gas bottle.
  for (let x = sx0, i = 0; x < sx1 - 0.05; x += 0.9, i++) slab(x + 0.04, Math.min(sx1, x + 0.9) - 0.04, 0.5, 8.5, sz0 - 0.14, sz0, wood[(i + 1) % 3]!);
  slab(sx0, sx1, 0.5, 8.5, sz0 - 0.06, sz0 + 0.02, dark);
  slab(sx0 + 1.2, sx0 + 4.8, 4.6, 4.8, sz0 - 0.8, sz0 - 0.14, dark);
  [col("#58a85a"), col("#f0b84a"), col("#c8423a"), col("#2c9aa0"), col("#f3e6cc")].forEach((c, i) => slab(sx0 + 1.5 + i * 0.65, sx0 + 1.95 + i * 0.65, 4.8, 5.45 + (i % 2) * 0.25, sz0 - 0.6, sz0 - 0.25, c));
  slab(sx1 - 2.2, sx1 - 0.9, 0.5, 2.9, sz0 - 1.1, sz0 - 0.2, col("#3f7fa8"));
  slab(sx1 - 1.75, sx1 - 1.35, 2.9, 3.3, sz0 - 0.8, sz0 - 0.45, iron);

  // The chalk board on the front of the counter: it faces the way one comes up the street.
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [360, 270];
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const draw = chalk(cv, map);
  draw();
  redraw = draw;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.7), new THREE.MeshBasicMaterial({ map, color: o.night ? 0xb8ab98 : 0xd8d4cc, toneMapped: false }));
  board.position.set(sx0 + 3.2, 2.1, sz1 + 0.16);
  o.group.add(board);
  slab(sx0 + 1.34, sx0 + 5.06, 0.7, 3.5, sz1 + 0.02, sz1 + 0.14, dark);
}
