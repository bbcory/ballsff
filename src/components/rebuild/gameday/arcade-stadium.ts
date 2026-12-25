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

import { FIELD_W } from "@/lib/rebuild/play/design";
import type { PlaySim } from "@/lib/rebuild/play/sim";

import { ArcadeRibbons, ArcadeSparks, Party, Rings, type Shared } from "./arcade-marks";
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
import { Crowd, Folk, HAZE, sidelines, type Person, type Seat } from "./arcade-people";
import type { Kit } from "./draw";
import { bevel } from "./look3d";
import type { Stadium } from "./stadium3d";

/** The rounded rectangle the bowl is wrapped around: half its width, half its length, its corners. */
const [A, B, R] = [HALF + 10, 71, 20];
const NIGHT = new THREE.Color("#252b63");
const HAZE_COL = new THREE.Color("#4b4a9c");
const STEEL = new THREE.Color("#414b93");
const INK = new THREE.Color("#141a44");
const WHITE = new THREE.Color("#f4f6ff");
const LAMP = new THREE.Color(7, 6, 4.4);
/** Where the main light comes from (the same way as the floodlight in stage3d.ts). */
const KEY = new THREE.Vector3(-26, 62, 30).normalize();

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
  col: Float32Array;
}
/** Solid things with their light painted on: two steps, warm and cool, and a bright line along the tops. */
class Bake {
  private pos: number[] = [];
  private col: number[] = [];
  private n = new THREE.Vector3();
  private c = new THREE.Color();
  private tri(p: readonly number[], n: THREE.Vector3, color: THREE.Color, glow: boolean) {
    const c = this.c.copy(color);
    if (!glow) {
      const k = THREE.MathUtils.smoothstep(n.dot(KEY), 0.0, 0.3);
      const up = Math.max(0, n.y) ** 3 * 0.12;
      c.setRGB(
        c.r * (0.3 + 0.72 * k) + up * 0.5,
        c.g * (0.34 + 0.64 * k) + up * 0.6,
        c.b * (0.66 + 0.24 * k) + up,
      );
    }
    this.pos.push(p[0]!, p[1]!, p[2]!);
    this.col.push(c.r, c.g, c.b);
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
    color: THREE.Color | ((t: number) => THREE.Color),
    glow = false,
    N = 88,
  ) {
    const e = new THREE.Vector3();
    const f = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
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
      for (const p of [p0, p1, p2, p0, p2, p3]) this.tri(p, n, c, glow);
    }
    return this;
  }
  done(): Baked {
    return { pos: new Float32Array(this.pos), col: new Float32Array(this.col) };
  }
}
const geometryOf = (b: Baked) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(b.pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(b.col, 3));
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
const BOARD = { w: 58, h: 21.3, y: 36, out: 24 };

