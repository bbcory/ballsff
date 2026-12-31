/**
 * Arcade football's field and stadium (docs/arcade-style.md): clean two-tone grass with chunky paint, a deep bowl under an
 * evening sky, glowing screens, a crowd in blocks of color, light beams, and what happens to all of it on a big play.
 *
 * stage3d.ts makes one `Arena` in place of its plain field, stands, rings and sparks when `arcadeOn()` says so, and calls it at
 * the same moments. Like the plain stadium it only looks at the play. Positions inside `stadium.group` are absolute yards:
 * X across (0 = middle), Y up, Z = −(yards from your own goal line). `over` holds what moves with the play, in scene yards.
 *
 * Nearly everything that stands still is one mesh with its light baked into its colors, so the whole place is about twenty draws.
 */
import * as THREE from "three";
import { glassOnly } from "../glass";
import { SeeMen } from "./see-men";

import { FIELD_W } from "@/lib/rebuild/play/design";
import type { PlaySim } from "@/lib/rebuild/play/sim";

import { ArcadeRibbons, ArcadeSparks, Casts, Contact, Party, Rings, type Shared } from "./arcade-marks";
import { Air } from "./arcade-air";
import { GROUND_FRAG, GROUND_VERT, groundUniforms } from "./arcade-ground";
import { six, sixes } from "./arcade-six";
import { houseSays } from "./audio/house";
import { type Home, homeOf, type Hour, type HourId, HOURS, hourOf } from "./arcade-hours";
import {
  css,
  HALF,
  LED,
  lumOf,
  paintMarks,
  paintScreens,
  paintWords,
  punch,
  scatter,
  teamsOf,
  WORDS,
  type Teams,
} from "./arcade-paint";
import { Crowd, Folk, HAZE, LIGHT, sidelines, type Person, type Seat } from "./arcade-people";
import type { Kit } from "./draw";
import { bevel } from "./look3d";
import type { Stadium } from "./stadium3d";

/** The rounded rectangle the bowl is wrapped around: half its width, half its length, its corners. */
const [A, B, R] = [HALF + 10, 71, 20];
const NIGHT = new THREE.Color("#252b63");
const STEEL = new THREE.Color("#414b93");
const INK = new THREE.Color("#141a44");
const WHITE = new THREE.Color("#f4f6ff");
const LAMP = new THREE.Color(9, 8, 6.4);
/** (Near enough to be seen one by one: bright, but not one white patch.) */
const LOWLAMP = new THREE.Color(2.6, 2.4, 2.05);
/** Pictures and shapes are kept between downs: a new field is made for every one of them. */
const kept = new Map<string, unknown>();
function keep<T>(kind: string, key: string, make: () => T): T {
  const k = `${kind}|${key}`;
  const old = kept.get(k) as T | undefined;
  if (old) return (kept.delete(k), kept.set(k, old), old);
  const made = make();
  kept.set(k, made);
  // Two of a kind: yours and the one with the sides turned round.
  const same = [...kept.keys()].filter((x) => x.startsWith(`${kind}|`));
  if (same.length > 2) kept.delete(same[0]!);
  return made;
}
const picture = (cv: HTMLCanvasElement, o: { color?: boolean; sharp?: number } = {}) => {
  const t = new THREE.CanvasTexture(cv);
  if (o.color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = o.sharp ?? 1;
  return t;
};

// ---------------------------------------------------------------- shapes

/** A point on the bowl's inside edge and the way out from it; t runs 0 to 1 round the stadium from the middle of the right side. */
export function ringAt(t: number): [number, number, number, number] {
  const [sx, sz, arc] = [A - R, B - R, (Math.PI / 2) * R];
  let d = (((t % 1) + 1) % 1) * (4 * (sx + sz) + 4 * arc);
  const turn = (
    u: number,
    x: number,
    z: number,
    from: number,
  ): [number, number, number, number] => {
    const a = from + u / R;
    return [x + Math.cos(a) * R, z - Math.sin(a) * R, Math.cos(a), -Math.sin(a)];
  };
  const legs: [number, (u: number) => [number, number, number, number]][] = [
    [sz, (u) => [A, -u, 1, 0]],
    [arc, (u) => turn(u, sx, -sz, 0)],
    [2 * sx, (u) => [sx - u, -B, 0, -1]],
    [arc, (u) => turn(u, -sx, -sz, Math.PI / 2)],
    [2 * sz, (u) => [-A, -sz + u, -1, 0]],
    [arc, (u) => turn(u, -sx, sz, Math.PI)],
    [2 * sx, (u) => [-sx + u, B, 0, 1]],
    [arc, (u) => turn(u, sx, sz, Math.PI * 1.5)],
    [sz + 1, (u) => [A, sz - u, 1, 0]],
  ];
  for (const [len, f] of legs) {
    if (d <= len) return f(d);
    d -= len;
  }
  return [A, 0, 1, 0];
}
const ROUND = 4 * (A - R + B - R) + 2 * Math.PI * R;

interface Baked {
  pos: Float32Array;
  nor: Int8Array;
  col: Float32Array;
  /** Whether it gives its own light, and how shiny it is. */
  mat: Uint8Array;
}
/** Solid things, all in one shape: where, which way it faces, its paint. The light is worked out when it is drawn. */
class Bake {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private mat: number[] = [];
  private n = new THREE.Vector3();
  /** How shiny the next things are: 0 cloth, 0.3 vinyl, 0.6 painted steel, 1 enamel. */
  gloss = 0.35;
  shiny(g: number) {
    this.gloss = g;
    return this;
  }
  private tri(p: readonly number[], n: THREE.Vector3, c: THREE.Color, glow: boolean) {
    this.pos.push(p[0]!, p[1]!, p[2]!);
    this.nor.push(n.x * 127, n.y * 127, n.z * 127);
    this.col.push(c.r, c.g, c.b);
    this.mat.push(glow ? 255 : 0, this.gloss * 255);
  }
  add(
    g0: THREE.BufferGeometry,
    color: THREE.Color | ((x: number, y: number, z: number) => THREE.Color),
    at: readonly [number, number, number] = [0, 0, 0],
    turn: readonly [number, number, number] = [0, 0, 0],
    glow = false,
  ) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, "YXZ")),
      new THREE.Vector3(1, 1, 1),
    );
    const p = g.getAttribute("position");
    const nn = g.getAttribute("normal");
    const v = new THREE.Vector3();
    let c = color as THREE.Color;
    for (let i = 0; i < p.count; i++) {
      // (One color to a triangle, so stripes have edges.)
      const mid = (f: "getX" | "getY" | "getZ") => (p[f](i) + p[f](i + 1) + p[f](i + 2)) / 3;
      if (typeof color === "function" && i % 3 === 0)
        c = color(mid("getX"), mid("getY"), mid("getZ"));
      v.fromBufferAttribute(p, i);
      v.applyMatrix4(m);
      this.n.fromBufferAttribute(nn, i).transformDirection(m);
      this.tri([v.x, v.y, v.z], this.n, c, glow);
    }
    g0.dispose();
    g.dispose();
    return this;
  }
  /** A band swept round the bowl, from (out, up) to (out, up). `skip` leaves pieces out. */
  sweep(
    o0: number,
    y0: number,
    o1: number,
    y1: number,
    color: THREE.Color | ((t: number) => THREE.Color | null),
    glow = false,
    N = 88,
    where?: (t: number) => boolean,
  ) {
    const e = new THREE.Vector3();
    const f = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      if (where && !where((i + 0.5) / N)) continue;
      const [a, b] = [ringAt(i / N), ringAt((i + 1) / N)];
      const at = (q: readonly number[], o: number, y: number) => [
        q[0]! + q[2]! * o,
        y,
        q[1]! + q[3]! * o - 50,
      ];
      const [p0, p1, p2, p3] = [at(a, o0, y0), at(b, o0, y0), at(b, o1, y1), at(a, o1, y1)];
      e.set(p1[0]! - p0[0]!, p1[1]! - p0[1]!, p1[2]! - p0[2]!);
      f.set(p3[0]! - p0[0]!, p3[1]! - p0[1]!, p3[2]! - p0[2]!);
      const n = e.cross(f).normalize();
      // (Always lit as seen from the field.)
      if (n.x * -a[2] + n.z * -a[3] + n.y * 0.6 < 0) n.negate();
      const c = typeof color === "function" ? color((i + 0.5) / N) : color;
      if (c) for (const p of [p0, p1, p2, p0, p2, p3]) this.tri(p, n, c, glow);
    }
    return this;
  }
  done(): Baked {
    return {
      pos: new Float32Array(this.pos),
      nor: new Int8Array(this.nor),
      col: new Float32Array(this.col),
      mat: new Uint8Array(this.mat),
    };
  }
}
const geometryOf = (b: Baked) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(b.pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(b.nor, 3, true));
  g.setAttribute("color", new THREE.BufferAttribute(b.col, 3));
  g.setAttribute("aMat", new THREE.BufferAttribute(b.mat, 2, true));
  return g;
};

// ---------------------------------------------------------------- how the bowl is laid out

/** Rows of a deck: how far out and how high the first and last ones are. */
const LOW = { rows: 9, o: 1.3, y: 2.7, stepO: 2.2, stepY: 1.42 };
const HIGH = { rows: 11, o: 20.3, y: 21.9, stepO: 2.2, stepY: 1.86 };
const LIP = 17.6;
const RIM_O = HIGH.o + HIGH.rows * HIGH.stepO;
const RIM_Y = HIGH.y + HIGH.rows * HIGH.stepY;
const BLOCKS = 28;
/** The two low screens behind each goal, either side of the posts. */
const SCREEN = { x: 16.4, y: 6.75, w: 14.2, h: 5.9, out: -0.6, yaw: 0.2 };
const BOARD = { w: 58, h: 21.3, y: 36, out: 19.2 };

