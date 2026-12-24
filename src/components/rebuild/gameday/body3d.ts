/**
 * Jump In — the players' bodies. One smooth skinned mesh per player instead of a stack of capsules and boxes: a
 * tapered jersey over shoulder pads, football pants, calves, forearms, hands and cleats, swept from rings and bent at
 * the joints, plus a real helmet shell with a face opening and a cage. stage3d.ts poses the bones.
 *
 * Everything on a player except his helmet comes from one small canvas (jersey with number, name and sleeve colors,
 * then swatches for pants, socks, skin, gloves and shoes), so a player is four draw calls: body, helmet, cage, visor.
 *
 * Model units are yards at life size (about 2.0 tall); the model faces −Z. Colors are fixed paint from the Kit.
 */
import * as THREE from "three";
import { BI, bodyOf, PLAIN_BUILD, shaper, STRAIGHT, type Athlete, type Build } from "@/components/rebuild/athlete/athlete";

export const HIP = 0.98;
export const THIGH = 0.46;
export const SHIN = 0.44;
export const ANKLE = 0.08;
/** Shoulder joints, out from the spine and up from the hips. */
export const SHOULDER: [number, number] = [0.335, 0.5];
export const UPPER = 0.29;

/** Bone order in the skeleton. */
export const BONES = ["pelvis", "spine", "head", "armL", "elbowL", "armR", "elbowR", "legL", "kneeL", "footL", "legR", "kneeR", "footR"] as const;
type Bone = (typeof BONES)[number];
const B = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<Bone, number>;

// ---------------------------------------------------------------- the paint

const TW = 512;
const TH = 256;
/** Rows of the canvas under this are swatches; the jersey is the rest. */
const JERSEY_V = 0.25;
const SWATCH = ["jersey", "trim", "pants", "sock", "skin", "glove", "shoe", "sole"] as const;
type Reg = "body" | (typeof SWATCH)[number];

export interface Paint {
  jersey: string;
  trim: string;
  ink: string;
  outline: string;
  pants: string;
  stripe: string;
  sock: string;
  skin: string;
  glove: string;
  shoe: string;
}

let displayFont = "";
/** The app's scoreboard type, for numbers and names. */
export function fontOf(): string {
  if (!displayFont) displayFont = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "system-ui, sans-serif";
  return displayFont;
}

/** One player's jersey and everything else he's wearing. */
export function paintPlayer(p: Paint, num: string, name: string): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = TW;
  cv.height = TH;
  const c = cv.getContext("2d") as CanvasRenderingContext2D;
  const jh = TH * (1 - JERSEY_V);
  c.fillStyle = p.jersey;
  c.fillRect(0, 0, TW, jh);
  // Collar and hem in the trim color; side panels a shade darker.
  c.fillStyle = "rgba(0,0,0,0.13)";
  for (const x of [0, TW * 0.5]) c.fillRect(x - 26, 0, 52, jh);
  c.fillRect(TW - 26, 0, 26, jh);
  c.fillStyle = p.trim;
  c.fillRect(0, 0, TW, 13);
  c.fillRect(0, jh - 12, TW, 5);
  const font = fontOf();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  const word = (text: string, x: number, y: number, size: number, maxW: number, line: number) => {
    c.save();
    c.translate(x, y);
    c.font = `800 ${size}px ${font}`;
    const w = c.measureText(text).width;
    c.scale(Math.min(1, maxW / Math.max(1, w)), 1);
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = p.outline;
      c.strokeText(text, 0, 0);
    }
    c.fillStyle = p.ink;
    c.fillText(text, 0, 0);
    c.restore();
  };
  // Back: name over the number. Front: the number. (The canvas wraps the chest once: front at a quarter, back at three.)
  if (num) {
    word(num, TW * 0.75, jh * 0.6, 112, 118, 9);
    word(num, TW * 0.25, jh * 0.52, 92, 104, 8);
  }
  if (name.length > 1) word(name.toUpperCase(), TW * 0.75, jh * 0.265, 25, 128, 0);
  const cell = TW / SWATCH.length;
  const cols: Record<(typeof SWATCH)[number], string> = { jersey: p.jersey, trim: p.trim, pants: p.pants, sock: p.sock, skin: p.skin, glove: p.glove, shoe: p.shoe, sole: "#e9ebee" };
  SWATCH.forEach((k, i) => {
    c.fillStyle = cols[k];
    c.fillRect(i * cell, jh, cell, TH - jh);
  });
  // The pants swatch runs from the outside of the leg to the inside: a stripe down the seam.
  c.fillStyle = p.stripe;
  c.fillRect(2 * cell, jh, 11, TH - jh);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Cloth: soft folds and a fine mesh, as a bump map every player shares. */
export function clothBump(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d") as CanvasRenderingContext2D;
  c.fillStyle = "#808080";
  c.fillRect(0, 0, 128, 128);
  const rnd = (i: number) => (Math.imul(i * 2654435 + 97, 1597334677) >>> 0) / 4294967296;
  for (let i = 0; i < 26; i++) {
    const [x, y, a, l] = [rnd(i) * 128, rnd(i + 50) * 128, (rnd(i + 90) - 0.5) * 1.5 + (i % 3 ? 0.4 : 1.4), 24 + rnd(i + 130) * 50];
    for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]] as const) {
      const g = c.createLinearGradient(x + ox - Math.sin(a) * 7, y + oy + Math.cos(a) * 7, x + ox + Math.sin(a) * 7, y + oy - Math.cos(a) * 7);
      g.addColorStop(0, "rgba(128,128,128,0)");
      g.addColorStop(0.5, i % 2 ? "rgba(225,225,225,0.42)" : "rgba(30,30,30,0.42)");
      g.addColorStop(1, "rgba(128,128,128,0)");
      c.strokeStyle = g;
      c.lineWidth = 12;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(x + ox - (Math.cos(a) * l) / 2, y + oy - (Math.sin(a) * l) / 2);
      c.lineTo(x + ox + (Math.cos(a) * l) / 2, y + oy + (Math.sin(a) * l) / 2);
      c.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.channel = 1;
  return t;
}