/** Every seat in the house. */
function seating(): Seat[] {
  const r = scatter(19);
  const out: Seat[] = [];
  for (const deck of [LOW, HIGH])
    for (let k = 0; k < deck.rows; k++) {
      const o = deck.o + k * deck.stepO;
      const y = deck.y + k * deck.stepY - 0.5;
      const n = Math.round((ROUND + 2 * Math.PI * o) / 1.72);
      for (let i = 0; i < n; i++) {
        const t = (i + (k % 2) * 0.5) / n;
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
          deck === LOW ? (k > 5 ? 0.86 - (k - 5) * 0.13 : 1 - k * 0.025) : 0.86 - k * 0.03;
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
function standing(t: Teams): Baked {
  const b = new Bake();
  const deep = t.home.clone().multiplyScalar(0.42);
  const glowHome = t.home.clone().multiplyScalar(1.7);
  const glowTrim = (lumOf(t.home2) > 0.9 ? new THREE.Color("#ffd21f") : t.home2)
    .clone()
    .multiplyScalar(2);
  // The wall: a fat padded foot, the glowing strip (its own mesh), and a rounded rail in the home color.
  b.sweep(-0.35, 0, -0.35, 0.34, deep).sweep(-0.35, 0.34, 0, 0.42, t.home);
  b.sweep(-0.12, 2.3, -0.3, 2.42, t.home)
    .sweep(-0.3, 2.42, -0.3, 2.66, t.home)
    .sweep(-0.3, 2.66, -0.1, 2.8, WHITE)
    .sweep(-0.1, 2.8, 0.5, 2.8, t.home);
  // Seats: a step and a riser for each row, so the gaps between people show stairs and not a void.
  const stairs = (d: typeof LOW, k0: number) => {
    for (let k = 0; k < d.rows; k++) {
      const [o, y] = [d.o + k * d.stepO - 0.8, d.y + k * d.stepY - 0.55];
      const f = k0 * (1 - k / (d.rows * 1.5));
      const aisle = (u: number) => {
        const q = (u * BLOCKS) % 1;
        return (q < 0.06 || q > 0.94 ? new THREE.Color("#7f8bd8") : NIGHT)
          .clone()
          .multiplyScalar(f);
      };
      b.sweep(o, y - d.stepY * 0.8, o, y, aisle, false, 56 * 2).sweep(
        o,
        y,
        o + d.stepO,
        y + d.stepY * 0.2,
        (u) => aisle(u).multiplyScalar(0.7),
        false,
        56 * 2,
      );
    }
  };
  stairs(LOW, 0.95);
  stairs(HIGH, 0.8);
  // The front of the upper deck: a thick rounded lip above and below its strip, dark underneath.
  b.sweep(LIP + 6, 16.6, LIP, 16.7, INK)
    .sweep(LIP, 16.7, LIP - 0.35, 17.0, t.home)
    .sweep(LIP - 0.35, 17.0, LIP - 0.35, 17.35, t.home)
    .sweep(LIP - 0.35, 17.35, LIP, 17.5, t.home);
  b.sweep(LIP, 20.3, LIP - 0.35, 20.45, t.home)
    .sweep(LIP - 0.35, 20.45, LIP - 0.35, 20.85, t.home)
    .sweep(LIP - 0.35, 20.85, LIP, 21.05, WHITE)
    .sweep(LIP, 21.05, HIGH.o - 0.8, 21.05, INK);
  // The walkway behind the lower deck: a warm glow between dark pillars, so there is a building back there.
  b.sweep(
    LIP + 5.6,
    12,
    LIP + 5.6,
    17,
    (u) => ((u * 88) % 4 < 1 ? INK : new THREE.Color(0.34, 0.15, 0.2)),
    true,
  );
  // Warm light under the overhang.
  b.sweep(LIP + 0.6, 16.55, LIP + 1.1, 16.55, new THREE.Color(2.4, 1.7, 0.9), true);
  // The rim: a wall, and a line of light all the way round the top.
  b.sweep(RIM_O, RIM_Y - 1.6, RIM_O, RIM_Y + 2.4, INK)
    .sweep(RIM_O - 0.3, RIM_Y + 2.4, RIM_O - 0.3, RIM_Y + 3.1, glowHome, true)
    .sweep(RIM_O - 0.5, RIM_Y + 3.1, RIM_O + 1.5, RIM_Y + 4.2, STEEL);
  // Light towers: two thick legs, cross braces, and a big rounded head full of lamps.
  for (const [x, z, y] of TOWERS) {
    const face = Math.atan2(x, z + 50);
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const off = (dx: number, dy: number, dz = 0): [number, number, number] => [
      x + dx * c + dz * s,
      dy,
      z - dx * s + dz * c,
    ];
    for (const k of [-1, 1])
      b.add(box(1.3, y - 24, 1.3, 0.3), STEEL, off(k * 3.4, (y + 24) / 2), [0, face, 0]);
    for (let k = 0; k < 4; k++)
      b.add(box(8.2, 0.7, 0.7, 0.2), STEEL, off(0, y - 6 - k * 6.2), [0, face, k % 2 ? 0.7 : -0.7]);
    b.add(box(18.5, 9.4, 1.6, 0.7), INK, off(0, y + 1.6), [0, face, 0]);
    b.add(box(19.3, 1, 2.2, 0.4), t.home, off(0, y + 6.6), [0, face, 0]).add(
      box(19.3, 1, 2.2, 0.4),
      t.home,
      off(0, y - 3.4),
      [0, face, 0],
    );
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++)
        b.add(
          new THREE.CylinderGeometry(1.35, 1.35, 0.4, 10).rotateX(Math.PI / 2),
          LAMP,
          off((i - 2) * 3.5, y - 0.3 + j * 3.9, -1),
          [0, face, 0],
          true,
        );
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
    // Blow-up arches in the corners, where the teams run out.
    const col = far ? t.away : t.home;
    for (const sx of [-1, 1]) {
      const a = 0.86;
      const [ax, az] = [
        sx * (A - R + Math.sin(a) * (R - 2.6)),
        -50 + e * (B - R + Math.cos(a) * (R - 2.6)),
      ];
      const face = Math.atan2(-sx * Math.sin(a), -e * Math.cos(a));
      b.add(
        new THREE.TorusGeometry(3.3, 0.85, 9, 18, Math.PI),
        (x, y) => (Math.floor((Math.atan2(y, x) / Math.PI) * 9 + 0.001) % 2 ? WHITE : col),
        [ax, 0, az],
        [0, face, 0],
      );
      b.add(
        new THREE.CircleGeometry(2.6, 16, 0, Math.PI),
        new THREE.Color(1.7, 1.25, 0.6),
        [ax - Math.sin(face) * 0.5, 0, az - Math.cos(face) * 0.5],
        [0, face, 0],
        true,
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
  // Both sidelines: benches with backs, a tent, tables with orange tubs, and heaters.
  for (const sx of [-1, 1]) {
    const col = sx < 0 ? t.home : t.away;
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
  for (const f of FLAGS) b.add(pipe(0.14, 6.4, 5), WHITE, [f[0], f[1] - 1.6, f[2]]);
  return b.done();
}
/** Where the towers stand (x, z, height of the lamps). */
const TOWERS: readonly (readonly [number, number, number])[] = [
  [-41, -168, 59],
  [41, -168, 59],
  [-41, 68, 59],
  [41, 68, 59],
  [-88, -84, 60],
  [88, -84, 60],
  [-88, -16, 60],
  [88, -16, 60],
];
/** Flags on the rim: x, top, z, which way is out. */
const FLAGS = Array.from({ length: 30 }, (_, i) => {
  const [x, z, nx, nz] = ringAt((i + 0.5) / 30);
  return [
    x + nx * (RIM_O + 0.4),
    RIM_Y + 9,
    z + nz * (RIM_O + 0.4) - 50,
    Math.atan2(nx, nz),
  ] as const;
});

/** The posts: where they always were (6.2 wide, the bar 3.35 up), only fatter and lit like a sign. */
function posts(t: Teams): Baked {
  const b = new Bake();
  const gold = new THREE.Color(1.75, 0.98, 0.05);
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
  "varying vec3 vCol; varying float vFar; void main() { vCol = color; vec4 v = modelViewMatrix * vec4( position, 1.0 ); vFar = - v.z; gl_Position = projectionMatrix * v; }";
const PAINT_FRAG = `varying vec3 vCol; varying float vFar; uniform vec3 uFlash; ${HAZE} void main() { gl_FragColor = vec4( haze( vCol + min( vCol, vec3( 1.0 ) ) * uFlash * 0.5, vFar ), 1.0 ); }`;

/** The posts step out of the way when the camera backs through them (your own goal line). */
const POST_FRAG = PAINT_FRAG.replace("void main() {", "void main() { if ( vFar < 8.0 ) discard;");

const GROUND_VERT = `varying vec2 vP; varying float vFar;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vP = vec2( position.x, - position.z ); vFar = - mvPosition.z;
}`;
const GROUND_FRAG = `varying vec2 vP; varying float vFar;
uniform sampler2D uMarks; uniform vec3 uWalk, uHome, uHome2, uNear, uFarC, uGrassA, uGrassB, uFlash, uShade; uniform float uTime, uHype, uTufts, uEdge; uniform vec4 uSpots[ 3 ];
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${HAZE}
// How much of this dot a line covers: d = distance from its middle, w = its width, f = the dot's size on the grass.
float ln( float d, float w, float f ) { return clamp( ( w * 0.5 + f * 0.5 - abs( d ) ) / f, 0.0, 1.0 ) * min( 1.0, w / f ); }
float over( float d, float f ) { return clamp( d / f + 0.5, 0.0, 1.0 ); }
float bands( float t, float f ) { return clamp( ( 0.25 - abs( fract( t * 0.5 ) - 0.5 ) ) / max( f, 1e-4 ) + 0.5, 0.0, 1.0 ); }
float ink( float a ) { return clamp( ( a - 0.5 ) / max( fwidth( a ), 0.02 ) + 0.5, 0.0, 1.0 ); }
float hash2( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1130 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.y * 17.0 ); }
float blade( vec2 p, vec2 b, float w ) { float h = clamp( dot( p, b ) / dot( b, b ), 0.0, 1.0 ); return length( p - b * h ) - w * ( 1.0 - h ); }
void main() {
  vec2 p = vP, f = max( fwidth( vP ), vec2( 1e-4 ) );
  float ax = abs( p.x ), W = ${HALF.toFixed(4)}, end = max( - p.y, p.y - 100.0 ), out_ = max( ax - W, end - 10.0 ), fo = max( f.x, f.y * step( ax - W, end - 10.0 ) );
  // Grass: five yards light, five yards dark, each stripe a touch brighter toward its far side.
  float t = p.y / 5.0 + 40.0, s = bands( t, f.y / 10.0 );
  float calm = clamp( 1.0 - f.y * 0.5, 0.0, 1.0 );
  vec3 grass = mix( uGrassB, uGrassA, s ) * ( 1.0 + ( fract( t ) - 0.5 ) * 0.13 * calm );
  // Short grass near the camera: small tufts of three blades, scattered, all one shape and one lighter green.
  float near = uTufts * smoothstep( 0.075, 0.02, f.y ) * step( out_, -0.0 );
  if ( near > 0.0 ) {
    for ( int k = 0; k < 2; k ++ ) {
      vec2 g = p / vec2( 1.05, 1.5 ) + float( k ) * vec2( 0.5, 0.37 ) + 60.0, id = floor( g ); float h = hash2( id + float( k ) * 91.0 );
      if ( h > 0.62 ) continue;
      vec2 q = ( fract( g ) - vec2( 0.3 + 0.4 * fract( h * 57.0 ), 0.22 + 0.2 * fract( h * 91.0 ) ) ) * vec2( 1.05, 1.5 );
      float d = min( blade( q, vec2( 0.02, 0.62 ), 0.05 ), min( blade( q, vec2( -0.17, 0.42 ), 0.045 ), blade( q, vec2( 0.18, 0.46 ), 0.045 ) ) );
      grass = mix( grass, grass * ( k == 0 ? vec3( 1.5, 1.28, 1.3 ) : vec3( 0.62, 0.76, 0.78 ) ), clamp( 0.5 - d / max( f.x, f.y * 0.6 ), 0.0, 1.0 ) * near * 0.75 );
    }
  }
  vec3 c = grass;
  // End zones: the team's color in two tones of wide slanted bars.
  float zone = over( end, f.y );
  vec3 team = p.y > 50.0 ? uFarC : uNear;
  float slant = bands( ( p.x + p.y * 0.8 ) / 2.6 + 60.0, ( f.x + f.y * 0.8 ) / 5.2 );
  c = mix( c, team * mix( 0.62, 0.95, slant ), zone );
  // Numbers, names and the mark at midfield: a dark edge, then white, then the home color.
  vec3 m = texture2D( uMarks, vec2( p.x / ( W * 2.0 ) + 0.5, ( p.y + 10.0 ) / 120.0 ) ).rgb * step( out_, 0.0 );
  // (Home color under the letters at midfield, or grass shows through where two paints meet.)
  float my = p.y - 50.0, crest = step( ax, 5.4 - max( 0.0, - my - 2.6 ) * 0.55 ) * step( abs( my ), 3.7 );
  c = mix( c, uHome * 0.8, crest );
  c = mix( c, mix( c * vec3( 0.1, 0.16, 0.24 ), vec3( 0.0, 0.008, 0.04 ), zone ), ink( m.g ) * 0.92 );
  c = mix( c, vec3( 0.9, 0.95, 0.98 ), ink( m.r ) );
  c = mix( c, uHome * mix( 1.0, 0.72, step( 0.0, p.x + ( p.y - 50.0 ) * 0.35 ) ), ink( m.b ) );
  // Lines: every five yards, hashes every yard, fat goal lines.
  float inside = step( out_, 0.0 ), line = 0.0;
  float d5 = ( fract( p.y / 5.0 + 0.5 ) - 0.5 ) * 5.0, d1 = fract( p.y + 0.5 ) - 0.5;
  float play = over( - end + 0.05, f.y );
  line = ln( d5, 0.3, f.y ) * play;
  float hx = min( abs( ax - W * 0.24 ), abs( ax - W + 1.0 ) );
  line = max( line, ln( d1, 0.2, f.y ) * over( 0.44 - hx, f.x ) * play * calm );
  line = max( line, ln( end, 0.62, f.y ) );
  // (The mark at midfield and the numbers sit on top of the lines.)
  line *= ( 1.0 - crest ) * ( 1.0 - max( ink( m.b ), max( ink( m.g ) * 0.85, 0.0 ) ) );
  c = mix( c, vec3( 0.93, 0.97, 1.0 ), line * inside );
  // Outside: a fat white border, a stripe of the team's second color, then the walk round the field in deep team color.
  float o = over( out_, fo );
  vec3 walk = mix( uWalk, vec3( 0.03, 0.035, 0.13 ), smoothstep( 0.0, 1.0, over( out_ - 4.4, fo ) ) );
  walk *= 1.0 + 0.16 * bands( ( out_ > 4.4 ? ( p.x + p.y ) : p.y * 1.0 ) / 3.0 + 60.0, ( f.x + f.y ) / 6.0 );
  walk = mix( walk, uHome2 * 0.85, ln( out_ - 4.4, 0.34, fo ) );
  vec3 rim = mix( vec3( 0.86, 0.91, 1.0 ), uHome2 * 0.9, over( out_ - 1.35, fo ) );
  rim = mix( rim, walk, over( out_ - 1.85, fo ) );
  c = mix( c, rim, o );
  // Light: bright down the middle, softer toward the stands, and a hard cool shade under everybody.
  float pool = mix( 1.08, 0.84, smoothstep( 8.0, 40.0, length( vec2( ax * 1.25, max( 0.0, abs( p.y - 50.0 ) - 42.0 ) ) ) ) );
  c *= pool; c *= mix( uShade, vec3( 1.0 ), getShadowMask() );
  // Colored lights sweeping the grass on a big play.
  for ( int i = 0; i < 3; i ++ ) { float r = length( ( p - uSpots[ i ].xy ) * vec2( 1.0, 0.8 ) ); c += ( c * 0.8 + 0.03 ) * uSpots[ i ].w * smoothstep( uSpots[ i ].z, uSpots[ i ].z - 1.4, r ) * ( i == 1 ? uHome2 : vec3( 1.0 ) ); }
  c += c * uFlash * 0.4;
  gl_FragColor = vec4( haze( c, vFar + 8.0 ), 1.0 );
}`;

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
  if ( vKind.x > 0.5 ) c += 0.25 * smoothstep( 0.06, 0.0, abs( fract( vUv.x * 0.5 + vUv.y * 0.12 - uTime * 0.11 ) - 0.5 ) );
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

const SKY_FRAG = `varying vec3 vD; uniform float uTime; uniform vec3 uFlash;
void main() {
  vec3 d = normalize( vD ); float y = d.y, west = 0.5 - 0.5 * d.z;
  vec3 low = mix( vec3( 0.36, 0.13, 0.5 ), vec3( 1.25, 0.36, 0.2 ), west * west ), mid = mix( vec3( 0.08, 0.05, 0.34 ), vec3( 0.42, 0.07, 0.42 ), west ), top = vec3( 0.018, 0.022, 0.16 );
  vec3 c = mix( low, mid, smoothstep( 0.1, 0.36, y ) ); c = mix( c, top, smoothstep( 0.3, 0.78, y ) );
  // Long flat clouds, two tones, lit from below.
  float a = atan( d.x, - d.z );
  for ( int i = 0; i < 3; i ++ ) { float k = float( i ), h = 0.27 + k * 0.105, r = a * ( 3.0 + k ) + uTime * 0.006 * ( k + 1.0 ) + k * 2.1;
    float shape = 0.032 * ( sin( r * 1.7 ) + 0.55 * sin( r * 4.1 + 1.0 ) + 0.3 * abs( sin( r * 9.0 ) ) ) - 0.012; float up = y - h; float m = smoothstep( 0.0, 0.004, shape - max( up, - up * 2.6 ) );
    c = mix( c, mix( c * 1.25 + vec3( 0.16, 0.05, 0.09 ), c * 1.7 + vec3( 0.3, 0.1, 0.06 ), smoothstep( 0.002, -0.004, up - shape * 0.25 ) ), m * 0.75 ); }
  vec2 g = vec2( a * 26.0, y * 34.0 ); vec2 id = floor( g ); float h = fract( sin( dot( id, vec2( 12.99, 78.23 ) ) ) * 43758.5 );
  c += step( 0.93, h ) * smoothstep( 0.45, 0.7, y ) * smoothstep( 0.09, 0.03, length( fract( g ) - 0.5 ) ) * 0.8;
  gl_FragColor = vec4( c + uFlash * 0.1, 1.0 );
}`;

const BEAM_VERT = `attribute vec4 iTip, iDir, iCol; varying float vDown; varying vec3 vN, vV; varying vec3 vCol;
void main() { vec3 d = normalize( iDir.xyz ), s = normalize( cross( d, abs( d.y ) > 0.95 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 1.0, 0.0 ) ) ), u = cross( s, d ); float k = position.y;
  vec3 side = s * position.x + u * position.z; vec4 v = modelViewMatrix * vec4( iTip.xyz + d * iTip.w * k + side * ( 1.2 + iDir.w * k ), 1.0 );
  vDown = k; vN = normalMatrix * side; vV = - v.xyz; vCol = iCol.rgb * iCol.a; gl_Position = projectionMatrix * v; }`;
const BEAM_FRAG =
  "varying float vDown; varying vec3 vN, vV, vCol; void main() { float e = abs( dot( vN, vV ) ) / max( 1e-4, length( vN ) * length( vV ) ); float k = clamp( 1.0 - vDown, 0.0, 1.0 ); gl_FragColor = vec4( vCol * k * k * smoothstep( 0.08, 0.98, e ), 1.0 ); }";

const FLAG_VERT = `attribute vec4 iAt; attribute vec3 iA, iB; varying vec2 vUv; varying vec3 vA, vB; varying float vS, vFar; uniform float uTime, uHype;
void main() { float u = position.x, sway = uTime * ( 3.4 + uHype * 2.0 ) + iAt.x * 0.3; float w = sin( sway - u * 5.0 ) * 0.55 * u; vS = cos( sway - u * 5.0 ) * u;
  vec3 p = iAt.xyz + vec3( cos( iAt.w ), 0.0, - sin( iAt.w ) ) * u * 6.2 + vec3( sin( iAt.w ), 0.0, cos( iAt.w ) ) * w * 1.6; p.y += ( position.y - 1.0 ) * 3.6 + w * 0.5 - u * u * 0.5;
  vUv = position.xy; vA = iA; vB = iB; vec4 v = modelViewMatrix * vec4( p, 1.0 ); vFar = - v.z; gl_Position = projectionMatrix * v; }`;
const FLAG_FRAG = `varying vec2 vUv; varying vec3 vA, vB; varying float vS, vFar; ${HAZE} void main() { float b = step( 0.36, vUv.y ) * step( vUv.y, 0.64 ); vec3 c = mix( vA, vB, max( b, step( vUv.x, 0.16 ) ) ); gl_FragColor = vec4( haze( c * ( 0.72 + 0.4 * smoothstep( -0.1, 0.25, vS ) ), vFar * 0.7 ), 1.0 ); }`;

/** The last step for the arcade picture: colors stay as painted, only the very bright rolls off; then a touch more color and violet corners. */
export const ARCADE_GRADE = `
  vec2 q = vUv - 0.5; float edge = dot( q, q );
  c *= expo * 0.92; c = mix( c, c * vec3( 0.42, 0.4, 0.72 ), smoothstep( 0.2, 0.62, edge ) * 0.62 );
  c = max( c, 0.0 ); vec3 hi = 0.62 + 0.38 * ( 1.0 - exp( - ( c - 0.62 ) / 0.5 ) ); c = mix( c, hi, step( 0.62, c ) );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = max( mix( vec3( l ), c, 1.1 ), 0.0 );
  c = clamp( c, 0.0, 1.0 ); c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
  c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.22 );`;

// ---------------------------------------------------------------- seeing the man with the ball

/**
 * Past the line the camera comes down behind the runner, and two linemen can stand right in front of him. Anybody nearer
 * than he is goes thin inside a soft oval round him. It is done with the smooth-edge samples every dot already has (and a
 * fine screen of dots where a phone has none), so nothing has to be sorted and nothing jumps.
 */
const SEE_GLSL = `
uniform vec4 uSee; uniform vec3 uSeeK; uniform float uSolid; float seeA = 1.0;
float seeDot( vec2 p ) { vec2 a = mod( floor( p ), 4.0 ), b = mod( a, 2.0 ), c = floor( a * 0.5 ); return ( ( b.x * 2.0 + b.y * 3.0 - 4.0 * b.x * b.y ) * 4.0 + ( c.x * 2.0 + c.y * 3.0 - 4.0 * c.x * c.y ) + 0.5 ) / 16.0; }
void main() {
  if ( uSeeK.y > 0.01 && uSolid < 0.5 ) {
    float front = uSeeK.x - vViewPosition.z;
    if ( front > 0.0 ) {
      seeA = 1.0 - uSeeK.y * ( 1.0 - smoothstep( 0.55, 1.0, length( ( gl_FragCoord.xy - uSee.xy ) / uSee.zw ) ) ) * smoothstep( 0.0, 0.8, front );
      float dot4 = seeDot( gl_FragCoord.xy ) - 0.5;
      if ( uSeeK.z > 0.5 ) { if ( seeA < 0.999 ) seeA += dot4 * 0.25; if ( seeA < 0.03 ) discard; } else if ( seeA + dot4 < 0.5 ) discard;
    }
  }`;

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
    uFlash: { value: new THREE.Color(0, 0, 0) },
    uHaze: { value: HAZE_COL.clone() },
    uDim: { value: 1 },
  };
  private high = { value: 700 };
  private party: Party;
  private crowd: Crowd;
  private bench: Folk;
  private crew: Folk;
  private crewAt: [THREE.Group, number, number][] = [];
  private set!: THREE.Mesh;
  private poles!: THREE.Mesh;
  private flags!: THREE.Mesh;
  private beams!: THREE.Mesh;
  private beamRows!: { tip: Float32Array; dir: Float32Array; col: Float32Array };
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
    this.over.add(this.rings.group, this.party.group);

    // The ground, all of it: field, border and the walk round it, in one shape.
    const plane = new THREE.PlaneGeometry(124, 196).rotateX(-Math.PI / 2).translate(0, 0, -50);
    const c = (h: string) => ({ value: new THREE.Color(h) });
    this.ground = new THREE.ShaderMaterial({
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      lights: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        ...this.shared,
        uMarks: { value: null },
        uWalk: c("#fff"),
        uHome: c("#fff"),
        uHome2: c("#fff"),
        uNear: c("#fff"),
        uFarC: c("#fff"),
        uGrassA: c("#43a23e"),
        uGrassB: c("#2b863a"),
        uShade: { value: new THREE.Color(0.3, 0.42, 0.66) },
        uTufts: { value: 1 },
        uEdge: { value: 1 },
        uSpots: { value: this.spots },
      },
    });
    const ground = add(new THREE.Mesh(plane, this.ground), 1);
    ground.receiveShadow = true;

    this.crowd = new Crowd(seating(), this.shared);
    g.add(this.crowd.mesh);
    this.bench = new Folk(this.shared, 0.8);
    this.bench.mesh.renderOrder = 0;
    g.add(this.bench.mesh);
    this.crew = new Folk(this.shared, 0.95);
    this.over.add(this.crew.mesh);

    // The screens: every one of them reads from one picture.
    this.leds = new THREE.ShaderMaterial({
      vertexShader: LED_VERT,
      fragmentShader: LED_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        ...this.shared,
        uMap: { value: null },
        uWords: { value: picture(keep("words", "", paintWords), { sharp: 2 }) },
        uParty: { value: 0 },
        uWord: { value: 0 },
        uPartyCol: c("#ffffff"),
      },
    });
    add(new THREE.Mesh(this.screens(), this.leds), 5);

    const sky = add(
      new THREE.Mesh(
        new THREE.SphereGeometry(470, 24, 14),
        new THREE.ShaderMaterial({
          vertexShader:
            "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
          fragmentShader: SKY_FRAG,
          uniforms: this.shared,
          side: THREE.BackSide,
          depthWrite: false,
        }),
      ),
      9,
    );
    sky.position.set(0, -30, -50);

    this.lights();
    this.banners();
    this.stadium = {
      group: g,
      setKit: (k) => this.setKit(k),
      tick: (clock, hype) => this.tick(clock, hype),
      celebrate: (w, col) => this.celebrate(w, col),
      dispose: () => this.dispose(),
    };
  }

  /** Glowing strips round the wall and the upper deck, two screens and a giant board at each end. */
  private screens(): THREE.BufferGeometry {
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
    const strip = (o: number, y0: number, y1: number, b: readonly number[], speed: number) => {
      const reps = Math.round((ROUND + 2 * Math.PI * o) / (((y1 - y0) * b[2]!) / b[3]!));
      for (let i = 0; i < N; i++) {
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
    strip(LIP - 0.1, 17.5, 20.3, LED.deck, -0.012);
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

  /** Beams from the towers to the grass, four searchlights on the rim, and a glow round every bank of lamps. */
  private lights() {
    const n = TOWERS.length + 4;
    const g = new THREE.InstancedBufferGeometry();
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      pos.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a));
      if (i < 16) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.beamRows = {
      tip: new Float32Array(n * 4),
      dir: new Float32Array(n * 4),
      col: new Float32Array(n * 4),
    };
    for (const [k, a] of [
      ["iTip", this.beamRows.tip],
      ["iDir", this.beamRows.dir],
      ["iCol", this.beamRows.col],
    ] as const)
      g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = n;
    this.beams = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        uniforms: this.shared,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 8;
    this.group.add(this.beams);
    TOWERS.forEach(([x, z, y], i) => {
      this.beamRows.tip.set([x, y, z, 104], i * 4);
      const to = new THREE.Vector3(x * 0.12 - x, -y, -50 + (z + 50) * 0.42 - z).normalize();
      this.beamRows.dir.set([to.x, to.y, to.z, 27], i * 4);
      this.beamRows.col.set([0.5, 0.56, 1, 0.13], i * 4);
    });
    const halo = new THREE.InstancedBufferGeometry();
    halo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    );
    halo.setIndex([0, 1, 2, 0, 2, 3]);
    halo.setAttribute(
      "iAt",
      new THREE.InstancedBufferAttribute(
        new Float32Array(TOWERS.flatMap(([x, z, y]) => [x, y + 1.5, z])),
        3,
      ),
    );
    halo.instanceCount = TOWERS.length;
    const h = new THREE.Mesh(
      halo,
      new THREE.ShaderMaterial({
        vertexShader:
          "attribute vec3 iAt; varying vec2 vP; void main() { vP = position.xy; vec4 v = modelViewMatrix * vec4( iAt, 1.0 ); v.xyz *= 0.97; v.xy += position.xy * vec2( 34.0, 24.0 ); gl_Position = projectionMatrix * v; }",
        fragmentShader:
          "varying vec2 vP; void main() { float k = max( 0.0, 1.0 - length( vP ) ); gl_FragColor = vec4( vec3( 1.0, 0.86, 0.66 ) * k * k * k * 0.85, 1.0 ); }",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    h.frustumCulled = false;
    h.renderOrder = 8;
    this.group.add(h);
  }

  private banners() {
    const g = new THREE.InstancedBufferGeometry();
    const p = new THREE.PlaneGeometry(1, 1, 7, 1).translate(0.5, 0.5, 0);
    g.setAttribute("position", p.getAttribute("position"));
    g.setIndex(p.index);
    g.setAttribute(
      "iAt",
      new THREE.InstancedBufferAttribute(
        new Float32Array(FLAGS.flatMap(([x, y, z, a]) => [x, y + 1.5, z, a])),
        4,
      ),
    );
    g.instanceCount = FLAGS.length;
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

  private setKit(kit: Kit) {
    const t = (this.teams = teamsOf(kit));
    this.inWhite = punch(kit.dc);
    const [h, h2, a] = [css(t.home), css(t.home2), css(t.away)];
    const u = this.ground.uniforms as Record<string, { value: unknown }>;
    (u["uHome"]!.value as THREE.Color).copy(t.home);
    (u["uHome2"]!.value as THREE.Color).copy(t.home2);
    (u["uNear"]!.value as THREE.Color).copy(t.near);
    (u["uFarC"]!.value as THREE.Color).copy(t.far);
    // (A green team's walk is midnight blue, or the field would have no edge.)
    const hue = { h: 0, s: 0, l: 0 };
    t.home.getHSL(hue, THREE.SRGBColorSpace);
    (u["uWalk"]!.value as THREE.Color)
      .copy(hue.s > 0.2 && hue.h > 0.2 && hue.h < 0.47 ? NIGHT : t.home)
      .multiplyScalar(0.5);
    const marks = `${t.nearName}|${t.farName}|${t.mark}`;
    if (marks !== this.marked) {
      this.marked = marks;
      (u["uMarks"]!.value as THREE.Texture | null)?.dispose();
      u["uMarks"]!.value = picture(
        keep("marks", marks, () => paintMarks(t)),
        { sharp: 8 },
      );
    }
    const house = `${h}${h2}${a}${t.homeName}${t.awayName}${t.mark}`;
    if (house !== this.built) {
      this.built = house;
      this.crowd.dress(t);
      const map = this.leds.uniforms["uMap"]!;
      (map.value as THREE.Texture | null)?.dispose();
      map.value = picture(
        keep("screens", house, () => paintScreens(t)),
        { color: true, sharp: 4 },
      );
      const paint = new THREE.ShaderMaterial({
        vertexShader: PAINT_VERT,
        fragmentShader: PAINT_FRAG,
        uniforms: this.shared,
        vertexColors: true,
        side: THREE.DoubleSide,
      });
      for (const m of [this.set, this.poles])
        if (m) {
          this.group.remove(m);
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      this.set = new THREE.Mesh(geometryOf(keep("set", house, () => standing(t))), paint);
      this.poles = new THREE.Mesh(
        geometryOf(keep("posts", house, () => posts(t))),
        new THREE.ShaderMaterial({
          vertexShader: PAINT_VERT,
          fragmentShader: POST_FRAG,
          uniforms: this.shared,
          vertexColors: true,
          side: THREE.DoubleSide,
        }),
      );
      this.poles.castShadow = true;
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
          new Float32Array(FLAGS.flatMap((_, i) => f(i).toArray())),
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
    this.bench.set(sidelines(t, HALF, !!kit.swap, kit.oc, kit.oc2, kit.dc));
  }

  /** The chain crew's markers and the officials: groups the stage moves about, drawn here as arcade people. */
  crewOf(): { sticks: THREE.Group[]; refs: THREE.Group[] } {
    const paint = new THREE.ShaderMaterial({
      vertexShader: PAINT_VERT,
      fragmentShader: PAINT_FRAG,
      uniforms: this.shared,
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
    this.ribbons.end();
    this.rings.end();
  }

  private score: { x: number; z: number; e: number } | null = null;
  private inWhite = WHITE;
  private paper: THREE.Color[] = [];
  private celebrate(word: string, color: string) {
    const i = (WORDS as readonly string[]).indexOf(word);
    const u = this.leds.uniforms as Record<string, { value: unknown }>;
    u["uWord"]!.value = Math.max(0, i);
    const c = new THREE.Color(color);
    // (White would hide the white letters: the side in white celebrates in its own color.)
    const mine = lumOf(c) > 0.8 ? this.inWhite : c;
    (u["uPartyCol"]!.value as THREE.Color).copy(mine);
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
    this.waveAt = this.now + 3;
  }

  /** Big plays and small ones: the same words the stage already hears from the play. */
  event(ev: string, sim: PlaySim) {
    const t = this.teams;
    if (!t) return;
    const b = sim.ball;
    const [x, z] = [b.x - HALF, -b.y];
    const car = sim.carrier();
    const way: [number, number] = car ? [car.vx * 0.12, -car.vy * 0.12] : [0, 0];
    if (ev === "td") {
      // (The colors follow a moment later, with the word on the screens.)
      const back = !!sim.result?.defTd;
      this.score = { x, z: back ? sim.o.los + 9 : sim.o.los - 109, e: back ? 1 : -1 };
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
    } else if (ev === "juke" || ev === "spin" || ev === "ankles" || ev.startsWith("cut"))
      this.party.dust(this.now, x, z, 6, 1.05, 5, [-way[0] * 2, -way[1] * 2]);
    else if (ev === "dive" || ev === "lunge" || ev.startsWith("catch:dive"))
      this.party.dust(this.now, x, z, 8, 1.2, 8, way);
  }

  /** Yards the camera goes up over a finished pile, so he is seen from above and not through five men. The stage eases to it. */
  pile = 0;
  private see = {
    uSee: { value: new THREE.Vector4(0, 0, 1, 1) },
    uSeeK: { value: new THREE.Vector3(0, 0, 1) },
  };
  private wide = new THREE.Vector2(1, 1);
  /** Everybody on the field learns to go thin (once for each new body). */
  seeThrough(bodies: THREE.Object3D) {
    for (const root of bodies.children) if (!this.solid.has(root)) this.learn(root);
  }
  private watched: THREE.Object3D | null = null;
  /** For each man, whether he is the one being watched. */
  private solid = new Map<THREE.Object3D, { value: number }>();
  private learn(root: THREE.Object3D) {
    const own = { value: 0 };
    root.traverse((o) => {
      const m = (o as THREE.SkinnedMesh).isSkinnedMesh
        ? ((o as THREE.SkinnedMesh).material as THREE.MeshStandardMaterial)
        : null;
      if (!m?.isMeshStandardMaterial || m.userData["see"]) return;
      m.userData["see"] = true;
      const [paint, key] = [m.onBeforeCompile, m.customProgramCacheKey()];
      m.onBeforeCompile = (sh, r) => {
        paint.call(m, sh, r);
        Object.assign(sh.uniforms, this.see, { uSolid: own });
        sh.fragmentShader = sh.fragmentShader
          .replace("void main() {", SEE_GLSL)
          .replace(
            "#include <opaque_fragment>",
            "#include <opaque_fragment>\ngl_FragColor.a = uSeeK.z > 0.5 ? seeA : 1.0;",
          );
      };
      m.alphaToCoverage = true;
      m.customProgramCacheKey = () => `${key}-see`;
      m.needsUpdate = true;
    });
    // (Men who have left the field, on a new down with new bodies, are forgotten.)
    for (const old of this.solid.keys()) if (!old.parent) this.solid.delete(old);
    this.solid.set(root, own);
  }
  /**
   * Once a frame, after the camera has moved: where the man with the ball is (null = nobody to keep in view). It comes and
   * goes over about a third of a second, and stays on the last place he was while it goes.
   */
  watch(
    who: THREE.Object3D | null,
    chest: THREE.Vector3 | null,
    top: number,
    camera: THREE.PerspectiveCamera,
    dt: number,
  ) {
    const k = this.see.uSeeK.value;
    k.y += ((chest ? 0.93 : 0) - k.y) * (1 - Math.exp(-dt * (chest ? 6 : 5)));
    if (!chest) return;
    // (Never himself, however he is lying.)
    if (who !== this.watched) {
      this.watched = who;
      for (const [root, own] of this.solid) own.value = root === who ? 1 : 0;
    }
    // The middle of him, standing or on the ground.
    const tall = Math.max(1, top);
    const v = chest
      .clone()
      .setY(Math.min(chest.y, tall * 0.5))
      .applyMatrix4(camera.matrixWorldInverse);
    const z = Math.max(1, -v.z);
    const yard = this.wide.y / (2 * Math.tan((camera.fov * Math.PI) / 360)) / z;
    v.applyMatrix4(camera.projectionMatrix);
    this.see.uSee.value.set(
      (v.x * 0.5 + 0.5) * this.wide.x,
      (v.y * 0.5 + 0.5) * this.wide.y,
      yard * 2.1,
      yard * (1.1 + tall * 0.45),
    );
    // (The man he is wrestling with is as near as he is, and stays solid.)
    k.x = z - 0.55;
  }

  /** The runner's feet: a small puff every few strides, bigger the faster he goes. */
  runner(x: number, y: number, speed: number, dt: number) {
    this.turf += dt * speed;
    if (this.turf < 2.7) return;
    this.turf = 0;
    if (speed > 4.5) this.party.dust(this.now, x - HALF, -y, 1, 0.5 + speed * 0.05, 1);
  }

  /** Light for the men on the field: a warm key, cool shade, and a strong bright edge from past the play. */
  shine(l: Lights, scene: THREE.Scene, flash: number, color: THREE.Color) {
    l.sun.color.setHex(0xfff0d4);
    l.sun.intensity = 3.5;
    l.hemi.color.setHex(0x9fb4ff).lerp(color, flash * 0.5);
    l.hemi.groundColor.setHex(0x3c6a5a);
    l.hemi.intensity = 1.25 + flash * 0.9;
    l.rim.color.setHex(0xbcd4ff);
    l.rim.intensity = 4.2;
    scene.environmentIntensity = 0.36;
    this.uFlash.copy(color).multiplyScalar(flash * flash * 0.55);
  }

  private tick(clock: number, hype: number) {
    const dt = Math.max(0, Math.min(0.1, clock - this.now));
    // (A stage that starts its clock again has nothing left in the air.)
    this.now = clock;
    this.hype = hype;
    this.shared.uTime.value = clock;
    this.shared.uHype.value = hype;
    const u = this.leds.uniforms as Record<string, { value: number }>;
    const left = this.until - clock;
    u["uParty"]!.value = left > 0 ? Math.min(1, (4.5 - left) * 5) * Math.min(1, left * 3) : 0;
    // The wave: one lap every half minute or so, and one after a score.
    if (clock > this.waveAt + 9) this.waveAt = clock + 22;
    this.crowd.tick(clock > this.waveAt ? (clock - this.waveAt) / 9 : -1);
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
    this.sweep(clock, hype);
  }

  /** The searchlights: slow and faint between plays, fast and bright on a big one. */
  private sweep(clock: number, hype: number) {
    const n = TOWERS.length;
    const { tip, dir, col } = this.beamRows;
    const t = this.teams;
    if (this.beams.visible) {
      for (let i = 0; i < 4; i++) {
        const [sx, sz] = [i % 2 ? 1 : -1, i < 2 ? -1 : 1];
        const a = clock * (0.35 + hype * 1.3) + i * 1.7;
        tip.set([sx * 60, RIM_Y + 4, -50 + sz * 62, 150], (n + i) * 4);
        dir.set(
          [Math.sin(a) * 0.55 - sx * 0.25, 1, Math.cos(a * 0.8) * 0.5 - sz * 0.15, 13],
          (n + i) * 4,
        );
        const c = i % 2 && t ? t.home : WHITE;
        col.set(
          [c.r * 0.7 + 0.3, c.g * 0.7 + 0.3, c.b * 0.7 + 0.3, 0.16 + hype * 0.3],
          (n + i) * 4,
        );
      }
      for (let i = 0; i < n; i++) col[i * 4 + 3] = 0.13 + hype * 0.12;
      for (const k of ["iTip", "iDir", "iCol"])
        (this.beams.geometry.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    }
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

  /** What this phone can carry (pace.ts): beams go first, then the short grass, then half of the upper deck. */
  level(n: number, high: number, wide = high) {
    this.wide.set(wide, high);
    this.see.uSeeK.value.z = n < 3 ? 1 : 0;
    this.lvl = n;
    this.high.value = high * 0.62;
    this.beams.visible = n < 2;
    this.ground.uniforms["uTufts"]!.value = n < 3 ? 1 : 0;
    this.crowd.fill(n < 3);
  }

  private dispose() {
    this.crowd.dispose();
    this.bench.dispose();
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