/** Which way round the bowl has an upper deck here. (+z = the end behind you at your own goal line.) */
const deckAt = (h: Home) => (t: number) => {
  const nz = ringAt(t)[3];
  return h.bowl === "round" || (h.bowl === "horseshoe" ? nz < 0.35 : Math.abs(nz) < 0.35);
};
const LOW_O = LOW.o + LOW.rows * LOW.stepO;
const LOW_Y = LOW.y + LOW.rows * LOW.stepY;
interface Lamps {
  /** x, height, z of each bank. */
  at: (readonly [number, number, number])[];
  /** Standing on legs, or hung along the edge of a roof. */
  legs: boolean;
}
function lampsOf(h: Home): Lamps {
  if (h.roof)
    return {
      legs: false,
      at: [-1, 1].flatMap((s) =>
        [-92, -64, -36, -8].map((z) => [s * (A + LIP + 5), RIM_Y + 7.5, z] as const),
      ),
    };
  const corners = [
    [-41, 59, -168],
    [41, 59, -168],
    [-41, 59, 68],
    [41, 59, 68],
  ] as const;
  return {
    legs: true,
    at:
      h.towers === 4
        ? corners.map(([x, y, z]) => [x * 1.35, y + 7, z] as const)
        : [...corners, [-88, 60, -84], [88, 60, -84], [-88, 60, -16], [88, 60, -16]],
  };
}
/** x, z of the small lamp stands behind the wall: two behind each goal, two down each side. */
const LOWLAMPS: readonly (readonly [number, number])[] = [-1, 1].flatMap((sx) => [[sx * 28.5, -50 - B - 0.6], [sx * 28.5, -50 + B + 0.6], [sx * (A + 0.8), -14], [sx * (A + 0.8), -86]] as const);
/** Flags: x, top, z, which way is out. Along the rim, wherever the rim is. */
function flagsOf(h: Home) {
  const up = deckAt(h);
  return Array.from({ length: 30 }, (_, i) => {
    const t = (i + 0.5) / 30;
    const [x, z, nx, nz] = ringAt(t);
    const [o, y] = up(t) ? [RIM_O + 0.4, RIM_Y + (h.roof ? 17 : 9)] : [LOW_O + 0.6, LOW_Y + 8];
    return [x + nx * o, y, z + nz * o - 50, Math.atan2(nx, nz)] as const;
  });
}

/** Every seat in the house. */
function seating(h: Home): Seat[] {
  const up = deckAt(h);
  const r = scatter(19);
  const out: Seat[] = [];
  for (const deck of [LOW, HIGH])
    for (let k = 0; k < deck.rows; k++) {
      const o = deck.o + k * deck.stepO;
      const y = deck.y + k * deck.stepY - 0.5;
      const n = Math.round((ROUND + 2 * Math.PI * o) / 1.72);
      for (let i = 0; i < n; i++) {
        const t = (i + (k % 2) * 0.5) / n;
        if (deck === HIGH && !up(t)) continue;
        const inBlock = (t * BLOCKS) % 1;
        // The steps between the blocks, and a few empty seats.
        if (inBlock < 0.045 || inBlock > 0.955 || r() < 0.03) continue;
        const [x, z, nx, nz] = ringAt(t);
        const [px, pz] = [x + nx * o, z + nz * o - 50];
        const end = Math.abs(nz) > 0.8;
        if (deck === LOW && end && Math.abs(Math.abs(px) - SCREEN.x) < 8.4 && k < 4) continue;
        if (deck === HIGH && k > 1 && end && Math.abs(px) < BOARD.w / 2 + 2.5) continue;
        const block = Math.floor(t * BLOCKS);
        const shade =
          deck === LOW ? (k > 5 && up(t) ? 0.9 - (k - 5) * 0.13 : 1 - k * 0.02) : 1 - k * 0.025;
        out.push({
          x: px + (r() - 0.5) * 0.35,
          y: y + (r() - 0.5) * 0.16,
          z: pz + (r() - 0.5) * 0.35,
          t,
          lit: shade,
          block,
          who:
            end && Math.abs(px) < 9 && deck === LOW
              ? "wild"
              : nx < -0.5 && z > 18
                ? "away"
                : "home",
          up: deck === HIGH,
        });
      }
    }
  return out;
}

const box = (w: number, h: number, d: number, r = 0.1) => bevel(w, h, d, r, 1);
const pipe = (r: number, len: number, n = 8) => new THREE.CylinderGeometry(r, r, len, n);