// ---------------------------------------------------------------- the sweep

interface Ring {
  y: number;
  x?: number;
  z?: number;
  rx: number;
  rz: number;
  /** Extra belly or glute: how far the back (+) or front (−) bulges past the ellipse. */
  back?: number;
  front?: number;
  w: [Bone, number][];
  r: Reg;
  /** How much light gets in (1 = open, lower = tucked in a fold or under the pads). */
  ao?: number;
}

class Builder {
  pos: number[] = [];
  uv: number[] = [];
  uv1: number[] = [];
  col: number[] = [];
  si: number[] = [];
  sw: number[] = [];
  idx: number[] = [];
  /** Pairs of vertices that sit on top of each other along a seam: their normals are averaged. */
  seams: [number, number][] = [];

  /** `outer` is the angle (0 = +x) that counts as the outside of the limb, for the stripe down the pants. */
  /** Skip every other ring that only shapes a curve (never one where the material changes). */
  low = false;
  loft(all: Ring[], seg: number, o: { n?: number; outer?: number; top?: boolean; bottom?: boolean } = {}) {
    const rings = !this.low ? all : all.filter((g, i) => i === 0 || i === all.length - 1 || i % 2 === 0 || g.r !== all[i - 1]?.r || g.r !== all[i + 1]?.r);
    const start = this.pos.length / 3;
    const n = o.n ?? 2;
    let run = 0;
    rings.forEach((g, i) => {
      const prev = rings[i - 1];
      if (prev) run += Math.hypot(g.y - prev.y, (g.x ?? 0) - (prev.x ?? 0));
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        const [ca, sa] = [Math.cos(a), Math.sin(a)];
        const ex = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n);
        const ez = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n);
        const bulge = sa > 0 ? (g.back ?? 0) * sa * sa : -(g.front ?? 0) * sa * sa;
        this.pos.push((g.x ?? 0) + ex * g.rx, g.y, (g.z ?? 0) + ez * g.rz + bulge);
        if (g.r === "body") {
          // Angle right round the chest, height up it.
          this.uv.push(1 - k / seg, JERSEY_V + ((g.y - HIP + 0.04) / 0.76) * (1 - JERSEY_V));
        } else {
          const cell = SWATCH.indexOf(g.r);
          let f = 0.5;
          if (g.r === "pants" && o.outer !== undefined) {
            const d = Math.abs(Math.atan2(Math.sin(a - o.outer), Math.cos(a - o.outer))) / Math.PI;
            f = 0.02 + d * 0.94;
          }
          this.uv.push((cell + f) / SWATCH.length, JERSEY_V / 2);
        }
        this.uv1.push((k / seg) * 2, run * 2.6);
        const ao = g.ao ?? 1;
        this.col.push(ao, ao, ao);
        const w = [...g.w, ["pelvis", 0], ["pelvis", 0], ["pelvis", 0], ["pelvis", 0]].slice(0, 4) as [Bone, number][];
        for (const [b, v] of w) {
          this.si.push(B[b]);
          this.sw.push(v);
        }
      }
      this.seams.push([start + i * (seg + 1), start + i * (seg + 1) + seg]);
    });
    const at = (i: number, k: number) => start + i * (seg + 1) + k;
    // Rings run bottom to top or top to bottom; wind so the outside faces out either way.
    const up = (rings[rings.length - 1] as Ring).y > (rings[0] as Ring).y;
    for (let i = 0; i < rings.length - 1; i++)
      for (let k = 0; k < seg; k++) {
        const [a, b, c, d] = [at(i, k), at(i, k + 1), at(i + 1, k), at(i + 1, k + 1)];
        if (up) this.idx.push(a, c, b, b, c, d);
        else this.idx.push(a, b, c, b, d, c);
      }
  }

  /** A shoe: swept heel to toe instead of up. */
  shoe(x: number, bone: Bone, k: number) {
    // [distance from the ankle toward the toe, half width, top, bottom]
    const R: [number, number, number, number][] = [
      [-0.077, 0.002, 0.04, 0.034],
      [-0.075, 0.018, 0.05, 0.022],
      [-0.066, 0.04, 0.085, 0.006],
      [-0.02, 0.05, 0.12, 0.0],
      [0.04, 0.05, 0.112, 0.0],
      [0.09, 0.054, 0.086, 0.0],
      [0.14, 0.056, 0.066, 0.002],
      [0.18, 0.047, 0.052, 0.008],
      [0.205, 0.022, 0.034, 0.016],
      [0.209, 0.002, 0.026, 0.022],
    ];
    const seg = 10;
    const start = this.pos.length / 3;
    R.forEach(([d, hw, top, bot], i) => {
      for (let q = 0; q <= seg; q++) {
        const a = (q / seg) * Math.PI * 2;
        const [ca, sa] = [Math.cos(a), Math.sin(a)];
        const y = sa > 0 ? bot + (top - bot) * (0.35 + 0.65 * sa) : bot + (top - bot) * 0.35 * (1 + sa);
        this.pos.push(x + Math.sign(ca) * Math.pow(Math.abs(ca), 0.75) * hw * k, y, -d * (0.6 + 0.4 * k) * 1.05);
        const sole = sa < -0.35;
        this.uv.push((SWATCH.indexOf(sole ? "sole" : "shoe") + 0.5) / SWATCH.length, JERSEY_V / 2);
        this.uv1.push(q / seg, i * 0.2);
        const ao = sole ? 0.55 : 0.95;
        this.col.push(ao, ao, ao);
        this.si.push(B[bone], 0, 0, 0);
        this.sw.push(1, 0, 0, 0);
      }
      this.seams.push([start + i * (seg + 1), start + i * (seg + 1) + seg]);
    });
    for (let i = 0; i < R.length - 1; i++)
      for (let q = 0; q < seg; q++) {
        const [a, b, c, d] = [start + i * (seg + 1) + q, start + i * (seg + 1) + q + 1, start + (i + 1) * (seg + 1) + q, start + (i + 1) * (seg + 1) + q + 1];
        this.idx.push(a, c, b, b, c, d);
      }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("uv1", new THREE.Float32BufferAttribute(this.uv1, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const nm = g.getAttribute("normal") as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (const [a, b] of this.seams) {
      v.set(nm.getX(a) + nm.getX(b), nm.getY(a) + nm.getY(b), nm.getZ(a) + nm.getZ(b)).normalize();
      nm.setXYZ(a, v.x, v.y, v.z);
      nm.setXYZ(b, v.x, v.y, v.z);
    }
    return g;
  }
}

/** Rings that share a height but change what they're made of: the edge of a sleeve, a sock, a waistband. */
const edge = (g: Ring, r: Reg, grow = 0): Ring => ({ ...g, r, rx: g.rx + grow, rz: g.rz + grow, y: g.y - 0.001 });

/**
 * A body. `bulk` 0 = a receiver, 1 = a lineman. Everyone shares the same joints, so every pose works on every body.
 */
export function buildBody(bulk: number, low = false): THREE.BufferGeometry {
  const b = new Builder();
  b.low = low;
  const m = (a: number, z: number) => a + (z - a) * bulk;
  const S = low ? 8 : 16;
  const L = low ? 5 : 10;
  const H = HIP;
  // Hips and seat (pants).
  b.loft(
    [
      { y: H - 0.2, rx: m(0.1, 0.13), rz: m(0.1, 0.13), w: [["pelvis", 1]], r: "pants", ao: 0.5 },
      { y: H - 0.14, rx: m(0.172, 0.215), rz: m(0.125, 0.165), back: 0.03, w: [["pelvis", 1]], r: "pants", ao: 0.72 },
      { y: H - 0.06, rx: m(0.186, 0.24), rz: m(0.132, 0.178), back: 0.045, w: [["pelvis", 1]], r: "pants", ao: 0.92 },
      { y: H + 0.02, rx: m(0.176, 0.235), rz: m(0.124, 0.182), back: 0.02, front: m(0, 0.03), w: [["pelvis", 1]], r: "pants", ao: 0.9 },
      { y: H + 0.06, rx: m(0.17, 0.232), rz: m(0.12, 0.182), front: m(0, 0.04), w: [["pelvis", 0.7], ["spine", 0.3]], r: "pants", ao: 0.75 },
    ],
    S,
    { n: 2.3 },
  );
  // Jersey: tucked at the waist, up the back, out over the pads, in to the collar.
  const j = (y: number, rx: number, rz: number, ao = 1, x: Partial<Ring> = {}): Ring => ({ y: H + y, rx, rz, w: [["spine", 1]], r: "body", ao, ...x });
  b.loft(
    [
      j(0.0, m(0.18, 0.243), m(0.13, 0.19), 0.8, { w: [["pelvis", 0.75], ["spine", 0.25]], front: m(0, 0.045) }),
      j(0.06, m(0.186, 0.25), m(0.135, 0.195), 0.86, { w: [["pelvis", 0.4], ["spine", 0.6]], front: m(0, 0.06) }),
      j(0.14, m(0.198, 0.262), m(0.138, 0.198), 0.94, { w: [["pelvis", 0.1], ["spine", 0.9]], front: m(0, 0.055) }),
      j(0.24, m(0.226, 0.276), m(0.146, 0.19), 0.96, { front: m(0, 0.035) }),
      j(0.34, m(0.258, 0.3), m(0.158, 0.186), 0.95, { front: 0.012, back: 0.012 }),
      j(0.42, m(0.285, 0.325), m(0.166, 0.19), 0.94, { front: 0.022, back: 0.02 }),
      // The bottom edge of the pads.
      j(0.455, m(0.318, 0.358), m(0.176, 0.198), 0.97, { front: 0.028, back: 0.026 }),
      j(0.5, m(0.358, 0.398), m(0.178, 0.2), 1, { front: 0.03, back: 0.03 }),
      j(0.545, m(0.375, 0.415), m(0.172, 0.194), 1.03, { front: 0.024, back: 0.03 }),
      j(0.59, m(0.352, 0.392), m(0.158, 0.18), 1.05, { back: 0.024 }),
      j(0.63, m(0.28, 0.318), m(0.136, 0.156), 1.02, { back: 0.012 }),
      j(0.662, m(0.18, 0.2), m(0.11, 0.126), 0.9),
      j(0.685, m(0.118, 0.13), m(0.1, 0.11), 0.7),
      j(0.69, m(0.092, 0.1), m(0.085, 0.092), 0.5),
    ],
    S,
    { n: 2.25 },
  );
  // Neck.
  b.loft(
    [
      { y: H + 0.62, z: 0.012, rx: m(0.082, 0.098), rz: m(0.084, 0.098), w: [["spine", 1]], r: "skin", ao: 0.5 },
      { y: H + 0.71, z: 0.006, rx: m(0.074, 0.09), rz: m(0.076, 0.09), w: [["spine", 0.6], ["head", 0.4]], r: "skin", ao: 0.62 },
      { y: H + 0.79, z: 0, rx: m(0.07, 0.084), rz: m(0.072, 0.086), w: [["head", 1]], r: "skin", ao: 0.55 },
    ],
    L,
  );
  for (const s of [-1, 1] as const) {
    const [leg, knee, foot, arm, elbow] = s < 0 ? (["legL", "kneeL", "footL", "armL", "elbowL"] as const) : (["legR", "kneeR", "footR", "armR", "elbowR"] as const);
    const outer = s < 0 ? Math.PI : 0;
    // Leg: thigh, knee pad, calf, ankle.
    const hx = s * m(0.098, 0.125);
    const t = m(1, 1.24);
    const K = H - THIGH;
    const g = (y: number, rx: number, rz: number, r: Reg, w: Ring["w"], x: Partial<Ring> = {}): Ring => ({ y, x: hx, rx, rz, w, r, ...x });
    const pantsEnd = g(K - 0.05, 0.068 * t, 0.076 * t, "pants", [[leg, 0.25], [knee, 0.75]], { ao: 0.85, front: 0.006 });
    const shoeTop = g(H - THIGH - SHIN + 0.055, 0.045 * t, 0.052 * t, "sock", [[knee, 0.6], [foot, 0.4]], { ao: 0.85 });
    b.loft(
      [
        g(H + 0.0, 0.098 * t, 0.112 * t, "pants", [["pelvis", 0.72], [leg, 0.28]], { ao: 0.75, back: 0.02 }),
        g(H - 0.07, 0.106 * t, 0.122 * t, "pants", [["pelvis", 0.36], [leg, 0.64]], { ao: 0.86, back: 0.02, front: 0.01 }),
        g(H - 0.15, 0.106 * t, 0.122 * t, "pants", [["pelvis", 0.06], [leg, 0.94]], { ao: 0.94, front: 0.016 }),
        g(H - 0.24, 0.099 * t, 0.112 * t, "pants", [[leg, 1]], { front: 0.02 }),
        g(H - 0.34, 0.085 * t, 0.095 * t, "pants", [[leg, 1]], { front: 0.014 }),
        g(K + 0.05, 0.073 * t, 0.082 * t, "pants", [[leg, 0.82], [knee, 0.18]], { front: 0.014 }),
        // The knee pad.
        g(K, 0.072 * t, 0.082 * t, "pants", [[leg, 0.5], [knee, 0.5]], { front: 0.02, ao: 1.03 }),
        pantsEnd,
        edge(pantsEnd, "sock", -0.006),
        g(K - 0.12, 0.066 * t, 0.07 * t, "sock", [[knee, 1]], { back: 0.026 }),
        g(K - 0.19, 0.064 * t, 0.066 * t, "sock", [[knee, 1]], { back: 0.03 }),
        g(K - 0.28, 0.051 * t, 0.055 * t, "sock", [[knee, 1]], { back: 0.012 }),
        shoeTop,
        edge(shoeTop, "shoe", 0.008),
        g(H - THIGH - SHIN + 0.0, 0.054 * t, 0.062 * t, "shoe", [[knee, 0.2], [foot, 0.8]], { ao: 0.9, z: 0.004 }),
        g(H - THIGH - SHIN - 0.03, 0.056 * t, 0.07 * t, "shoe", [[foot, 1]], { ao: 0.8, z: 0.004 }),
      ],
      L,
      { outer, n: 2.1 },
    );
    // Foot: swept heel to toe, then laid down.
    b.shoe(hx, foot, t);
    // Arm: over the pad, sleeve, biceps, elbow, forearm, wrist, hand.
    const ax = s * SHOULDER[0];
    const Y = H + SHOULDER[1];
    const E = Y - UPPER;
    const f = m(1, 1.22);
    const h = (y: number, rx: number, rz: number, r: Reg, w: Ring["w"], x: Partial<Ring> = {}): Ring => ({ y, x: ax, rx, rz, w, r, ...x });
    const hem = h(Y - 0.145, 0.082 * f, 0.09 * f, "jersey", [[arm, 1]], { x: ax + s * 0.024, ao: 0.95 });
    const cuff = h(Y - 0.168, 0.082 * f, 0.09 * f, "trim", [[arm, 1]], { x: ax + s * 0.024, ao: 0.9 });
    const wrist = h(E - 0.235, 0.034 * f, 0.04 * f, "skin", [[elbow, 1]], { x: ax + s * 0.012 });
    b.loft(
      [
        h(Y + 0.082, 0.03 * f, 0.045 * f, "jersey", [["spine", 0.8], [arm, 0.2]], { x: ax - s * 0.03 }),
        h(Y + 0.066, 0.078 * f, 0.09 * f, "jersey", [["spine", 0.65], [arm, 0.35]], { x: ax - s * 0.012 }),
        h(Y + 0.03, 0.106 * f, 0.112 * f, "jersey", [["spine", 0.4], [arm, 0.6]], { x: ax + s * 0.004, ao: 1.02 }),
        h(Y - 0.025, 0.11 * f, 0.114 * f, "jersey", [["spine", 0.15], [arm, 0.85]], { x: ax + s * 0.016 }),
        h(Y - 0.085, 0.096 * f, 0.103 * f, "jersey", [[arm, 1]], { x: ax + s * 0.022, ao: 0.98 }),
        hem,
        edge(hem, "trim", 0.002),
        cuff,
        edge(cuff, "skin", -0.018),
        h(Y - 0.205, 0.066 * f, 0.074 * f, "skin", [[arm, 1]], { x: ax + s * 0.022, front: 0.008 }),
        h(E + 0.045, 0.057 * f, 0.062 * f, "skin", [[arm, 0.8], [elbow, 0.2]], { x: ax + s * 0.018 }),
        h(E, 0.054 * f, 0.058 * f, "skin", [[arm, 0.5], [elbow, 0.5]], { x: ax + s * 0.015 }),
        h(E - 0.05, 0.058 * f, 0.062 * f, "skin", [[arm, 0.15], [elbow, 0.85]], { x: ax + s * 0.016 }),
        h(E - 0.105, 0.056 * f, 0.058 * f, "skin", [[elbow, 1]], { x: ax + s * 0.015 }),
        h(E - 0.175, 0.044 * f, 0.048 * f, "skin", [[elbow, 1]], { x: ax + s * 0.013 }),
        wrist,
        edge(wrist, "glove", 0.007),
        h(E - 0.275, 0.034 * f, 0.055 * f, "glove", [[elbow, 1]], { x: ax + s * 0.01 }),
        h(E - 0.325, 0.032 * f, 0.056 * f, "glove", [[elbow, 1]], { x: ax + s * 0.004, z: -0.004 }),
        h(E - 0.375, 0.027 * f, 0.047 * f, "glove", [[elbow, 1]], { x: ax - s * 0.006, z: -0.008 }),
        h(E - 0.402, 0.014 * f, 0.028 * f, "glove", [[elbow, 1]], { x: ax - s * 0.012, z: -0.01 }),
        h(E - 0.41, 0.001, 0.001, "glove", [[elbow, 1]], { x: ax - s * 0.013, z: -0.01 }),
      ],
      L,
      { n: 2.1 },
    );
  }
  return b.geometry();
}

// ---------------------------------------------------------------- helmet

const HR: [number, number, number] = [0.148, 0.165, 0.178];
/** How far down the shell comes at each angle round the head (0 = the face, π = the back of the neck), as an elevation. */
function hemOf(a: number): number {
  const k = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  const s = (x: number, lo: number, hi: number) => {
    const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
    return u * u * (3 - 2 * u);
  };
  // Brow over the eyes, down the front of the ear to the jaw, level round the back.
  return 0.3 - s(k, 0.72, 1.12) * 1.22 + s(k, 1.7, 2.5) * 0.16;
}

/** The shell: a swept dome with the face cut out of it. UV wraps front (0) to front (1), crown at the top. */
function shellGeometry(NA = 36, NE = 10): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NE; i++)
    for (let k = 0; k <= NA; k++) {
      const a = (k / NA) * Math.PI * 2;
      const el = Math.PI / 2 + (hemOf(a) - Math.PI / 2) * (i / NE);
      const [ce, se] = [Math.cos(el), Math.sin(el)];
      // Fuller at the back of the head, and the jaw flaps tuck in a touch.
      const back = 1 + 0.07 * Math.max(0, -Math.cos(a)) * ce;
      const tuck = 1 - 0.1 * Math.max(0, -se) * Math.max(0, Math.sin(Math.abs(a > Math.PI ? a - Math.PI * 2 : a)));
      pos.push(Math.sin(a) * ce * HR[0] * tuck, se * HR[1], -Math.cos(a) * ce * HR[2] * back);
      uv.push(1 - k / NA, 0.5 + el / Math.PI);
    }
  for (let i = 0; i < NE; i++)
    for (let k = 0; k < NA; k++) {
      const [a, b, c, d] = [i * (NA + 1) + k, i * (NA + 1) + k + 1, (i + 1) * (NA + 1) + k, (i + 1) * (NA + 1) + k + 1];
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Join a few geometries that only need positions and normals. */
function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const g of list) {
    const base = pos.length / 3;
    const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** The cage: bars bent round the face and two uprights, as one mesh. */
function cageGeometry(): THREE.BufferGeometry {
  const bar = (pts: [number, number, number][], r = 0.0085) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 9, r, 4);
  const arc = (y: number, out: number, wide: number, y1 = y): [number, number, number][] =>
    [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((u) => {
      const a = u * 1.12;
      return [Math.sin(a) * wide, y1 + (y - y1) * Math.cos(a), -Math.cos(a) * out];
    });
  return join([
    bar(arc(-0.03, 0.232, 0.15, -0.012)),
    bar(arc(-0.088, 0.238, 0.148, -0.07)),
    bar(arc(-0.142, 0.222, 0.14, -0.115), 0.0095),
    bar([[-0.045, 0.04, -0.186], [-0.047, -0.03, -0.226], [-0.045, -0.088, -0.231], [-0.04, -0.14, -0.215]]),
    bar([[0.045, 0.04, -0.186], [0.047, -0.03, -0.226], [0.045, -0.088, -0.231], [0.04, -0.14, -0.215]]),
  ]);
}

/** What's inside the helmet: a face with a brow, a jaw and dark around the eyes. */
function faceGeometry(w = 14, h = 12): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, w, h);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const jaw = y < 0 ? 1 + y * 0.28 : 1;
    const front = z < 0 ? 1 : 0;
    // Nose and brow.
    const nose = front * Math.exp(-((x / 0.17) ** 2) - ((y + 0.1) / 0.24) ** 2) * 0.17;
    p.setXYZ(i, x * 0.108 * jaw, y * 0.142 - 0.012, z * 0.142 - nose * 0.142);
    const eyes = front * Math.exp(-(((Math.abs(x) - 0.36) / 0.24) ** 2) - ((y - 0.13) / 0.12) ** 2);
    const shade = (1 - 0.62 * eyes) * (y > 0.35 ? 0.45 : 0.86);
    col.push(shade, shade, shade);
    uv.setXY(i, (SWATCH.indexOf("skin") + 0.5) / SWATCH.length, JERSEY_V / 2);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv1", g.getAttribute("uv").clone());
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- the athlete in pads (athlete/)