/** Everything that stands still. */
function standing(t: Teams, h: Home): Baked {
  const b = new Bake();
  const up = deckAt(h);
  /** The walls and rails: the team's color, or dark with its color only as trim. */
  const wall = h.dark ? new THREE.Color("#1a2150") : t.home;
  const deep = t.home.clone().multiplyScalar(0.42);
  const glowHome = t.home.clone().multiplyScalar(1.7);
  const glowTrim = (lumOf(t.home2) > 0.9 ? new THREE.Color("#ffd21f") : t.home2)
    .clone()
    .multiplyScalar(1.25);
  // The wall: a fat padded foot, the glowing strip (its own mesh), and a rounded rail in the home color.
  b.shiny(0.3).sweep(-0.35, 0, -0.35, 0.34, deep).sweep(-0.35, 0.34, 0, 0.42, wall);
  // (A rail in five faces, so somewhere along it there is always a bright line.)
  b.shiny(0.9)
    .sweep(-0.1, 2.3, -0.32, 2.4, wall)
    .sweep(-0.32, 2.4, -0.38, 2.54, wall)
    .sweep(-0.38, 2.54, -0.3, 2.7, t.home)
    .sweep(-0.3, 2.7, -0.12, 2.8, WHITE)
    .sweep(-0.12, 2.8, 0.5, 2.8, wall);
  // Seats: a step and a riser for each row, so the gaps between people show stairs and not a void.
  b.shiny(0.12);
  const stairs = (d: typeof LOW, k0: number, where?: (u: number) => boolean) => {
    for (let k = 0; k < d.rows; k++) {
      const [o, y] = [d.o + k * d.stepO - 0.8, d.y + k * d.stepY - 0.55];
      const f = k0 * (1 - k / (d.rows * 1.5));
      const aisle = (u: number) => {
        const q = (u * BLOCKS) % 1;
        return (q < 0.06 || q > 0.94 ? new THREE.Color("#7f8bd8") : NIGHT)
          .clone()
          .multiplyScalar(f);
      };
      b.sweep(o, y - d.stepY * 0.8, o, y, aisle, false, 56 * 2, where).sweep(
        o,
        y,
        o + d.stepO,
        y + d.stepY * 0.2,
        (u) => aisle(u).multiplyScalar(0.7),
        false,
        56 * 2,
        where,
      );
    }
  };
  stairs(LOW, 0.95);
  stairs(HIGH, 0.9, up);
  // The front of the upper deck: a thick rounded lip above and below its strip, dark underneath.
  const deck = (
    o0: number,
    y0: number,
    o1: number,
    y1: number,
    c: THREE.Color | ((u: number) => THREE.Color),
    glow = false,
  ) => b.sweep(o0, y0, o1, y1, c, glow, 88, up);
  deck(LIP + 6, 16.6, LIP, 16.7, INK);
  b.shiny(0.8);
  deck(LIP, 16.7, LIP - 0.3, 16.86, wall);
  deck(LIP - 0.3, 16.86, LIP - 0.42, 17.1, t.home);
  deck(LIP - 0.42, 17.1, LIP - 0.3, 17.36, wall);
  deck(LIP - 0.3, 17.36, LIP, 17.5, wall);
  deck(LIP, 20.3, LIP - 0.3, 20.42, wall);
  deck(LIP - 0.3, 20.42, LIP - 0.42, 20.66, t.home);
  deck(LIP - 0.42, 20.66, LIP - 0.3, 20.92, WHITE);
  deck(LIP - 0.3, 20.92, LIP, 21.05, wall);
  b.shiny(0.15);
  deck(LIP, 21.05, HIGH.o - 0.8, 21.05, INK);
  // The walkway behind the lower deck: a warm glow between dark pillars, so there is a building back there.
  deck(
    LIP + 5.6,
    12,
    LIP + 5.6,
    17,
    (u) => ((u * 88) % 4 < 1 ? INK : new THREE.Color(0.17, 0.075, 0.05)),
    true,
  );
  deck(LIP + 0.6, 16.55, LIP + 1.1, 16.55, new THREE.Color(2.4, 1.7, 0.9), true);
  // The rim: a wall, and a line of light all the way round the top.
  deck(RIM_O, RIM_Y - 1.6, RIM_O, RIM_Y + 2.4, INK);
  deck(RIM_O - 0.3, RIM_Y + 2.4, RIM_O - 0.3, RIM_Y + 3.1, glowHome, true);
  deck(RIM_O - 0.5, RIM_Y + 3.1, RIM_O + 1.5, RIM_Y + 4.2, STEEL);
  deck(RIM_O + 1.5, RIM_Y + 4.2, RIM_O + 1.5, 0, INK);
  // Where there is no upper deck: the lower one ends in its own wall and light, and the cut ends of the upper one are closed.
  const low = (u: number) => !up(u);
  b.sweep(LOW_O - 0.8, LOW_Y - 1.2, LOW_O - 0.8, LOW_Y + 1.6, INK, false, 88, low)
    .sweep(LOW_O - 1, LOW_Y + 1.6, LOW_O - 1, LOW_Y + 2.1, glowHome, true, 88, low)
    .sweep(LOW_O - 1, LOW_Y + 2.1, LOW_O + 0.6, LOW_Y + 2.6, STEEL, false, 88, low)
    .sweep(LOW_O + 0.6, LOW_Y + 2.6, LOW_O + 0.6, 0, INK, false, 88, low);
  for (let i = 0; i < 88; i++) {
    if (up((i + 0.5) / 88) === up((i + 1.5) / 88)) continue;
    const [x, z, nx, nz] = ringAt((i + 1) / 88);
    const side = up((i + 0.5) / 88) ? 1 : -1;
    const shape = new THREE.Shape(
      [
        [LIP, 16.7],
        [LIP, 21],
        [RIM_O, RIM_Y + 4],
        [RIM_O + 1.5, RIM_Y + 4],
        [RIM_O + 1.5, 0],
        [LIP + 6, 0],
        [LIP + 6, 16.6],
      ].map(([a, c]) => new THREE.Vector2(a, c)),
    );
    b.add(
      new THREE.ShapeGeometry(shape),
      (_a, c) => (c > 17 && c < 21 ? t.home : NIGHT),
      [x, 0, z - 50],
      [0, Math.atan2(-nz, nx), 0],
    );
    void side;
  }
  if (h.roof) {
    // A roof over the stands, open over the field: dark ribs underneath and a bright inner edge.
    const [ri, ro, ry] = [LIP + 3, RIM_O + 3, RIM_Y + 11];
    b.shiny(0.7);
    b.sweep(ro, RIM_Y + 4, ro, ry + 2, INK).sweep(ro, ry + 2, ri, ry - 1, STEEL);
    b.sweep(ro, ry + 1, ri, ry - 2.4, (u) => ((u * 88) % 2 < 1 ? NIGHT : INK));
    b.sweep(ri, ry - 2.6, ri - 0.5, ry - 1.9, wall).sweep(ri - 0.5, ry - 1.9, ri, ry - 0.9, t.home);
    b.sweep(ri - 0.45, ry - 2.9, ri + 0.2, ry - 2.7, glowHome, true);
  }
  // The lamps: on towers of two thick legs and cross braces, or in banks along the edge of the roof.
  const lamps = lampsOf(h);
  for (const [x, y, z] of lamps.at) {
    const face = lamps.legs ? Math.atan2(x, z + 50) : x > 0 ? Math.PI / 2 : -Math.PI / 2;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const off = (dx: number, dy: number, dz = 0): [number, number, number] => [
      x + dx * c + dz * s,
      dy,
      z - dx * s + dz * c,
    ];
    const [cols, rows] = !lamps.legs
      ? [6, 1]
      : h.head === "wide"
        ? [5, 2]
        : h.head === "tall"
          ? [3, 4]
          : [4, 3];
    const [w, tall] = [cols * 3.5 + 1, rows * 3.7 + 1.6];
    b.shiny(0.75);
    if (lamps.legs) {
      for (const k of [-1, 1])
        b.add(box(1.3, y - 8, 1.3, 0.3), STEEL, off(k * 3.1, (y + 8) / 2), [0, face, 0]);
      for (let k = 0; k < 4; k++)
        b.add(box(7.6, 0.7, 0.7, 0.2), STEEL, off(0, y - 6 - k * 6.2), [
          0,
          face,
          k % 2 ? 0.7 : -0.7,
        ]);
    }
    const mid = y + (lamps.legs ? tall / 2 - 2.5 : 0);
    if (h.head === "round" && lamps.legs) {
      b.add(
        new THREE.CylinderGeometry(tall * 0.78, tall * 0.78, 1.6, 20).rotateX(Math.PI / 2),
        INK,
        off(0, mid),
        [0, face, 0],
      );
      b.add(new THREE.TorusGeometry(tall * 0.78, 0.62, 6, 24), t.home, off(0, mid), [0, face, 0]);
    } else {
      b.add(box(w, tall, 1.6, 0.7), INK, off(0, mid), [0, face, 0]);
      if (lamps.legs)
        for (const k of [-1, 1])
          b.add(
            box(w + 0.8, 1, 2.2, 0.4),
            k > 0 ? t.home : wall,
            off(0, mid + (k * (tall + 0.6)) / 2),
            [0, face, 0],
          );
    }
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const [dx, dy] = [(i - (cols - 1) / 2) * 3.4, (j - (rows - 1) / 2) * 3.6];
        if (h.head === "round" && lamps.legs && Math.hypot(dx, dy) > tall * 0.7) continue;
        b.add(
          new THREE.CylinderGeometry(1.35, 1.35, 0.4, 10).rotateX(Math.PI / 2),
          LAMP,
          off(dx, mid + dy, -1),
          [0, face, 0],
          true,
        );
        // A hood over each one.
        b.add(
          new THREE.CylinderGeometry(
            1.6,
            1.6,
            1.5,
            8,
            1,
            true,
            Math.PI * 0.55,
            Math.PI * 0.9,
          ).rotateX(Math.PI / 2),
          STEEL,
          off(dx, mid + dy, -1.3),
          [0, face, 0],
        );
      }
  }
  // Low lamps along the wall too: the big towers are over the top of the picture while one plays, these are in it.
  for (const [x, z] of LOWLAMPS) {
    const face = Math.atan2(x, (z + 50) * 0.6);
    const [c, sn] = [Math.cos(face), Math.sin(face)];
    const off = (dx: number, dy: number, dz = 0): [number, number, number] => [x + dx * c + dz * sn, dy, z - dx * sn + dz * c];
    b.shiny(0.75);
    for (const k of [-1, 1]) b.add(box(0.3, 3.6, 0.3, 0.08), STEEL, off(k * 1.7, 1.8), [0, face, 0]);
    b.add(box(6.4, 3.1, 0.6, 0.25), INK, off(0, 4.5), [0, face, 0]);
    b.add(box(6.7, 0.32, 0.8, 0.14), t.home, off(0, 6.2), [0, face, 0]);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 12).rotateX(Math.PI / 2), LOWLAMP, off((i - 1.5) * 1.5, 3.82 + j * 1.38, -0.42), [0, face, 0], true);
  }
  // Behind each goal: two low screens on thick legs and the giant board over the crowd, all in chunky frames.
  for (const far of [true, false]) {
    const e = far ? -1 : 1;
    const back = far ? 0 : Math.PI;
    for (const sx of [-1, 1]) {
      const at = [sx * SCREEN.x, SCREEN.y, -50 + e * (B + SCREEN.out)] as const;
      const yaw = back + (far ? -sx : sx) * SCREEN.yaw;
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      const off = (dx: number, dy: number, dz: number): [number, number, number] => [
        at[0] + dx * c + dz * s,
        at[1] + dy,
        at[2] - dx * s + dz * c,
      ];
      b.add(box(SCREEN.w + 1.5, SCREEN.h + 1.5, 1.2, 0.55), INK, off(0, 0, -0.75), [0, yaw, 0]);
      for (const k of [-1, 1]) {
        b.add(
          box(SCREEN.w + 1.7, 0.5, 1.5, 0.22),
          glowTrim,
          off(0, k * (SCREEN.h / 2 + 0.55), -0.6),
          [0, yaw, 0],
          true,
        );
        b.add(
          box(1.1, SCREEN.y - SCREEN.h / 2 + 0.4, 1.1, 0.25),
          t.home,
          off(k * 5, -SCREEN.h / 2 - (SCREEN.y - SCREEN.h / 2) / 2, -0.9),
          [0, yaw, 0],
        );
      }
    }
    const z = -50 + e * (B + BOARD.out);
    b.add(
      box(BOARD.w + 3.4, BOARD.h + 3.4, 2.4, 1.1),
      INK,
      [0, BOARD.y, z + e * 1.6],
      [0, back, 0],
    );
    for (const k of [-1, 1]) {
      b.add(
        box(BOARD.w + 4.4, 1.1, 3, 0.45),
        t.home,
        [0, BOARD.y + k * (BOARD.h / 2 + 1.4), z + e * 1.3],
        [0, back, 0],
      );
      b.add(
        box(1.1, BOARD.h + 3, 3, 0.45),
        t.home,
        [k * (BOARD.w / 2 + 1.4), BOARD.y, z + e * 1.3],
        [0, back, 0],
      );
      b.add(
        box(3, 16, 3, 0.6),
        STEEL,
        [k * 17, BOARD.y - BOARD.h / 2 - 7, z + e * 2.4],
        [0, back, 0],
      );
    }
    // Pylons: fat, orange, lit.
    for (const [px, abs] of [
      [-HALF, 0],
      [HALF, 0],
      [-HALF, 10],
      [HALF, 10],
    ] as const)
      b.add(
        box(0.36, 0.95, 0.36, 0.08),
        new THREE.Color(1.5, 0.24, 0.02),
        [px, 0.47, far ? -100 - abs : abs],
        [0, 0, 0],
        true,
      );
  }
  // Both sidelines: benches with backs, a tent, tables with orange tubs, and heaters. (The offense's on the left, whoever is at home:
  // the field turns round with the ball, and the people on the benches turn with it.)
  for (const sx of [-1, 1]) {
    const col = sx < 0 ? t.near : t.far;
    for (const k of [-1, 0, 1]) {
      const z = -50 + k * 11.5;
      b.add(box(1.1, 0.3, 9.6, 0.12), WHITE, [sx * (HALF + 7.2), 0.75, z]).add(
        box(0.3, 1.1, 9.6, 0.12),
        col,
        [sx * (HALF + 7.85), 1.5, z],
      );
      for (const q of [-3.9, 3.9])
        b.add(box(0.9, 0.7, 0.4, 0.08), INK, [sx * (HALF + 7.3), 0.35, z + q]);
    }
    for (const abs of [27, 73]) {
      b.add(box(1.3, 0.95, 2.4, 0.12), WHITE, [sx * (HALF + 6), 0.48, -abs]);
      for (const q of [-0.6, 0.6])
        b.add(new THREE.CylinderGeometry(0.42, 0.36, 0.95, 12), new THREE.Color("#ff7a1a"), [
          sx * (HALF + 6),
          1.43,
          -abs + q,
        ]).add(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 12), WHITE, [
          sx * (HALF + 6),
          1.95,
          -abs + q,
        ]);
    }
    for (const abs of [18, 82]) {
      const [x, z] = [sx * (HALF + 6.6), -abs];
      for (const p of [-1.7, 1.7])
        for (const q of [-1.9, 1.9]) b.add(pipe(0.1, 2.9, 6), WHITE, [x + p, 1.45, z + q]);
      const roof = new THREE.ConeGeometry(3.3, 1.5, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
      roof.computeVertexNormals();
      b.add(roof, (px, _y, pz) => (Math.abs(px) > Math.abs(pz) ? col : WHITE), [x, 3.55, z]).add(
        box(4.9, 0.5, 4.9, 0.1),
        col,
        [x, 2.72, z],
      );
    }
  }
  // Flag poles along the rim.
  for (const f of flagsOf(h)) b.add(pipe(0.14, 6.4, 5), WHITE, [f[0], f[1] - 1.6, f[2]]);
  return b.done();
}
/** The four corners with a blow-up arch: which end (-1 = the far one) and which side. */
const CORNERS = [-1, 1].flatMap((e) => [-1, 1].map((sx) => [e, sx] as const));
/** Where an arch stands (the far end's two have the visitors' color). */
const cornerAt = (e: number, sx: number) => [sx * (A - R + Math.sin(0.86) * (R - 2.6)), 0, -50 + e * (B - R + Math.cos(0.86) * (R - 2.6))] as const;
/** A blow-up arch in a corner, where the teams run out. Its own mesh, so it can leave the picture (`corners`). */
function arch(t: Teams, e: number, sx: number): Baked {
  const b = new Bake().shiny(0.12);
  const col = e < 0 ? t.away : t.home;
  const [ax, , az] = cornerAt(e, sx);
  const face = Math.atan2(-sx * Math.sin(0.86), -e * Math.cos(0.86));
  b.add(
    new THREE.TorusGeometry(3.3, 0.85, 9, 18, Math.PI),
    (x, y) => (Math.floor((Math.atan2(y, x) / Math.PI) * 9 + 0.001) % 2 ? WHITE : col),
    [ax, 0, az],
    [0, face, 0],
  );
  b.add(
    new THREE.CircleGeometry(2.6, 16, 0, Math.PI),
    new THREE.Color(0.75, 0.5, 0.24),
    [ax - Math.sin(face) * 0.5, 0, az - Math.cos(face) * 0.5],
    [0, face, 0],
    true,
  );
  return b.done();
}

/** Where the smoke comes from: just inside each corner arch. */
const TUNNELS = [-1, 1].flatMap((e) =>
  [-1, 1].map(
    (sx) =>
      [
        sx * (A - R + Math.sin(0.86) * (R - 2.6)),
        0,
        -50 + e * (B - R + Math.cos(0.86) * (R - 2.6)),
      ] as const,
  ),
);

/** The posts: where they always were (6.2 wide, the bar 3.35 up), only fatter and lit like a sign. */
function posts(t: Teams): Baked {
  const b = new Bake().shiny(1);
  const gold = new THREE.Color(1.15, 0.62, 0.03);
  for (const far of [true, false]) {
    const z = far ? -110 : 10;
    const e = far ? -1 : 1;
    b.add(pipe(0.24, 2.4, 10), gold, [0, 1.5, z + 1.3 * e]);
    b.add(box(1.25, 2.3, 1.25, 0.3), far ? t.away : t.home, [0, 1.15, z + 1.3 * e]).add(
      box(1.35, 0.34, 1.35, 0.14),
      WHITE,
      [0, 1.7, z + 1.3 * e],
    );
    const bend = new THREE.CatmullRomCurve3(
      [
        [0, 2.5, 1.3],
        [0, 3.05, 1.18],
        [0, 3.32, 0.72],
        [0, 3.35, 0],
      ].map(([x, y, q]) => new THREE.Vector3(x, y, q! * e)),
    );
    b.add(new THREE.TubeGeometry(bend, 10, 0.23, 8), gold, [0, 0, z]);
    b.add(pipe(0.19, 6.5, 10), gold, [0, 3.35, z], [0, 0, Math.PI / 2]);
    for (const sx of [-1, 1]) {
      b.add(pipe(0.17, 10, 10), gold, [sx * 3.1, 8.35, z]).add(
        new THREE.SphereGeometry(0.25, 10, 7),
        gold,
        [sx * 3.1, 3.35, z],
      );
      b.add(
        new THREE.SphereGeometry(0.3, 10, 7),
        t.home2.clone().multiplyScalar(1.4),
        [sx * 3.1, 13.45, z],
        [0, 0, 0],
        true,
      );
    }
  }
  return b.done();
}

// ---------------------------------------------------------------- shaders

const PAINT_VERT =
  "attribute vec2 aMat; varying vec3 vCol, vN, vV, vW; varying vec2 vMat; varying float vFar; void main() { vCol = color; vN = mat3( modelMatrix ) * normal; vMat = aMat; vW = position; vV = cameraPosition - ( modelMatrix * vec4( position, 1.0 ) ).xyz; vec4 v = modelViewMatrix * vec4( position, 1.0 ); vFar = - v.z; gl_Position = projectionMatrix * v; }";
const PAINT_FRAG = `varying vec3 vCol, vN, vV, vW; varying vec2 vMat; varying float vFar; uniform vec3 uFlash; ${HAZE} ${LIGHT}
void main() {
  vec3 c = vCol, v = normalize( vV ), n = normalize( vN ); if ( dot( n, v ) < 0.0 ) n = - n;
  #ifdef ON_FIELD
  vec3 w = vec3( 0.0, vW.y, -50.0 );
  #else
  vec3 w = vW;
  #endif
  c = mix( lit( c, n, v, w, vMat.y ), c, vMat.x ) + min( vCol, vec3( 1.0 ) ) * uFlash * 0.4;
  gl_FragColor = vec4( mix( haze( c, vFar ), c, vMat.x * 0.6 ), 1.0 );
}`;

/** The posts step out of the way when the camera backs through them (your own goal line). */
const POST_FRAG = PAINT_FRAG.replace("void main() {", "void main() { if ( vFar < 8.0 ) discard;");

const LED_VERT =
  "attribute vec4 aBox; attribute vec2 aKind; varying vec2 vUv; varying vec4 vBox; varying vec2 vKind; varying float vFar; void main() { vUv = uv; vBox = aBox; vKind = aKind; vec4 v = modelViewMatrix * vec4( position, 1.0 ); vFar = - v.z; gl_Position = projectionMatrix * v; }";
const LED_FRAG =
  `uniform sampler2D uMap, uWords; uniform float uTime, uHype, uParty, uWord; uniform vec3 uPartyCol; varying vec2 vUv; varying vec4 vBox; varying vec2 vKind; varying float vFar;
${HAZE}
void main() {
  vec2 q = vec2( fract( vUv.x + uTime * vKind.y ), vUv.y );
  vec2 dx = dFdx( vUv ) * vBox.zw, dy = dFdy( vUv ) * vBox.zw;
  vec3 c = texture2DGradEXT( uMap, vBox.xy + q * vBox.zw, dx, dy ).rgb;
  // A shine crossing the screens now and then.
  if ( vKind.x > 0.5 ) c += 0.1 * smoothstep( 0.06, 0.0, abs( fract( vUv.x * 0.5 + vUv.y * 0.12 - uTime * 0.11 ) - 0.5 ) );
  if ( uParty > 0.0 ) {
    vec2 w; float back;
    if ( vKind.x < 0.5 ) { w = vec2( vUv.x * 2.0 + uTime * 0.12, vUv.y ); back = step( 0.5, fract( vUv.x * 14.0 + vUv.y * 0.4 - uTime * 1.6 ) ); w.x = fract( w.x ); }
    else { vec2 r = ( vUv - 0.5 ) * vec2( vKind.x > 1.5 ? 1.9 : 2.7, 1.0 ); back = step( 0.5, fract( atan( r.y, r.x ) * 1.9099 + uTime * 0.35 ) ); float k = 1.0 + 0.06 * sin( uTime * 12.0 ); w = ( vUv - 0.5 ) / vec2( 1.0, vKind.x > 1.5 ? 0.44 : 0.56 ) / k + 0.5; }
    vec3 p = uPartyCol * mix( 0.42, 1.35, back );
    vec2 g = vec2( vKind.x < 0.5 ? 2.0 : 1.0, 1.0 ) ;
    if ( w.x > 0.0 && w.x < 1.0 && w.y > 0.0 && w.y < 1.0 ) { vec2 ww = vec2( w.x, 1.0 - ( uWord + 1.0 - w.y ) * 0.25 ); vec4 t = texture2DGradEXT( uWords, ww, dFdx( vUv ) * vec2( g.x, 0.25 ), dFdy( vUv ) * vec2( g.x, 0.25 ) ); p = mix( p, vec3( 0.01, 0.012, 0.05 ), smoothstep( 0.35, 0.65, t.g ) ); p = mix( p, vec3( 1.0 ), smoothstep( 0.35, 0.65, t.r ) ); }
    c = mix( c, p, step( vUv.y * 0.2 + 0.1, uParty ) );
  }
  // Lamps, close up.
  vec2 cell = vUv * vBox.zw * vec2( ${LED.w / 6}.0, ${LED.h / 6}.0 ); vec2 fw = fwidth( cell ); float dots = smoothstep( 0.45, 0.1, max( fw.x, fw.y ) );
  vec2 e = abs( fract( cell ) - 0.5 ); c *= 1.0 - dots * 0.35 * smoothstep( 0.32, 0.5, max( e.x, e.y ) );
  gl_FragColor = vec4( haze( c * ( 1.12 + uHype * 0.4 ) + 0.012, vFar * 0.6 ), 1.0 );
}`.replace(/(\d+\.\d+)\.0/g, "$1");

const SKY_FRAG = `varying vec3 vD; uniform float uTime, uStars, uCloud, uBeyond; uniform vec3 uFlash, uTop, uMid, uLow, uSunC, uSunDir, uHaze;
float hs( float n ) { return fract( sin( n * 91.7 ) * 43758.5 ); }
void main() {
  vec3 d = normalize( vD ); float y = d.y, a = atan( d.x, - d.z );
  // The last light is off to one side, not all round.
  vec2 sd = normalize( uSunDir.xz + 1e-4 ); float to = dot( normalize( d.xz + 1e-4 ), sd ), west = 0.5 + 0.5 * to;
  vec3 c = mix( mix( uMid, uLow, 0.25 + 0.75 * west ), uMid, smoothstep( 0.04, 0.34, y ) ); c = mix( c, uTop, smoothstep( 0.24, 0.8, y ) );
  c += uSunC * ( exp( - pow( ( 1.0 - to ) * 3.2, 2.0 ) - pow( ( y - 0.1 ) * 4.5, 2.0 ) ) * 0.75 + 0.25 * exp( - max( y, 0.0 ) * 9.0 ) * west );
  // Long flat clouds, two tones, lit from underneath by the city and the last sun.
  for ( int i = 0; i < 4; i ++ ) { float k = float( i ), h = 0.2 + k * 0.115, r = a * ( 2.4 + k ) + uTime * 0.006 * ( k + 1.0 ) + k * 2.1;
    float shape = ( 0.02 + 0.03 * uCloud ) * ( sin( r * 1.7 ) + 0.55 * sin( r * 4.1 + 1.0 ) + 0.3 * abs( sin( r * 9.0 ) ) ) + ( uCloud - 0.75 ) * 0.045; float up = y - h; float m = smoothstep( 0.0, 0.005, shape - max( up, - up * 2.6 ) );
    vec3 dark = mix( c, uTop, 0.35 ) * 0.9, light = mix( c * 1.5, uSunC, 0.22 + 0.35 * west ); c = mix( c, mix( light, dark, smoothstep( -0.006, 0.012, up - shape * 0.15 ) ), m * ( 0.35 + 0.5 * uCloud ) ); }
  vec2 g = vec2( a * 30.0, y * 38.0 ); vec2 id = floor( g ); float h = hs( id.x + id.y * 57.0 );
  c += uStars * step( 0.86, h ) * smoothstep( 0.3, 0.6, y ) * smoothstep( 0.1, 0.02, length( fract( g ) - 0.5 ) ) * ( 0.5 + 0.8 * hs( h * 9.0 ) ) * ( 0.75 + 0.25 * sin( uTime * 2.0 + h * 90.0 ) );
  // Beyond an open end: a city with its windows lit, or a line of hills.
  if ( uBeyond < 1.5 ) {
    float top_, lit_ = 0.0; vec3 land;
    if ( uBeyond < 0.5 ) { float b = floor( a * 26.0 ), q = fract( a * 26.0 ); top_ = 0.12 + 0.13 * hs( b ) * hs( b + 3.0 ) + 0.05 * step( 0.86, hs( b * 1.7 ) ); vec2 win = vec2( q * 5.0, y * 150.0 ); vec2 wi = floor( win ), wf = fract( win ); lit_ = step( 0.62, hs( b * 7.0 + wi.x * 3.1 + wi.y * 1.7 ) ) * step( 0.22, wf.x ) * step( wf.x, 0.8 ) * step( 0.25, wf.y ) * step( wf.y, 0.75 ) * step( 0.06, q ) * step( q, 0.94 ); land = mix( uHaze, uTop, 0.55 ) * 0.62; }
    else { top_ = 0.13 + 0.035 * sin( a * 5.0 ) + 0.02 * sin( a * 13.0 + 1.0 ) + 0.008 * sin( a * 41.0 ); land = mix( uHaze, uTop, 0.35 ) * 0.7; }
    float in_ = smoothstep( 0.002, -0.002, y - top_ ); c = mix( c, land + vec3( 1.3, 0.9, 0.45 ) * lit_ * ( 0.35 + uStars * 0.65 ), in_ );
  }
  c = mix( c, uHaze, 0.55 * exp( - max( y, 0.0 ) * 11.0 ) );
  gl_FragColor = vec4( c + uFlash * 0.1, 1.0 );
}`;