const PW = 512;
const PH = 512;
/** The picture: jersey on the top half (front left, back right), a face, then flat patches. */
const FACE_R = [0, 256, 192, 192] as const;
const PATCH = ["skin", "pants", "stripe", "sock", "shoe", "sole", "glove", "trim", "belt"] as const;
const patchAt = (k: (typeof PATCH)[number]): [number, number] => {
  const i = PATCH.indexOf(k);
  return [(200 + (i % 4) * 76 + 36) / PW, 1 - (264 + Math.floor(i / 4) * 76 + 36) / PH];
};

/** One man in pads: jersey with number and name, his face behind the bars, and the flat colors of the rest. */
export function paintAthlete(p: Paint, num: string, name: string, seed: number): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = PW;
  cv.height = PH;
  const c = cv.getContext("2d") as CanvasRenderingContext2D;
  const font = fontOf();
  c.fillStyle = p.jersey;
  c.fillRect(0, 0, PW, 256);
  // Side panels in shade, a stripe over each shoulder in the trim color.
  for (const x of [0, 256, 512]) {
    const g = c.createLinearGradient(x - 46, 0, x + 46, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.5, "rgba(0,0,0,0.24)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x - 46, 0, 92, 256);
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  const word = (text: string, x: number, y: number, size: number, maxW: number, line: number) => {
    c.save();
    c.translate(x, y);
    c.font = `800 ${size}px ${font}`;
    const w = c.measureText(text).width;
    c.scale(Math.min(1.12, maxW / Math.max(1, w)), 1);
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = p.outline;
      c.strokeText(text, 0, 0);
    }
    c.fillStyle = p.ink;
    c.fillText(text, 0, 0);
    c.restore();
  };
  if (num) {
    word(num, 128, 132, 112, 104, 8);
    word(num, 384, 138, 136, 126, 9);
  }
  if (name.length > 1) word(name.toUpperCase(), 384, 56, 31, 130, 0);
  // His face: enough of one to look back at you through the bars.
  {
    const [x0, y0, w, h] = FACE_R;
    c.save();
    c.translate(x0, y0);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.fillStyle = p.skin;
    c.fillRect(0, 0, w, h);
    const m = w / 2;
    const ey = h * 0.44;
    for (const sd of [-1, 1]) {
      const g = c.createRadialGradient(m + sd * 19, ey, 1, m + sd * 19, ey, 15);
      g.addColorStop(0, "rgba(20,10,6,0.5)");
      g.addColorStop(1, "rgba(20,10,6,0)");
      c.fillStyle = g;
      c.fillRect(m + sd * 19 - 16, ey - 14, 32, 28);
      c.fillStyle = "#e9e4dc";
      c.beginPath();
      c.ellipse(m + sd * 19, ey, 6.2, 2.7, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1a100b";
      c.beginPath();
      c.arc(m + sd * 19, ey, 2.7, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(18,10,7,0.9)";
      c.lineWidth = 3.4;
      c.beginPath();
      c.moveTo(m + sd * 9, ey - 9);
      c.quadraticCurveTo(m + sd * 20, ey - 14, m + sd * 30, ey - 8);
      c.stroke();
    }
    c.fillStyle = "rgba(70,20,14,0.5)";
    c.fillRect(m - 13, h * 0.64, 26, 4);
    if (seed % 5 !== 0) {
      // Beards: a shadow, a goatee, or a full one.
      const full = seed % 5 > 2;
      c.fillStyle = seed % 5 === 1 ? "rgba(18,12,9,0.35)" : "rgba(18,12,9,0.8)";
      if (full) {
        c.beginPath();
        c.moveTo(m - 58, h * 0.5);
        c.quadraticCurveTo(m - 40, h * 0.66, m - 18, h * 0.63);
        c.lineTo(m - 18, h * 0.69);
        c.lineTo(m + 18, h * 0.69);
        c.lineTo(m + 18, h * 0.63);
        c.quadraticCurveTo(m + 40, h * 0.66, m + 58, h * 0.5);
        c.lineTo(m + 58, h * 0.86);
        c.lineTo(m - 58, h * 0.86);
        c.closePath();
        c.fill();
      } else c.fillRect(m - 15, h * 0.7, 30, h * 0.13);
      c.fillRect(m - 17, h * 0.605, 34, 4.5);
    }
    c.restore();
  }
  const cols: Record<(typeof PATCH)[number], string> = { skin: p.skin, pants: p.pants, stripe: p.stripe, sock: p.sock, shoe: p.shoe, sole: "#e4e6ea", glove: p.glove, trim: p.trim, belt: "#15171c" };
  PATCH.forEach((k, i) => {
    c.fillStyle = cols[k];
    c.fillRect(200 + (i % 4) * 76, 264 + Math.floor(i / 4) * 76, 72, 72);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A lineman, a linebacker, a corner: how his weight sits on him (0 = 190 pounds and lean, 1 = 320). */
export function padBuild(bulk: number, more: Partial<Build> = {}): Build {
  const b = Math.max(-0.2, Math.min(1.15, bulk));
  const m = (k: keyof Build) => more[k] ?? 1;
  return { shoulders: (0.99 + b * 0.09) * m("shoulders"), chest: (0.97 + b * 0.27) * m("chest"), waist: (0.97 + b * 0.44) * m("waist"), neck: (1 + b * 0.2) * m("neck"), arms: (0.98 + b * 0.24) * m("arms"), legs: (0.98 + b * 0.22) * m("legs"), reach: m("reach") };
}

/** How tall the old figure stands in its own units, helmet and all; everything hung on a player is measured in them. */
export const TALL = 1.96;
/** The old figure's front is −z, the athlete's +z. */
export const ABOUT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
/** A place on each joint for helmets and gear, in the old figure's directions and units (`size` = scene lengths in one of them). */
export function hangers(ath: Athlete, size: number): Record<string, THREE.Object3D> {
  const hang = (bone: number) => {
    const o = new THREE.Object3D();
    o.quaternion.copy(STRAIGHT[bone]!).invert().multiply(ABOUT);
    o.scale.setScalar(size);
    ath.bones[bone]!.add(o);
    return o;
  };
  const at: Record<string, THREE.Object3D> = { pelvis: hang(BI.hips), torso: hang(BI.chest), head: hang(BI.head) };
  at["torso"]!.position.y = (HIP - 0.715 * TALL) * size;
  at["head"]!.position.set(0, (0.936 - 0.892) * TALL * size, -0.004 * TALL * size);
  for (const [s, L] of [["p", "L"], ["n", "R"]] as const) {
    at[`arm${L}`] = hang(BI[`arm${s}`]);
    at[`elbow${L}`] = hang(BI[`fore${s}`]);
    at[`hand${L}`] = hang(BI[`hand${s}`]);
    at[`leg${L}`] = hang(BI[`thigh${s}`]);
    at[`knee${L}`] = hang(BI[`shin${s}`]);
    at[`foot${L}`] = hang(BI[`foot${s}`]);
  }
  return at;
}
export function hangParts(root: THREE.Object3D, h: Record<string, THREE.Object3D>) {
  const two = (k: string): [THREE.Object3D, THREE.Object3D] => [h[`${k}L`]!, h[`${k}R`]!];
  return { root, pelvis: h["pelvis"]!, torso: h["torso"]!, head: h["head"]!, upperArm: two("arm"), forearm: two("elbow"), hand: two("hand"), thigh: two("leg"), shin: two("knee"), foot: two("foot") };
}

const pads = new Map<string, THREE.BufferGeometry>();
/** The body in pads for a build, in heights, bound in the athlete's own pose. Kept and shared. */
export function padBody(build: Build = PLAIN_BUILD, shared = true, head = true): THREE.BufferGeometry {
  const key = Object.values(build).map((x: number) => x.toFixed(2)).join();
  const had = shared ? pads.get(key) : undefined;
  if (had) return had;
  const d = bodyOf("nfl");
  const put = shaper(build);
  const pos = new Float32Array(d.v * 3);
  const nor = new Float32Array(d.v * 3);
  const uv = new Float32Array(d.v * 2);
  const col = new Float32Array(d.v * 3);
  const at = [0, 0, 0];
  const flat = [patchAt("skin"), null, null, null, patchAt("sock"), patchAt("shoe"), patchAt("sole"), patchAt("glove"), null, patchAt("stripe")] as const;
  for (let i = 0; i < d.v; i++) {
    put(d.p[i * 3]! / 30000, d.p[i * 3 + 1]! / 30000, d.p[i * 3 + 2]! / 30000, d.bi, d.bw, i * 4, at);
    pos.set(at, i * 3);
    for (let k = 0; k < 3; k++) nor[i * 3 + k] = d.n[i * 3 + k]! / 127;
    const [s, t, z] = [d.uv[i * 2]! / 20000, d.uv[i * 2 + 1]! / 20000, d.z[i]!];
    let q: readonly [number, number] = flat[z] ?? patchAt("trim");
    let shade = d.c[i]! / 200;
    if (z === 1) q = [(FACE_R[0] + 3 + s * (FACE_R[2] - 6)) / PW, 1 - (FACE_R[1] + 3 + t * (FACE_R[3] - 6)) / PH];
    else if (z === 2) q = [s, 1 - ((1 - Math.max(0, Math.min(1, t))) * 250 + 3) / PH];
    else if (z === 3) {
      q = patchAt("pants");
      shade *= 1 - Math.max(0, s - 0.6) * 0.5;
    } else if (z === 8 && d.p[i * 3 + 1]! / 30000 < 0.62) q = patchAt("belt");
    uv[i * 2] = q[0];
    uv[i * 2 + 1] = q[1];
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = shade;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(d.bi, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(d.bw, 4, true));
  if (head) g.setIndex(new THREE.BufferAttribute(d.ix, 1));
  else {
    // The menus put his own head on.
    const keep: number[] = [];
    for (let t = 0; t < d.t * 3; t += 3) {
      const k = [d.ix[t]!, d.ix[t + 1]!, d.ix[t + 2]!];
      if (k.every((i) => d.z[i] === 1 || (d.z[i] === 0 && d.p[i * 3 + 1]! > 0.845 * 30000 && Math.abs(d.p[i * 3]!) < 0.07 * 30000))) continue;
      keep.push(...k);
    }
    g.setIndex(keep);
  }
  if (shared) pads.set(key, g);
  return g;
}

/** Team paint for the helmet: the shell color, a stripe front to back, and the team's letters on both sides. */
export function paintHelmet(shell: string, stripe: string, mark: string, ink: string, edge: string): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const c = cv.getContext("2d") as CanvasRenderingContext2D;
  c.fillStyle = shell;
  c.fillRect(0, 0, 512, 256);
  // The stripe follows the middle of the head: near the crown a fixed width covers more of the angle.
  c.fillStyle = stripe;
  for (let y = 0; y < 256; y++) {
    const el = (1 - y / 256 - 0.5) * Math.PI;
    const half = Math.min(128, (Math.asin(Math.min(1, 0.135 / Math.max(0.135, Math.cos(el)))) / (Math.PI * 2)) * 512);
    for (const x of [0, 256, 512]) c.fillRect(x - half, y, half * 2, 1);
  }
  // Letters, one side reading each way so both read forward.
  c.font = `800 60px ${fontOf()}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  for (const x of [128 + 14, 384 - 14]) {
    c.save();
    c.translate(x, 112);
    const w = c.measureText(mark).width;
    c.scale(Math.min(1.05, 74 / Math.max(1, w)), 1);
    c.lineWidth = 6;
    c.strokeStyle = edge;
    c.strokeText(mark, 0, 0);
    c.fillStyle = ink;
    c.fillText(mark, 0, 0);
    c.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Shapes every player shares, made once. */
let shared: ReturnType<typeof make> | null = null;
const make = () => ({ skill: buildBody(0), mid: buildBody(0.42), big: buildBody(1), shell: shellGeometry(44, 14), cage: cageGeometry(), face: faceGeometry(), visor: visorGeometry(), shellLow: shellGeometry(16, 5), faceLow: faceGeometry(8, 7) });
export const bodyShapes = () => (shared ??= make());
export const isShared = (g: THREE.BufferGeometry) => (!!shared && Object.values(shared).includes(g)) || [...pads.values()].includes(g);

function visorGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const a = (i / N - 0.5) * 1.9;
    for (const [y, out] of [[0.052, 0.186], [0.008, 0.2], [-0.04, 0.196]] as const) pos.push(Math.sin(a) * out * 0.8, y, -Math.cos(a) * out);
    if (i < N) {
      const k = i * 3;
      idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The joints, standing straight with arms down. `body` is what stage3d tips over and lifts. */
export interface Bones {
  list: THREE.Bone[];
  by: Record<Bone, THREE.Bone>;
}
export function makeBones(): Bones {
  const by = Object.fromEntries(BONES.map((n) => [n, new THREE.Bone()])) as Record<Bone, THREE.Bone>;
  const put = (n: Bone, parent: Bone | null, x: number, y: number, z = 0) => {
    by[n].position.set(x, y, z);
    if (parent) by[parent].add(by[n]);
  };
  put("pelvis", null, 0, HIP);
  put("spine", "pelvis", 0, 0);
  put("head", "spine", 0, 0.845, -0.012);
  for (const [s, L] of [[-1, "L"], [1, "R"]] as const) {
    put(`arm${L}`, "spine", s * SHOULDER[0], SHOULDER[1]);
    put(`elbow${L}`, `arm${L}`, s * 0.015, -UPPER);
    put(`leg${L}`, "pelvis", s * 0.105, 0);
    put(`knee${L}`, `leg${L}`, 0, -THIGH);
    put(`foot${L}`, `knee${L}`, 0, -SHIN);
  }
  return { list: BONES.map((n) => by[n]), by };
}

// ---------------------------------------------------------------- people who don't play

/**
 * The same body frozen in a pose, for people drawn by the dozen (benches, coaches, officials): arms folded, hands on
 * hips, or just standing. Plain geometry: no joints to work out each frame.
 */
export type Stand = "stand" | "hips" | "folded";
export function standing(bulk: number, pose: Stand): THREE.BufferGeometry {
  const g = buildBody(bulk, true);
  const b = makeBones();
  const top = new THREE.Group();
  top.add(b.by.pelvis);
  top.updateMatrixWorld(true);
  const inv = b.list.map((x) => x.matrixWorld.clone().invert());
  for (const [s, L] of [[-1, "L"], [1, "R"]] as const) {
    const [arm, elbow] = [b.by[`arm${L}`], b.by[`elbow${L}`]];
    if (pose === "hips") {
      arm.rotation.set(-0.15, 0, s * 0.75);
      elbow.rotation.set(0.35, 0, -s * 1.75);
    } else if (pose === "folded") {
      arm.rotation.set(0.55, 0, s * 0.08);
      elbow.rotation.set(1.35, 0, -s * 1.15);
    } else {
      arm.rotation.set(0.05, 0, s * 0.1);
      elbow.rotation.set(0.25, 0, 0);
    }
    b.by[`leg${L}`].rotation.z = s * 0.07;
  }
  top.updateMatrixWorld(true);
  const m = b.list.map((x, i) => x.matrixWorld.clone().multiply(inv[i] as THREE.Matrix4));
  const [pos, si, sw] = [g.getAttribute("position") as THREE.BufferAttribute, g.getAttribute("skinIndex"), g.getAttribute("skinWeight")];
  const [v, t, out] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    out.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w) out.addScaledVector(t.copy(v).applyMatrix4(m[si.getComponent(i, k)] as THREE.Matrix4), w);
    }
    pos.setXYZ(i, out.x, out.y, out.z);
  }
  g.deleteAttribute("skinIndex");
  g.deleteAttribute("skinWeight");
  g.computeVertexNormals();
  return g;
}
/** Where a head goes on a standing body. */
export const HEAD_Y = HIP + 0.845;

/** A cap or a full head of hair for people without helmets: a dome with a bill. */
export function capGeometry(): THREE.BufferGeometry {
  const dome = new THREE.SphereGeometry(0.124, 18, 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
  dome.scale(1, 0.95, 1.22);
  dome.translate(0, 0.035, 0);
  const bill = new THREE.CylinderGeometry(0.1, 0.1, 0.012, 18, 1, false, Math.PI * 0.5, Math.PI);
  bill.scale(1, 1, 1);
  bill.rotateY(0);
  bill.translate(0, 0.045, -0.135);
  return join([dome, bill]);
}