const FLAG_VERT = `attribute vec4 iAt; attribute vec3 iA, iB; varying vec2 vUv; varying vec3 vA, vB; varying float vS, vFar; uniform float uTime, uHype;
void main() { float u = position.x, sway = uTime * ( 3.4 + uHype * 2.0 ) + iAt.x * 0.3; float w = sin( sway - u * 5.0 ) * 0.55 * u; vS = cos( sway - u * 5.0 ) * u;
  vec3 p = iAt.xyz + vec3( cos( iAt.w ), 0.0, - sin( iAt.w ) ) * u * 6.2 + vec3( sin( iAt.w ), 0.0, cos( iAt.w ) ) * w * 1.6; p.y += ( position.y - 1.0 ) * 3.6 + w * 0.5 - u * u * 0.5;
  vUv = position.xy; vA = iA; vB = iB; vec4 v = modelViewMatrix * vec4( p, 1.0 ); vFar = - v.z; gl_Position = projectionMatrix * v; }`;
const FLAG_FRAG = `varying vec2 vUv; varying vec3 vA, vB; varying float vS, vFar; ${HAZE} void main() { float b = step( 0.36, vUv.y ) * step( vUv.y, 0.64 ); vec3 c = mix( vA, vB, max( b, step( vUv.x, 0.16 ) ) ); gl_FragColor = vec4( haze( c * ( 0.72 + 0.4 * smoothstep( -0.1, 0.25, vS ) ), vFar * 0.7 ), 1.0 ); }`;

/** The last step for the arcade picture: colors stay as painted and only the very bright rolls off; then deep colored darks, one firm curve, and dark corners. */
const finishOf = (h: Hour) => {
  const v = (c: readonly number[]) => `vec3( ${c.map((x) => x.toFixed(3)).join(", ")} )`;
  return `
  vec2 q = vUv - 0.5; float edge = dot( q, q );
  c *= expo * 0.94; c = mix( c, c * ${v(h.finish.dark)} * 0.34, smoothstep( 0.16, 0.6, edge ) * 0.7 );
  c = max( c, 0.0 ); vec3 hi = 0.66 + 0.34 * ( 1.0 - exp( - ( c - 0.66 ) / 0.6 ) ); c = mix( c, hi, step( 0.66, c ) );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  // Shade leans to the hour's own dark; greens give up a little so nothing on the field is neon.
  c *= mix( ${v(h.finish.dark)}, vec3( 1.0 ), smoothstep( 0.0, 0.3, l ) );
  float gr = smoothstep( 0.0, 0.2, c.g - max( c.r, c.b ) ); c = mix( c, mix( vec3( l ), c, 0.86 ) * vec3( 1.02, 0.97, 0.98 ), gr );
  c = max( mix( vec3( l ), c, ${h.finish.color.toFixed(3)} ), 0.0 );
  c = clamp( c, 0.0, 1.0 ); c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
  c = mix( c, c * c * ( 3.0 - 2.0 * c ), ${h.finish.contrast.toFixed(3)} );`;
};

// ---------------------------------------------------------------- the arena

export interface Lights {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  rim: THREE.DirectionalLight;
}

export class Arena {
  over = new THREE.Group();
  rings: Rings;
  ribbons: ArcadeRibbons;
  sparks: ArcadeSparks;
  stadium: Stadium;
  private group = new THREE.Group();
  private shared: Shared = {
    uTime: { value: 0 },
    uHype: { value: 0 },
    uJoy: { value: 0 },
    uFlash: { value: new THREE.Color(0, 0, 0) },
    uDim: { value: 1 },
    uHaze: { value: new THREE.Color() },
    uThick: { value: 0.6 },
    uSky2: { value: new THREE.Color() },
    uLamp2: { value: new THREE.Color() },
    uLampCol: { value: new THREE.Color(1, 1, 1) },
    uBounce: { value: new THREE.Color() },
    uSunCol: { value: new THREE.Color(0, 0, 0) },
    uSunDir: { value: new THREE.Vector3(-0.8, 0.5, -0.3).normalize() },
    uRimCol: { value: new THREE.Color() },
    // The nearest sign's color, and the big play's while one is on.
    uSign: { value: new THREE.Color() },
    uClear: { value: 0 },
    uParty: { value: 0 },
    uPartyCol: { value: new THREE.Color("#ffffff") },
    // Round 6, a touchdown: how strong, how far round it has run, 1 = the visitors scored, and which way that end zone lies. And whose color.
    uGlee: { value: new THREE.Vector4(0, 0, 0, 0) },
    uGleeCol: { value: new THREE.Color("#ffffff") },
  };
  private skyU = {
    uTop: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uLow: { value: new THREE.Color() },
    uSunC: { value: new THREE.Color() },
    uStars: { value: 0 },
    uCloud: { value: 0.5 },
    uBeyond: { value: 0 },
  };
  private air: Air;
  private contact: Contact;
  private casts = new Casts();
  /** This game's evening, and this team's own place. */
  private hour: Hour = HOURS.night;
  private home: Home = homeOf("");
  private high = { value: 700 };
  private party: Party;
  private crowd: Crowd | null = null;
  /** Whose bench is glad (sideline-joy.ts): 1 the offense's, −1 the defense's, 0 both. */
  joy = 0;
  private bench: Folk;
  private crew: Folk;
  /** The coaches at the edge of the grass, who end up right in front of a low camera: the same people, rounder. */
  private coaches: Folk;
  private crewAt: [THREE.Group, number, number][] = [];
  private set!: THREE.Mesh;
  /** Each in a group of its own: a Park field hides the meshes, and that is left alone here. */
  private arches: THREE.Group[] = [];
  private poles!: THREE.Mesh;
  private flags!: THREE.Mesh;
  private ledMesh!: THREE.Mesh;
  private flagAt: ReturnType<typeof flagsOf> = [];
  private ground: THREE.ShaderMaterial;
  private leds: THREE.ShaderMaterial;
  private spots = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
  private teams: Teams | null = null;
  private built = "";
  private marked = "";
  private now = 0;
  private hype = 0;
  private until = -1;
  private rain = 0;
  private waveAt = 7;
  private turf = 0;
  private lvl = 0;
  private uFlash = this.shared.uFlash.value as THREE.Color;

  constructor() {
    const g = this.group;
    const add = <T extends THREE.Object3D>(o: T, order: number) => {
      o.frustumCulled = false;
      o.renderOrder = order;
      g.add(o);
      return o;
    };
    this.rings = new Rings(this.shared);
    this.ribbons = new ArcadeRibbons(this.shared);
    this.sparks = new ArcadeSparks(this.shared, this.high);
    this.party = new Party(this.shared);
    this.over.add(this.casts.mesh, this.rings.group, this.party.group);

    // The ground, all of it: field, border and the walk round it, in one shape.
    const plane = new THREE.PlaneGeometry(124, 196).rotateX(-Math.PI / 2).translate(0, 0, -50);
    this.ground = new THREE.ShaderMaterial({
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      defines: sixes(),
      lights: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        ...this.shared,
        ...groundUniforms(),
        uSpots: { value: this.spots },
        uEnd6: { value: this.end6 },
      },
    });
    const ground = add(new THREE.Mesh(plane, this.ground), 1);
    ground.receiveShadow = true;

    this.bench = new Folk(this.shared, 0.34);
    this.bench.mesh.renderOrder = 0;
    g.add(this.bench.mesh);
    this.coaches = new Folk(this.shared, 0.38, true);
    g.add(this.coaches.mesh);
    this.contact = new Contact(this.shared);
    g.add(this.contact.mesh);
    this.air = new Air(this.shared, { y: RIM_Y });
    g.add(this.air.group);
    this.crew = new Folk(this.shared, 1.05, true, true);
    this.over.add(this.crew.mesh);

    // The screens: every one of them reads from one picture.
    this.leds = new THREE.ShaderMaterial({
      vertexShader: LED_VERT,
      fragmentShader: LED_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        ...this.shared,
        uMap: { value: null },
        uWords: { value: glassOnly(picture(paintWords(), { sharp: 2 })) },
        uWord: { value: 0 },
      },
    });

    const sky = add(
      new THREE.Mesh(
        new THREE.SphereGeometry(470, 24, 14),
        new THREE.ShaderMaterial({
          vertexShader:
            "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
          fragmentShader: SKY_FRAG,
          uniforms: { ...this.shared, ...this.skyU },
          side: THREE.BackSide,
          depthWrite: false,
        }),
      ),
      9,
    );
    sky.position.set(0, -30, -50);

    this.stadium = {
      group: g,
      setKit: (k) => this.setKit(k),
      readyFor: (k) => {
        const t = teamsOf(k);
        const p = this.pieces(t, homeOf(t.homeName));
        p.set(), p.posts();
        for (const [e, sx] of CORNERS) p.arch(e, sx);
      },
      tick: (clock, hype) => this.tick(clock, hype),
      celebrate: (w, col) => this.celebrate(w, col),
      dispose: () => this.dispose(),
    };
  }

  /** Glowing strips round the wall and the upper deck, two screens and a giant board at each end. */
  private screens(home: Home): THREE.BufferGeometry {
    const up = deckAt(home);
    const [pos, uv, bx, kind] = [[], [], [], []] as number[][] as [
      number[],
      number[],
      number[],
      number[],
    ];
    const quad = (
      p: readonly (readonly number[])[],
      u0: number,
      u1: number,
      b: readonly number[],
      k: number,
      speed: number,
    ) => {
      const area = [b[0]! / LED.w, 1 - (b[1]! + b[3]!) / LED.h, b[2]! / LED.w, b[3]! / LED.h];
      const q = [
        [u0, 0],
        [u1, 0],
        [u1, 1],
        [u0, 1],
      ];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(...p[i]!);
        uv.push(...q[i]!);
        bx.push(...area);
        kind.push(k, speed);
      }
    };
    const N = 88;
    const strip = (
      o: number,
      y0: number,
      y1: number,
      b: readonly number[],
      speed: number,
      where?: (t: number) => boolean,
    ) => {
      const reps = Math.round((ROUND + 2 * Math.PI * o) / (((y1 - y0) * b[2]!) / b[3]!));
      for (let i = 0; i < N; i++) {
        if (where && !where((i + 0.5) / N)) continue;
        const [a, c] = [ringAt(i / N), ringAt((i + 1) / N)];
        const at = (q: readonly number[], y: number) => [
          q[0]! + q[2]! * o,
          y,
          q[1]! + q[3]! * o - 50,
        ];
        // (From inside the bowl t runs right to left, so the words run the other way.)
        quad(
          [at(c, y0), at(a, y0), at(a, y1), at(c, y1)],
          (1 - (i + 1) / N) * reps,
          (1 - i / N) * reps,
          b,
          0,
          speed,
        );
      }
    };
    strip(-0.1, 0.42, 2.3, LED.wall, 0.02);
    strip(LIP - 0.1, 17.5, 20.3, LED.deck, -0.012, up);
    for (const far of [true, false]) {
      const e = far ? -1 : 1;
      const back = far ? 0 : Math.PI;
      const flat = (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        yaw: number,
        b: readonly number[],
        k: number,
      ) => {
        const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
        const at = (dx: number, dy: number) => [
          x + (dx * w * c) / 2,
          y + (dy * h) / 2,
          z - (dx * w * s) / 2,
        ];
        quad([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], 0, 1, b, k, 0);
      };
      for (const sx of [-1, 1])
        flat(
          sx * SCREEN.x,
          SCREEN.y,
          -50 + e * (B + SCREEN.out),
          SCREEN.w,
          SCREEN.h,
          back + (far ? -sx : sx) * SCREEN.yaw,
          sx < 0 === far ? LED.left : LED.right,
          2,
        );
      flat(0, BOARD.y, -50 + e * (B + BOARD.out), BOARD.w, BOARD.h, back, LED.main, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aBox", new THREE.Float32BufferAttribute(bx, 4));
    g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 2));
    return g;
  }

  private banners(home: Home) {
    this.flagAt = flagsOf(home);
    const g = new THREE.InstancedBufferGeometry();
    const p = new THREE.PlaneGeometry(1, 1, 7, 1).translate(0.5, 0.5, 0);
    g.setAttribute("position", p.getAttribute("position"));
    g.setIndex(p.index);
    g.setAttribute(
      "iAt",
      new THREE.InstancedBufferAttribute(
        new Float32Array(this.flagAt.flatMap(([x, y, z, a]) => [x, y + 1.5, z, a])),
        4,
      ),
    );
    g.instanceCount = this.flagAt.length;
    this.flags = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: FLAG_VERT,
        fragmentShader: FLAG_FRAG,
        uniforms: this.shared,
        side: THREE.DoubleSide,
      }),
    );
    this.flags.frustumCulled = false;
    this.flags.renderOrder = 5;
    this.group.add(this.flags);
  }

  /** A team's own place: its bowl, seats, screens, lamps and flags. Only when the home team changes. */
  private raise(home: Home) {
    this.home = home;
    this.crowd?.dispose();
    this.crowd?.mesh.removeFromParent();
    this.crowd = new Crowd(
      keep("seats", JSON.stringify(home), () => seating(home)),
      this.shared,
      BLOCKS,
    );
    this.group.add(this.crowd.mesh);
    this.crowd.fill(this.lvl < 3);
    for (const m of [this.ledMesh, this.flags])
      if (m) {
        m.removeFromParent();
        m.geometry.dispose();
      }
    this.ledMesh = new THREE.Mesh(this.screens(home), this.leds);
    this.ledMesh.frustumCulled = false;
    this.ledMesh.renderOrder = 5;
    this.group.add(this.ledMesh);
    this.banners(home);
    const lamps = lampsOf(home).at;
    this.air.place(lamps, TUNNELS);
    const u = this.ground.uniforms as Record<string, { value: unknown }>;
    (u["uTowers"]!.value as THREE.Vector3[]).forEach((v, i) =>
      lamps[i] ? v.set(...lamps[i]) : v.set(0, -900, 0),
    );
    u["uMow"]!.value = home.mow;
    u["uZone"]!.value = home.zone;
    this.skyU.uBeyond.value = home.beyond;
  }

  /** The evening: sky, haze, what lights what, and the last finish of the picture. */
  private dawn(h: Hour, t: Teams) {
    this.hour = h;
    const s = this.shared as Record<string, { value: unknown }>;
    const color = (k: string, v: string | readonly number[]) => {
      const c = s[k]!.value as THREE.Color;
      if (typeof v === "string") c.set(v);
      else c.setRGB(v[0]!, v[1]!, v[2]!);
      return c;
    };
    color("uHaze", h.haze);
    s["uThick"]!.value = h.thick;
    color("uSky2", h.sky2);
    // Beams, lamps and what they light can lean warm, or a little to the team's own color.
    const tint = [
      new THREE.Color(1, 1, 1),
      new THREE.Color(1.08, 0.94, 0.74),
      new THREE.Color(1, 1, 1).lerp(
        t.home.clone().multiplyScalar(1 / Math.max(0.2, t.home.r, t.home.g, t.home.b)),
        0.5,
      ),
    ][this.home.beam]!;
    color("uLamp2", h.lamp).multiply(tint);
    color("uLampCol", [1, 1, 1]).lerp(tint, 0.6);
    color("uBounce", h.bounce);
    color("uSunCol", h.sun);
    color("uRimCol", h.rim.color);
    (s["uSunDir"]!.value as THREE.Vector3).set(-0.78, 0.42, -0.46).normalize();
    this.skyU.uTop.value.set(h.sky.top);
    this.skyU.uMid.value.set(h.sky.mid);
    this.skyU.uLow.value.set(h.sky.low);
    this.skyU.uSunC.value.set(h.sky.sun);
    this.skyU.uStars.value = h.sky.stars;
    this.skyU.uCloud.value = h.sky.cloud;
    const u = this.ground.uniforms as Record<string, { value: unknown }>;
    (u["uPool"]!.value as THREE.Vector2).set(h.field.mid, h.field.edge);
    (u["uShade"]!.value as THREE.Color).setRGB(...h.field.shade);
    u["uWet"]!.value = h.wet;
    u["uSnow"]!.value = h.fall === "snow" ? 1 : 0;
    const mist = new THREE.Color(h.haze).lerp(new THREE.Color(1, 1, 1), 0.35);
    this.air.set({
      beam: h.beam,
      halo: h.halo,
      mist: h.mist,
      mistCol: mist,
      smoke: t.home.clone().lerp(new THREE.Color(1, 1, 1), 0.55),
      lamp: s["uLampCol"]!.value as THREE.Color,
      tint: tint.clone().multiply(new THREE.Color(0.72, 0.82, 1)),
      fall: h.fall,
    });
    if (this.crowd) this.crowd.phones.value = h.phones;
    // The main light on the men comes from there too, and its shadow picture is lined up the same way (stage3d.ts).
    this.sunAt.set(...h.key.at);
    const m = new THREE.Matrix4().lookAt(
      this.sunAt,
      new THREE.Vector3(),
      new THREE.Vector3(0, 1, 0),
    );
    this.sunAxes = [
      new THREE.Vector3().setFromMatrixColumn(m, 0),
      new THREE.Vector3().setFromMatrixColumn(m, 1),
    ];
    this.finish = finishOf(h);
    this.glow = h.glow;
  }
  readonly sunAt = new THREE.Vector3(-26, 62, 30);
  sunAxes: readonly THREE.Vector3[] = [];
  /** For look3d.ts: the last step of the picture, and how much bright things bloom. */
  finish = finishOf(HOURS.night);
  glow = 1;
  /** Breath shows this evening. */
  get cold() {
    return this.hour.cold && this.lvl < 3;
  }
  breathe(at: THREE.Vector3) {
    this.party.dust(this.now, at.x, at.z, 1, 0.34, 0, [0, 0.2], 0xe6eeff, at.y - 0.55);
  }
  /** A kick: cameras go off all round the house. */
  kick() {
    if (this.crowd) this.crowd.snap.value = 1;
  }

  /** The solid things in the teams' colors: slow to make, kept for the next time (keep). */
  private pieces(t: Teams, place: Home) {
    const house = `${css(t.home)}${css(t.home2)}${css(t.away)}${css(t.near)}${t.homeName}${t.awayName}${t.mark}`;
    return {
      house,
      set: () => keep("set", house, () => standing(t, place)),
      posts: () => keep("posts", house, () => posts(t)),
      arch: (e: (typeof CORNERS)[number][0], sx: (typeof CORNERS)[number][1]) => keep(`arch ${e} ${sx}`, house, () => arch(t, e, sx)),
    };
  }
  private setKit(kit: Kit) {
    const t = (this.teams = teamsOf(kit));
    this.inWhite = punch(kit.dc);
    const u = this.ground.uniforms as Record<string, { value: unknown }>;
    (u["uHome"]!.value as THREE.Color).copy(t.home);
    (u["uHome2"]!.value as THREE.Color).copy(t.home2);
    (u["uAway"]!.value as THREE.Color).copy(t.away);
    (u["uNear"]!.value as THREE.Color).copy(t.near);
    (u["uFarC"]!.value as THREE.Color).copy(t.far);
    // (A green team's walk is midnight blue, or the field would have no edge.)
    const hue = { h: 0, s: 0, l: 0 };
    t.home.getHSL(hue, THREE.SRGBColorSpace);
    (u["uWalk"]!.value as THREE.Color)
      .copy(hue.s > 0.2 && hue.h > 0.2 && hue.h < 0.47 ? NIGHT : t.home)
      .lerp(new THREE.Color("#15181f"), 0.35)
      .multiplyScalar(0.5);
    const place = homeOf(t.homeName);
    const same = JSON.stringify(place) === JSON.stringify(this.home) && !!this.crowd;
    if (!same) this.raise(place);
    const set = (globalThis as { __HOUR?: HourId }).__HOUR;
    this.dawn(HOURS[set ?? hourOf(t.homeName, t.awayName)], t);
    const marks = `${t.nearName}|${t.farName}|${t.mark}|${place.crest}`;
    if (marks !== this.marked) {
      this.marked = marks;
      (u["uMarks"]!.value as THREE.Texture | null)?.dispose();
      u["uMarks"]!.value = glassOnly(picture(paintMarks(t, place.crest), { sharp: 8 }));
    }
    const made = this.pieces(t, place), house = made.house;
    if (house !== this.built || !same) {
      this.built = house;
      this.crowd!.dress(t);
      const map = this.leds.uniforms["uMap"]!;
      (map.value as THREE.Texture | null)?.dispose();
      map.value = glassOnly(picture(paintScreens(t), { color: true, sharp: 4 }));
      const paint = new THREE.ShaderMaterial({
        vertexShader: PAINT_VERT,
        fragmentShader: PAINT_FRAG,
        uniforms: this.shared,
        vertexColors: true,
        side: THREE.DoubleSide,
      });
      for (const g of this.arches) this.group.remove(g), (g.children[0] as THREE.Mesh).geometry.dispose();
      for (const m of [this.set, this.poles])
        if (m) {
          this.group.remove(m);
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      this.set = new THREE.Mesh(geometryOf(made.set()), paint);
      this.poles = new THREE.Mesh(
        geometryOf(made.posts()),
        new THREE.ShaderMaterial({
          vertexShader: PAINT_VERT,
          fragmentShader: POST_FRAG,
          uniforms: this.shared,
          vertexColors: true,
          side: THREE.DoubleSide,
        }),
      );
      this.poles.castShadow = true;
      this.arches = CORNERS.map(([e, sx]) => {
        const m = new THREE.Mesh(geometryOf(made.arch(e, sx)), paint);
        m.frustumCulled = false;
        m.renderOrder = 4;
        const g = new THREE.Group().add(m);
        this.group.add(g);
        return g;
      });
      for (const [m, order] of [
        [this.set, 4],
        [this.poles, 0],
      ] as const) {
        m.frustumCulled = false;
        m.renderOrder = order;
        this.group.add(m);
      }
      const g = this.flags.geometry as THREE.InstancedBufferGeometry;
      const cols = (f: (i: number) => THREE.Color) =>
        new THREE.InstancedBufferAttribute(
          new Float32Array(this.flagAt.flatMap((_, i) => f(i).toArray())),
          3,
        );
      g.setAttribute(
        "iA",
        cols((i) => (i % 3 === 2 ? t.home2 : t.home)),
      );
      g.setAttribute(
        "iB",
        cols((i) => (i % 3 === 2 ? t.home : i % 3 === 1 ? WHITE : t.home2)),
      );
    }
    const people = sidelines(t, HALF, !!kit.swap, kit.oc, kit.oc2, kit.dc);
    const close = (p: Person) => Math.abs(p.x) > HALF && Math.abs(p.x) < HALF + 3.3;
    this.coaches.set(people.filter(close));
    this.bench.set(people.filter((p) => !close(p)));
    const things: [number, number, number, number?][] = people.map((p) => [p.x, p.z, 1.15, 0.7]);
    for (const sx of [-1, 1]) {
      for (const k of [-1, 0, 1])
        for (const q of [-3.2, 0, 3.2])
          things.push([sx * (HALF + 7.4), -50 + k * 11.5 + q, 2.3, 0.75]);
      for (const abs of [27, 73]) things.push([sx * (HALF + 6), -abs, 2.1, 0.8]);
      for (const abs of [18, 82]) things.push([sx * (HALF + 6.6), -abs, 4.2, 0.62]);
      for (const abs of [0, 10, 100, 110])
        for (const x of [-HALF, HALF])
          things.push([x, sx * 0.01 - (abs > 50 ? abs : abs === 0 ? 0 : -10), 0.7, 0.5]);
    }
    for (const z of [11.3, -111.3]) things.push([0, z, 1.7, 0.8]);
    for (const [x, , z] of TUNNELS) things.push([x, z, 5.2, 0.5]);
    this.contact.set(things);
  }

  /** The chain crew's markers and the officials: groups the stage moves about, drawn here as arcade people. */
  /** Nearer to the lens than this (yards) hardly any of the paper is drawn: for men who celebrate together (group-td.ts). 0 = all of it. */
  clearBefore(d: number) {
    this.shared["uClear"]!.value = d;
  }
  crewOf(): { sticks: THREE.Group[]; refs: THREE.Group[] } {
    const paint = new THREE.ShaderMaterial({
      vertexShader: PAINT_VERT,
      fragmentShader: PAINT_FRAG,
      uniforms: this.shared,
      defines: { ON_FIELD: "1" },
      vertexColors: true,
    });
    const orange = new THREE.Color("#ff6a14");
    const flag = geometryOf(
      new Bake()
        .add(
          pipe(0.1, 4.4, 8),
          (_x, y) => (Math.floor((y + 9) * 1.4) % 2 ? WHITE : orange),
          [0, 2.2, 0],
        )
        .add(box(1.15, 1.15, 0.3, 0.12), orange.clone().multiplyScalar(1.25), [0, 4.7, 0])
        .add(box(0.5, 0.5, 0.36, 0.08), WHITE, [0, 4.7, 0])
        .done(),
    );
    const people: Person[] = [];
    const [white, dark] = [WHITE, new THREE.Color("#171c33")];
    const sticks = [0, 1].map((i) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(flag, paint));
      people.push({
        x: 0,
        z: 0,
        face: -Math.PI / 2,
        size: 1.42,
        pose: "stand",
        top: "cap",
        shirt: orange,
        pants: dark,
        hat: dark,
        trim: white,
        skin: i,
      });
      this.crewAt.push([g, -0.9, i]);
      this.over.add(g);
      return g;
    });
    const refs = [0, 1, 2].map((i) => {
      const g = new THREE.Group();
      people.push({
        x: 0,
        z: 0,
        face: 0,
        size: 1.46,
        pose: i === 1 ? "stand" : "hips",
        top: "cap",
        shirt: white,
        pants: dark,
        hat: i ? dark : white,
        trim: white,
        skin: i + 1,
        ref: true,
      });
      this.crewAt.push([g, 0, i + 2]);
      this.over.add(g);
      return g;
    });
    this.crew.set(people);
    return { sticks, refs };
  }

  /** A frame begins: everything on the grass is laid down again. */
  begin(clock: number) {
    this.ribbons.clock = clock;
    this.ribbons.begin();
    this.rings.begin();
    for (const [g, dx, i] of this.crewAt) {
      const [x, z] = [g.position.x + dx, g.position.z];
      this.crew.move(i, g.visible ? x : 9999, z, i < 2 ? -Math.PI / 2 : g.rotation.y);
      if (g.visible) this.rings.add(x + HALF, -z, 1.25, 0x02102a, 0.62, 2);
    }
  }
  end() {
    // Play art on the grass: the numbers fade back, so a white route never gets lost on one.
    const q = this.ground.uniforms["uQuiet"]!;
    q.value += ((this.ribbons.busy ? 0.72 : 0) - q.value) * 0.12;
    this.ribbons.end();
    this.rings.end();
  }

  /** Round 6 (arcade-six.ts): the end zone's one soft flash (which end, how strong). */
  private end6 = new THREE.Vector2(0, 0);
  private readonly six = six();
  private glee = { at: -99, away: false, far: true };
  /** A touchdown: each light only rises once and fades once, nothing here ever flickers. Nothing here is known to the play. */
  private answers(clock: number) {
    const a = clock - this.glee.at, on = a >= 0 && a < 4.6;
    (this.shared["uGlee"]!.value as THREE.Vector4).set(
      on ? Math.min(1, 0.8 + a * 3) * (1 - THREE.MathUtils.smoothstep(a, 2.4, 4.5)) : 0,
      0.3 + a * 2.2,
      this.glee.away ? 1 : 0,
      this.glee.far ? Math.PI : 0,
    );
    this.end6.set(this.glee.far ? 1 : 0, a >= 0 && a < 1.4 ? Math.sin((a / 1.4) * Math.PI) ** 2 * 0.8 : 0);
  }

  /** What was being celebrated is over: the signs are themselves again and no more paper comes down. */
  quiet() {
    this.until = this.rain = 0;
  }
  private score: { x: number; z: number; e: number } | null = null;
  private inWhite = WHITE;
  private paper: THREE.Color[] = [];
  /** The boards show the teams again at once, whatever big play they were at. */
  boardsBack() {
    this.until = -1e9;
  }
  /** His name on every board in his team's color, and it stays, whatever they were shouting before (his last home game; null: over). */
  hail(name: string | null) {
    if (name === this.hailed) return;
    this.hailed = name;
    const u = this.leds.uniforms as Record<string, { value: unknown }>, words = u["uWords"]!;
    (words.value as THREE.Texture | null)?.dispose();
    words.value = glassOnly(picture(name ? paintWords([name]) : paintWords(), { sharp: 2 }));
    u["uWord"]!.value = 0;
    this.boardsBack();
  }
  private hailed: string | null = null;
  private celebrate(word: string, color: string) {
    const i = (WORDS as readonly string[]).indexOf(word);
    const u = this.leds.uniforms as Record<string, { value: unknown }>;
    u["uWord"]!.value = Math.max(0, i);
    const c = new THREE.Color(color);
    // (White would hide the white letters: the side in white celebrates in its own color.)
    const mine = lumOf(c) > 0.8 ? this.inWhite : c;
    (this.shared["uPartyCol"]!.value as THREE.Color).copy(mine);
    this.until = this.now + 4.5;
    if (!this.score) return;
    // Two cannons in the corners of the end zone, then paper coming down over everything for a while.
    this.paper = [
      mine,
      mine === this.inWhite ? WHITE : (this.teams?.home2 ?? WHITE),
      WHITE,
      new THREE.Color("#ffc928"),
    ];
    for (const sx of [-1, 1])
      this.party.confetti(
        this.now,
        80,
        [sx * (HALF + 1), 1, this.score.z],
        [-sx * 14, 24, -this.score.e * 9],
        0.6,
        this.paper,
        0.5,
        10,
      );
    // And straight away over the man who scored.
    this.party.confetti(
      this.now,
      150,
      [this.score.x, 4.5, this.score.z - this.score.e * 6],
      [0, 4, 0],
      8,
      this.paper,
      0.35,
      6,
    );
    this.score = null;
    this.rain = 2.6;
    // (The visitors' touchdown: no wave goes round this house.)
    this.waveAt = this.now + (this.six && this.glee.away && this.now - this.glee.at < 6 ? 30 : 3);
  }

  /** Big plays and small ones: the same words the stage already hears from the play. */
  event(ev: string, sim: PlaySim) {
    const t = this.teams;
    if (!t) return;
    // A deep ball: cameras.
    if (ev.startsWith("throw:") && this.crowd)
      this.crowd.snap.value = Math.max(this.crowd.snap.value, 0.5);
    if (this.crowd) this.crowd.stir.value = sim.o.los >= 80 ? 1 : 0;
    const b = sim.ball;
    const [x, z] = [b.x - HALF, -b.y];
    const car = sim.carrier();
    const way: [number, number] = car ? [car.vx * 0.12, -car.vy * 0.12] : [0, 0];
    if (ev === "td") {
      // (The colors follow a moment later, with the word on the screens.)
      const back = !!sim.result?.defTd;
      this.score = { x, z: back ? sim.o.los + 9 : sim.o.los - 109, e: back ? 1 : -1 };
      if (this.six) {
        // (`near` is the side with the ball, `far` the one without.)
        this.glee = { at: this.now, away: (back ? t.farName : t.nearName) !== t.homeName, far: !back };
        (this.shared["uGleeCol"]!.value as THREE.Color).copy(back ? t.far : t.near);
        houseSays(this.glee.away ? "sag" : "lift");
      }
    } else if (ev === "pick" || ev === "fumble") {
      this.party.confetti(
        this.now,
        50,
        [x, 2, z],
        [0, 11, 0],
        0.5,
        [WHITE, new THREE.Color("#ff5a4a"), new THREE.Color("#ffd21f")],
        0.08,
        9,
      );
      this.party.dust(this.now, x, z, 9, 1.4, 10);
    } else if (
      ev === "sack" ||
      ev === "truck" ||
      ev === "broken" ||
      ev === "pass" ||
      ev === "run"
    ) {
      const big = ev === "sack" || ev === "truck";
      this.party.dust(this.now, x, z, big ? 13 : 9, big ? 1.6 : 1, big ? 14 : 9);
    } else if (ev.startsWith("ko:")) {
      // A knockout: a ring of dust and the grass coming up, where the man it happened to is.
      const on = sim.byId.get(ev.split(":")[3] ?? "");
      const [kx, kz] = on ? [on.x - HALF, -on.y] : [x, z];
      this.party.dust(this.now, kx, kz, 20, 2.1, 26);
      if (this.crowd) this.crowd.snap.value = 1;
    } else if (ev === "juke" || ev === "spin" || ev === "ankles" || ev.startsWith("beat:") || ev.startsWith("cut"))
      this.party.dust(this.now, x, z, 6, 1.05, 5, [-way[0] * 2, -way[1] * 2]);
    else if (ev === "dive" || ev === "lunge" || ev.startsWith("catch:dive"))
      this.party.dust(this.now, x, z, 8, 1.2, 8, way);
  }

  /** Yards the camera goes up over a finished pile, so he is seen from above and not through five men. The stage eases to it. */
  pile = 0;
  private men = new SeeMen();
  /** Everybody on the field learns to go thin (once for each new body). */
  seeThrough(bodies: THREE.Object3D) {
    this.men.learnAll(bodies);
    this.casts.set(bodies);
  }
  /** Once a play is over (a touchdown), an arch the camera stands close to is left out: it filled half the picture. */
  corners(camera: THREE.Camera, over: boolean, /** A tunnel of its own stands there (pregame/way-out.ts). */ taken?: { x: number; z: number } | undefined) {
    const shift = this.group.parent?.position.z ?? 0;
    this.arches.forEach((m, i) => {
      const [x, , z] = cornerAt(...CORNERS[i]!);
      m.visible = (!over || Math.hypot(camera.position.x - x, camera.position.z - z - shift) > 22) && !(taken && Math.hypot(taken.x - x, taken.z - z - shift) < 6);
    });
  }

  /** Once a frame, after the camera has moved (see-men.ts). */
  watch(...a: Parameters<SeeMen["watch"]>) {
    this.men.watch(...a);
  }

  /** The runner's feet: a small puff every few strides, bigger the faster he goes. */
  runner(x: number, y: number, speed: number, dt: number) {
    this.turf += dt * speed;
    if (this.turf < 2.7) return;
    this.turf = 0;
    if (speed > 4.5) this.party.dust(this.now, x - HALF, -y, 1, 0.5 + speed * 0.05, 1);
  }

  /** Light for the men on the field: this evening's key, its colored shade, and a strong bright edge from past the play. */
  shine(l: Lights, scene: THREE.Scene, flash: number, color: THREE.Color) {
    const { key, fill, rim } = this.hour;
    l.sun.color.set(key.color);
    l.sun.intensity = key.k * 1.16;
    l.hemi.color.set(fill.sky).lerp(color, flash * 0.5);
    l.hemi.groundColor.set(fill.ground);
    l.hemi.intensity = fill.k + flash * 0.9;
    l.rim.color.set(rim.color);
    l.rim.intensity = rim.k * 2.1;
    scene.environmentIntensity = 0.46;
    this.uFlash.copy(color).multiplyScalar(flash * flash * 0.55);
  }

  private tick(clock: number, hype: number) {
    const dt = Math.max(0, Math.min(0.1, clock - this.now));
    // (The clock was put on, for a replay: no more paper comes down.)
    if (clock - this.now > 5) this.rain = 0;
    const spot = this.ground.uniforms["uPlay"]!.value as THREE.Vector2;
    spot.set(
      this.across,
      spot.y +
        (this.focus - spot.y) * (Math.abs(this.focus - spot.y) > 30 ? 1 : 1 - Math.exp(-dt * 3)),
    );
    // (A stage that starts its clock again has nothing left in the air.)
    this.now = clock;
    this.hype = hype;
    this.shared.uTime.value = clock;
    this.shared.uHype.value = hype;
    this.shared["uJoy"]!.value = this.joy;
    const u = this.shared as Record<string, { value: number }>;
    const left = this.until - clock;
    u["uParty"]!.value = left > 0 ? Math.min(1, (4.5 - left) * 5) * Math.min(1, left * 3) : 0;
    if (this.hailed && this.teams) (u["uParty"]!.value = 1), (this.shared["uPartyCol"]!.value as THREE.Color).copy(this.teams.home);
    // Signs throw their own color on what is in front of them, and the big play's while it is up.
    if (this.teams)
      (this.shared["uSign"]!.value as THREE.Color)
        .copy(this.teams.home)
        .lerp(this.shared["uPartyCol"]!.value as THREE.Color, u["uParty"]!.value)
        .multiplyScalar(1.1 + 0.5 * u["uParty"]!.value * (this.hailed ? 0.6 : 0.6 + 0.4 * Math.sin(clock * 14)));
    // The wave: one lap every half minute or so, and one after a score.
    if (clock > this.waveAt + 9) this.waveAt = clock + 22;
    if (this.crowd) this.crowd.snap.value *= Math.exp(-dt * 0.9);
    this.crowd?.tick(clock > this.waveAt ? (clock - this.waveAt) / 9 : -1);
    if (this.rain > 0) {
      this.rain -= dt;
      if (Math.floor(this.rain * 12) !== Math.floor((this.rain + dt) * 12))
        this.party.confetti(
          clock,
          11,
          [0, 17, (this.group.parent?.position.z ?? 0) - this.focus],
          [0, -1, 0],
          30,
          this.paper,
          0.1,
          4,
        );
    }
    this.party.tick(clock);
    if (this.six) this.answers(clock);
    this.sweep(clock, hype);
  }

  /** The searchlights, and the colored spots that cross the grass on a big play. */
  private sweep(clock: number, hype: number) {
    this.air.tick(clock, hype, this.teams?.home ?? WHITE);
    this.spots.forEach((s, i) => {
      const a = clock * (1.5 + i * 0.4) + i * 2.1;
      s.set(
        Math.sin(a) * 21,
        this.focus + Math.cos(a * 0.77) * 15,
        6.5 + i * 1.5,
        Math.max(0, hype - 0.45) * 0.55,
      );
    });
  }
  /** Where the camera is looking, in yards from the goal line. */
  focus = 50;
  /** And how far off the middle. */
  across = 0;

  /** What this phone can carry (pace.ts): beams go first, then the short grass, mist and rain, then half of the upper deck. */
  level(n: number, high: number, wide = high) {
    this.men.size(wide, high, n < 3);
    this.lvl = n;
    this.high.value = high * 0.62;
    this.air.level(n);
    this.crowd?.fill(n < 3);
    this.casts.mesh.visible = n < 3;
  }

  private dispose() {
    this.crowd?.dispose();
    this.bench.dispose();
    this.coaches.dispose();
    this.crew.dispose();
    for (const root of [this.group, this.over])
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
    this.sparks.points.geometry.dispose();
    (this.sparks.points.material as THREE.Material).dispose();
    this.ribbons.dispose();
    for (const x of [
      this.ground.uniforms["uMarks"],
      this.leds.uniforms["uMap"],
      this.leds.uniforms["uWords"],
    ])
      (x?.value as THREE.Texture | null)?.dispose();
  }
}
