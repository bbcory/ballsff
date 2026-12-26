/**
 * Park · fields — football's places, as ROUGHS (Dec 25, 2026): three fields to choose a direction from, not finished
 * work. A field stands where the arcade stadium does: it IS today's arena (arcade-stadium.ts) with the stands taken
 * out of sight, the grass repainted, and its own surroundings put round the same field, so today's football is played
 * on it untouched and nothing shared is changed. When a direction is chosen each field becomes its own file, loaded
 * only when it is picked, and stops paying for a stadium it doesn't show (docs/park-courts.md).
 *
 * Football's world is in yards; everything here is built in feet, as the courts are, inside a group a third the size.
 * In those feet the sidelines are x = ±60, the goal lines z = 0 and z = -300, the end lines z = 30 and z = -330.
 */
import * as THREE from "three";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { make as lotMake } from "./lot";
import {
  at,
  Baker,
  chunk,
  col,
  cones,
  dots,
  dress,
  Mass,
  mixed,
  People,
  roll,
  sky,
  solid,
  TAU,
  type Keep,
  type Person,
} from "../courts/kit";

export type FieldId = "lot" | "sand" | "roof";
/** `hour` = which of the arena's hours lights the players there (arcade-hours.ts). */
export const FIELDS: Record<FieldId, { name: string; line: string; hour: string }> = {
  lot: {
    name: "The Lot",
    line: "A marked-out car park at night between two rows of shops, under four floodlights.",
    hour: "night",
  },
  sand: {
    name: "The Sand",
    line: "A field raked into the beach, the sea down one side, huts and palms down the other.",
    hour: "golden",
  },
  roof: {
    name: "The Roof",
    line: "Turf laid on top of a tower at dusk, the city standing all round it.",
    hour: "dusk",
  },
};

/** The field a place is built round, in yards: between the goal lines, and across. */
export interface FieldSize {
  len: number;
  wid: number;
}
/** The pieces of a place that are part of the game and can be left out (the Lot: its fence, its two cars). */
export interface FieldPieces {
  fence?: boolean;
  cars?: boolean;
}
/** What a finished place hands back: how it is told things. A rough hands back nothing. */
export interface FieldPlace {
  people?: People;
  /** It has laid its own ground: the arena's is put out of sight with the stands. */
  ownGround?: boolean;
  setKit?(kit: Kit): void;
  celebrate?(text: string, color: string): void;
  /** `at` = where on the field it happened, in the place's own feet (across, along). */
  event?(ev: string, at?: [number, number]): void;
  /** The score, and the down and yards to go (0 = between downs). */
  score?(home: number, away: number, down: number, toGo: number): void;
  /** What a hit throws up off this ground, as a color (the stadium's is grass). */
  dust?: number;
  tick?(clock: number, hype: number): void;
  noAir?(): void;
  thin?(part: number): void;
}
interface Look {
  /** The field's two tones, and what lies round it (for a place that keeps the arena's ground). */
  grassA: string;
  grassB: string;
  walk: string;
  fog: [string, number, number];
  make(
    g: THREE.Group,
    keep: Keep,
    t: { value: number },
    size: FieldSize,
    lite: boolean,
    pieces: FieldPieces,
  ): FieldPlace | void;
}

type Box = (
  m: Mass,
  w: number,
  h: number,
  d: number,
  c: THREE.Color,
  x: number,
  y: number,
  z: number,
  o?: { r?: number; rx?: number; ry?: number; glow?: boolean },
) => void;
const boxer =
  (bk: Baker): Box =>
  (m, w, h, d, c, x, y, z, o = {}) =>
    void m.add(
      chunk(w, h, d, o.r ?? 0.2),
      o.glow ? c : bk.lit(c),
      at(x, y, z, o.rx ?? 0, o.ry ?? 0),
    );
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A flat piece of ground. */
const floor = (
  m: Mass,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  c: THREE.Color,
  c2 = c,
) => void m.quad(V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1), c, c2);

/** People down both sidelines, facing the field. `rows` = how far out each row is and how high its feet are. */
function sideline(
  rows: { x: number; y: number; pose: 0 | 1 | 2; ground?: boolean; step: number; near: number }[],
  team: THREE.Color,
  beach: boolean,
  seed: number,
): Person[] {
  const rnd = roll(seed);
  const all: Person[] = [];
  for (const s of [-1, 1])
    for (const r of rows)
      for (let z = 26, i = 0; z > -326; z -= r.step, i++) {
        if (rnd() < 0.14) continue;
        const [shirt, legs] = dress(rnd, team, 0.15, beach ? 0.9 : 0.85, beach);
        all.push({
          x: s * r.x + (rnd() - 0.5) * 0.8,
          y: r.y,
          z: z + (rnd() - 0.5) * 1.2,
          turn: -s * (Math.PI / 2) + (rnd() - 0.5) * 0.6,
          shirt,
          legs,
          k: 0.45 + rnd() * 0.55,
          pose: r.pose,
          size: 0.88 + rnd() * 0.24,
          far: i % r.near !== 0,
          ...(r.ground ? { ground: true } : {}),
        });
      }
  return all;
}

/** A palm: fat rings up a leaning trunk and a crown of drooping fronds. */
function palm(
  m: Mass,
  bk: Baker,
  rnd: () => number,
  x: number,
  z: number,
  tall: number,
  lean: number,
) {
  const trunk = col("#b98a58");
  for (let i = 0; i < 6; i++) {
    const u = i / 6;
    m.add(
      new THREE.CylinderGeometry(0.62 - u * 0.2, 0.74 - u * 0.2, tall / 6 + 0.1, 7),
      bk.lit(i % 2 ? trunk : mixed(trunk, col("#7a5632"), 0.4)),
      at(x + lean * u * u * 5, tall * (u + 0.5 / 6), z, 0, 0, -lean * u * 0.5),
    );
  }
  const [cx, cy] = [x + lean * 5, tall];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rnd();
    const len = 9 + rnd() * 3;
    for (let s = 0; s < 3; s++) {
      const [r0, r1] = [(s / 3) * len, ((s + 1) / 3) * len];
      const drop = (r: number) => 1.6 - (r / len) ** 2 * 6;
      const p = (r: number, side: number) =>
        V(
          cx + Math.cos(a) * r - Math.sin(a) * side,
          cy + drop(r),
          z + Math.sin(a) * r + Math.cos(a) * side,
        );
      const wide = (r: number) => 1.5 * Math.sin(Math.min(1, r / len + 0.12) * Math.PI);
      const green = bk.at(col(i % 2 ? "#2f9a3c" : "#49b848"), cx, cy, z, 0, 1, 0);
      m.quad(
        p(r0, -wide(r0)),
        p(r0, wide(r0)),
        p(r1, wide(r1)),
        p(r1, -wide(r1)),
        green,
        green.clone().multiplyScalar(0.8),
      );
    }
  }
}

// ── the Sand ────────────────────────────────────────────────────────────────

const DAY_HAZE = col("#cfe6f4");
function sand(g: THREE.Group, keep: Keep, t: { value: number }) {
  const bk = new Baker({
    shade: col("#6a7f9c"),
    top: col("#3c4a5a"),
    sun: { from: [-26, 62, 30], c: col("#fff0d4").multiplyScalar(0.9) },
    haze: DAY_HAZE,
    thick: 0.0011,
    clear: 420,
    mid: [0, -150],
  });
  const box = boxer(bk);
  const m = new Mass();
  const rnd = roll(29);
  const white = col("#f6f4ee");
  const coral = col("#ff6b4a");
  const SAND = col("#ecd9a8");
  // Beach all round; the sea down the left, darker where the sand is wet, with a line of foam; dunes down the right.
  floor(m, -160, 700, 1400, -1900, -0.3, SAND, mixed(SAND, DAY_HAZE, 0.3));
  floor(m, -196, 700, -160, -1900, -0.28, col("#c9b384"));
  floor(m, -4000, 700, -190, -1900, -0.26, col("#35b6c8"), col("#1b78c4"));
  for (let z = 640; z > -1800; z -= 46)
    floor(m, -203 - (rnd() - 0.5) * 8, z, -190 - rnd() * 5, z - 40, -0.2, white);
  for (let i = 0; i < 16; i++)
    m.add(
      new THREE.SphereGeometry(1, 10, 6).scale(70 + rnd() * 60, 16 + rnd() * 16, 90 + rnd() * 60),
      bk.lit(mixed(SAND, col("#d9c088"), rnd() * 0.6)),
      at(250 + rnd() * 240, -4, 160 - i * 54),
    );
  // Huts in a row on legs, each its own color, and palms between them and the field; a few palms by the water.
  const paints = ["#ff6b4a", "#2fb7b4", "#ffc23a", "#f6f4ee", "#5aa0ff", "#ff9ad0"];
  for (let i = 0; i < 9; i++) {
    const z = 30 - i * 44;
    const c = col(paints[i % 6]!);
    for (const [dx, dz] of [
      [-5, -5],
      [5, -5],
      [-5, 5],
      [5, 5],
    ] as const)
      box(m, 0.7, 5, 0.7, col("#8a6a4a"), 150 + dx, 2.5, z + dz);
    box(m, 14, 10, 14, c, 150, 10, z, { r: 0.4 });
    m.add(
      new THREE.ConeGeometry(11.4, 6, 4).rotateY(Math.PI / 4),
      bk.lit(i % 2 ? white : mixed(c, white, 0.5)),
      at(150, 18, z),
    );
    box(m, 0.3, 6, 4.4, col("#3d5a6c"), 142.9, 9, z);
  }
  for (const [x, z, h, l] of [
    [118, 4, 26, -0.4],
    [112, -92, 22, 0.3],
    [122, -176, 28, -0.3],
    [114, -268, 24, 0.4],
    [-112, -40, 24, 0.5],
    [-118, -214, 27, -0.4],
    [96, -372, 25, 0.2],
    [-70, -388, 22, -0.3],
  ] as const)
    palm(m, bk, rnd, x, z, h, l);
  // Sunshades down both sides with a lounger each, towels between.
  for (const s of [-1, 1])
    for (let z = 8, i = 0; z > -320; z -= 37, i++) {
      const ux = s * (94 + (i % 2) * 7);
      box(m, 0.3, 8, 0.3, white, ux, 4, z);
      const c2 = col(paints[(i + (s > 0 ? 1 : 3)) % 6]!);
      m.add(
        new THREE.ConeGeometry(5.6, 2, 10, 1, true),
        (p, n, out) =>
          bk.lit(
            Math.floor(((Math.atan2(p.x - ux, p.z - z) + Math.PI) / TAU) * 10) % 2 ? c2 : white,
          )(p, n, out),
        at(ux, 8.5, z),
      );
      box(m, 2.4, 0.5, 6.4, col("#d9b888"), ux + s * 2, 0.9, z + 3, { r: 0.2 });
      box(m, 7, 0.1, 3.4, col(paints[(i + 2) % 6]!), s * 80, 0.06, z - 17, { r: 0.03 });
    }
  // A lifeguard's chair past the far end, a pier out into the water, sails.
  for (const [dx, dz] of [
    [-4, -4],
    [4, -4],
    [-4, 4],
    [4, 4],
  ] as const)
    box(m, 0.8, 16, 0.8, white, -40 + dx, 8, -384 + dz);
  box(m, 11, 1, 11, white, -40, 16.4, -384, { r: 0.2 });
  box(m, 11, 8, 9, coral, -40, 21, -385, { r: 0.4 });
  box(m, 16, 2.4, 300, col("#b88d5c"), -330, 2, -300);
  for (let d = 0; d < 300; d += 30)
    for (const dx of [-7, 7]) box(m, 1.6, 12, 1.6, col("#7a5a3a"), -330 + dx, -3, -160 - d);
  for (const [x, z, s] of [
    [-520, -120, 1],
    [-800, -420, 1.4],
    [-460, -700, 1.2],
    [-1100, 60, 1.6],
  ] as const) {
    m.add(
      new THREE.SphereGeometry(1, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2).scale(4, 4 * s, 22 * s),
      bk.lit(white),
      at(x, 3 * s, z),
    );
    const p = (dz: number, y: number) => V(x, y * s, z + dz * s);
    m.quad(p(-1, 6), p(-22, 7), p(-1, 62), p(-1, 62), bk.at(white, x, 30, z, 1, 0.3, 0));
    m.quad(p(2, 6), p(19, 7), p(2, 48), p(2, 48), bk.at(coral, x, 30, z, 1, 0.3, 0));
  }
  // Across the bay: hills.
  for (let i = -5; i <= 5; i++)
    m.add(
      new THREE.SphereGeometry(1, 10, 6).scale(
        520 + ((i * 31 + 99) % 200),
        110 + ((i * 17 + 50) % 90),
        200,
      ),
      bk.lit(col("#5fae6a")),
      at(i * 480 + ((i * 53) % 120), -12, -3600),
    );
  g.add(solid(m, keep));
  const people = new People(
    sideline(
      [
        { x: 74, y: 0.06, pose: 1, ground: true, step: 4.4, near: 2 },
        { x: 84, y: 0, pose: 0, step: 4.2, near: 4 },
        { x: 100, y: 0, pose: 0, step: 7, near: 99 },
      ],
      coral,
      true,
      9,
    ),
    {
      key: new THREE.Vector4(...new THREE.Vector3(-26, 62, 30).normalize().toArray(), 0),
      keyC: col("#fff0d8").multiplyScalar(0.95),
      reach: 1,
      shade: col("#6a7fa8").multiplyScalar(1.05),
      rim: col("#d8ecff").multiplyScalar(0.18),
      haze: DAY_HAZE,
      thick: 0.004,
      fade: [3.5, 10],
      mid: [0, 0, 130],
    },
    keep,
    9,
    false,
    true,
  );
  g.add(people.group);
  crowds.set(g, people);
  g.add(
    sky(
      {
        low: col("#e6f3fb"),
        mid: col("#8fd0f8"),
        high: col("#2580e0"),
        orb: [-0.26, 0.62, 0.3],
        orbC: col("#fff4d0").multiplyScalar(1.6),
        orbSize: 0.0009,
        stars: 0,
      },
      keep,
    ),
  );
  void t;
}

// ── the Roof ────────────────────────────────────────────────────────────────

const DUSK_HAZE = col("#8a4f78");
function roof(g: THREE.Group, keep: Keep, t: { value: number }) {
  const bk = new Baker({
    shade: col("#2a2046"),
    top: col("#4a3560"),
    sun: { from: [0.1, 0.16, -1], c: col("#ff9a4a").multiplyScalar(1.1) },
    haze: DUSK_HAZE,
    thick: 0.0009,
    clear: 500,
    mid: [0, -150],
  });
  const box = boxer(bk);
  const hard = new Mass();
  const lamp = new Mass();
  const rnd = roll(41);
  const concrete = col("#8a8f9c");
  const steel = col("#4a5068");
  // The parapet round the roof's edge, with a lit strip on its inside.
  const [X, Z0, Z1] = [186, 144, -444];
  for (const s of [-1, 1]) {
    box(hard, 3, 5, Z0 - Z1, concrete, s * X, 2.5, (Z0 + Z1) / 2);
    box(lamp, 0.3, 0.5, Z0 - Z1, col("#ffd28a"), s * (X - 1.7), 4.2, (Z0 + Z1) / 2, { glow: true });
  }
  for (const z of [Z0, Z1]) {
    box(hard, X * 2, 5, 3, concrete, 0, 2.5, z);
    box(lamp, X * 2, 0.5, 0.3, col("#ffd28a"), 0, 4.2, z - Math.sign(z) * 1.7, { glow: true });
  }
  // Seats on scaffold down both sides: three steps of plank.
  for (const s of [-1, 1])
    for (let r = 0; r < 3; r++) {
      box(hard, 4.6, 0.4, 350, col("#a8703a"), s * (80 + r * 6), 1.5 + r * 3.4, -150);
      for (let z = 20; z > -330; z -= 25)
        box(hard, 0.3, 1.6 + r * 3.4, 0.3, steel, s * (82 + r * 6), (1.6 + r * 3.4) / 2, z);
    }
  // What a roof has: plant in grey boxes, two water tanks on legs, the stair head with its door lit, a landing pad.
  for (const [x, z, w, h] of [
    [-140, -40, 26, 12],
    [-150, -110, 18, 9],
    [142, -250, 30, 13],
    [150, -320, 16, 8],
    [-136, -380, 22, 10],
  ] as const) {
    box(hard, w, h, w * 0.8, col("#6a7080"), x, h / 2, z, { r: 0.5 });
    box(hard, w * 0.5, 1.2, w * 0.5, steel, x, h + 0.6, z, { r: 0.3 });
  }
  for (const [x, z] of [
    [146, -70],
    [-148, -250],
  ] as const) {
    for (const [dx, dz] of [
      [-6, -6],
      [6, -6],
      [-6, 6],
      [6, 6],
    ] as const)
      box(hard, 0.9, 14, 0.9, steel, x + dx, 7, z + dz);
    hard.add(new THREE.CylinderGeometry(10, 10, 16, 12), bk.lit(col("#7a4f3a")), at(x, 22, z));
    hard.add(new THREE.ConeGeometry(11.4, 6, 12), bk.lit(col("#4a3040")), at(x, 33, z));
  }
  box(hard, 22, 14, 18, concrete, 140, 7, 60, { r: 0.4 });
  box(lamp, 0.3, 9, 6, col("#ffe2a8"), 128.8, 5, 60, { glow: true });
  hard.add(
    new THREE.CylinderGeometry(34, 34, 0.5, 28),
    bk.lit(col("#3a4050")),
    at(-130, 0.3, -180),
  );
  hard.add(
    new THREE.TorusGeometry(30, 0.9, 5, 36).rotateX(Math.PI / 2),
    col("#ffc23a"),
    at(-130, 0.7, -180),
  );
  // The city: towers all round, their feet far below, a few taller than the roof; lit windows on the faces that look in.
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU + rnd() * 0.08;
    const far = 330 + rnd() * 900 + (i % 3) * 200;
    const [x, z] = [Math.sin(a) * far, -150 + Math.cos(a) * far * 1.25];
    // (The sun goes down behind the far end: nothing tall stands in front of it.)
    const low = Math.abs(x) < 260 && z < -500;
    const top = low ? -60 - rnd() * 120 : -110 + rnd() * rnd() * 520;
    const w = 60 + rnd() * 70;
    const c = mixed(
      col(["#2a2550", "#3a2f5a", "#22304e", "#40304a"][i % 4]!),
      DUSK_HAZE,
      Math.min(0.6, far / 2600),
    );
    hard.add(chunk(w, 900, w, 1), bk.lit(c, 0.9), at(x, top - 450, z));
    if (rnd() < 0.3) box(hard, 2, 40, 2, steel, x, top + 20, z);
    const [nx, nz] = [-Math.sin(a), -Math.cos(a)];
    for (let f = 0; f < 7; f++)
      for (let k = -2; k <= 2; k++)
        if (rnd() < 0.42)
          lamp.add(
            new THREE.PlaneGeometry(w * 0.13, 7),
            col(rnd() < 0.75 ? "#ffc878" : "#9fd0ff").multiplyScalar(0.55),
            at(
              x + nx * (w / 2 + 0.6) + nz * k * w * 0.17,
              top - 14 - f * 22,
              z + nz * (w / 2 + 0.6) - nx * k * w * 0.17,
              0,
              Math.atan2(nx, nz),
            ),
          );
  }
  g.add(solid(hard, keep));
  const glow = solid(lamp, keep);
  (glow.material as THREE.MeshBasicMaterial).color.setScalar(1.7);
  g.add(glow);
  // Two lights standing up into the dusk from the far corners, and bulbs on wires over the seats.
  g.add(
    cones(
      [-1, 1].map((s) => ({
        from: [s * 176, 6, -436] as [number, number, number],
        to: [s * 60, 900, -900] as [number, number, number],
        r0: 3,
        r1: 70,
        c: col("#ffd9a0"),
      })),
      keep,
      t,
      0.2,
    ),
  );
  const bulbs: Parameters<typeof dots>[0] = [];
  for (const s of [-1, 1])
    for (let z = 20; z > -330; z -= 6.5)
      bulbs.push({
        at: [s * 99, 17 - Math.sin((((20 - z) % 50) / 50) * Math.PI) * 3, z],
        size: 2.4,
        kind: 2,
        c: col(Math.round(z / 6.5) % 3 ? "#ffd9a0" : "#ff7a5c").multiplyScalar(0.9),
      });
  g.add(dots(bulbs, keep, t));
  const people = new People(
    sideline(
      [
        { x: 80, y: 0.1, pose: 1, step: 3.6, near: 2 },
        { x: 86, y: 3.5, pose: 1, step: 3.6, near: 99 },
        { x: 92, y: 6.9, pose: 1, step: 3.6, near: 99 },
      ],
      col("#ff7a5c"),
      false,
      13,
    ),
    {
      key: new THREE.Vector4(0, 14, -4, 1),
      keyC: col("#ffe0c0").multiplyScalar(1.5),
      reach: 34,
      shade: col("#3a2a50"),
      rim: col("#ff9a4a").multiplyScalar(0.45),
      haze: DUSK_HAZE,
      thick: 0.006,
      fade: [3.5, 10],
      mid: [0, 0, 70],
    },
    keep,
    13,
  );
  g.add(people.group);
  crowds.set(g, people);
  g.add(
    sky(
      {
        low: col("#ff9a52"),
        mid: col("#b84a72"),
        high: col("#241f58"),
        orb: [0.08, 0.07, -1],
        orbC: col("#ffd08a").multiplyScalar(1.5),
        orbSize: 0.004,
        stars: 0.35,
      },
      keep,
    ),
  );
}

export const LOOKS: Record<FieldId, Look> = {
  lot: {
    grassA: "#2c2f48",
    grassB: "#272a42",
    walk: "#1c1d34",
    fog: ["#191338", 160, 620],
    make: lotMake,
  },
  sand: {
    grassA: "#ecd9a8",
    grassB: "#e4cf9a",
    walk: "#ecd9a8",
    fog: ["#cfe6f4", 320, 1500],
    make: (g, keep, t) => sand(g, keep, t),
  },
  roof: {
    grassA: "#4f9a48",
    grassB: "#3f8a3e",
    walk: "#8a8f9c",
    fog: ["#8a4f78", 260, 1300],
    make: (g, keep, t) => roof(g, keep, t),
  },
};
/** A rough's people, so the arena can move them. */
const crowds = new WeakMap<THREE.Group, People>();

/** What of today's arena a field leans on (all of it is there; only this much is named). */
interface ArenaLike {
  stadium: {
    group: THREE.Group;
    setKit(kit: Kit): void;
    tick(clock: number, hype: number): void;
    celebrate(text: string, color: string): void;
  };
  over: THREE.Group;
  rings: { group: THREE.Object3D };
  sparks: {
    emit(x: number, y: number, z: number, ...rest: unknown[]): void;
    burst(x: number, y: number, z: number, ...rest: unknown[]): void;
  };
  shine(l: unknown, scene: THREE.Scene, flash: number, color: THREE.Color): void;
  event(ev: string, sim: unknown): void;
  level(n: number, high: number, wide?: number): void;
}

/**
 * Today's arena as a Park field. `Base` is arcade-stadium.ts's `Arena`; what comes back is made and called the same
 * way. `size` = the field the place is built round (today's game plays on 100 by 40 yards whatever is asked for here:
 * a shorter one is for looking at the place as Park football will have it).
 */
export function fieldArena<T extends new () => object>(
  Base: T,
  id: FieldId,
  size: FieldSize = { len: 100, wid: 40 },
  lite = false,
  pieces: FieldPieces = {},
): T {
  const look = LOOKS[id];
  const B = Base as unknown as new () => ArenaLike;
  class ParkField extends B {
    private parkT = { value: 0 };
    private parkFog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]);
    private park = new THREE.Group();
    private place: FieldPlace;
    private trash: { dispose(): void }[] = [];
    constructor() {
      super();
      const me = this as unknown as {
        ground: THREE.ShaderMaterial;
        party?: { group: THREE.Object3D };
      };
      const ground = me.ground;
      const sg = this.stadium.group;
      this.park.scale.setScalar(1 / 3);
      const place = (this.place =
        look.make(this.park, (o) => (this.trash.push(o), o), this.parkT, size, lite, pieces) ?? {});
      // The stands, the boards, the sky and the posts go out of sight. The field itself stays, in the place's own
      // paint, unless the place has laid its own ground.
      const strip = () => {
        sg.traverse((o) => {
          const m = o as THREE.Mesh;
          const draws = m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine;
          if (!draws || (m.material === ground && !place.ownGround)) return;
          let p: THREE.Object3D | null = o;
          while (p && p !== this.park) p = p.parent;
          if (!p) o.visible = false;
        });
        const u = ground.uniforms;
        (u["uGrassA"]!.value as THREE.Color).set(look.grassA);
        (u["uGrassB"]!.value as THREE.Color).set(look.grassB);
        (u["uWalk"]!.value as THREE.Color).set(look.walk);
        u["uMow"]!.value = 0;
        u["uSnow"]!.value = 0;
        u["uWet"]!.value = 0;
      };
      const set = this.stadium.setKit.bind(this.stadium);
      this.stadium.setKit = (kit) => {
        set(kit);
        strip();
        place.setKit?.(kit);
      };
      const tick = this.stadium.tick.bind(this.stadium);
      this.stadium.tick = (clock, hype) => {
        tick(clock, hype);
        this.parkT.value = clock;
        if (place.tick) place.tick(clock, hype);
        else crowds.get(this.park)?.tick(clock, Math.min(1, hype), 0);
      };
      const cheer = this.stadium.celebrate.bind(this.stadium);
      this.stadium.celebrate = (text, color) => {
        cheer(text, color);
        place.celebrate?.(text, color);
      };
      for (const c of this.over.children)
        if (c !== this.rings.group && c !== me.party?.group) c.visible = false;
      // What a hit throws up is the place's own ground, not turf: no clods of grass, and its own color.
      const party = (me as unknown as { party?: { dust(...a: unknown[]): void } }).party;
      if (party && place.dust !== undefined) {
        const dust = party.dust.bind(party);
        party.dust = (now, x, z, count, size, _clods, way, _tint, high) =>
          dust(now, x, z, (count as number) + 4, size, 0, way ?? [0, 0], place.dust, high ?? 0);
      }
      // Sparks that belong to a stadium's upper deck (phones, fireworks) have nowhere to be here.
      const [emit, burst] = [
        this.sparks.emit.bind(this.sparks),
        this.sparks.burst.bind(this.sparks),
      ];
      this.sparks.emit = (x, y, z, ...r) => void (y < 9 && emit(x, y, z, ...r));
      this.sparks.burst = (x, y, z, ...r) => void (y < 9 && burst(x, y, z, ...r));
      sg.add(this.park);
      strip();
    }
    override shine(l: unknown, scene: THREE.Scene, flash: number, color: THREE.Color) {
      super.shine(l, scene, flash, color);
      scene.fog = this.parkFog;
    }
    override event(ev: string, sim: unknown) {
      super.event(ev, sim);
      // (Where the ball is, in the place's feet: the field's own x from its middle, and yards down from the near goal line.)
      const s = sim as { ball?: { x: number; y: number }; o?: { los: number } } | null;
      this.place.event?.(
        ev,
        s?.ball && s.o ? [(s.ball.x - 20) * 3, -(s.ball.y + s.o.los) * 3] : undefined,
      );
    }
    /** The score and the down, for the place's board (stage3d.ts passes it on; the stadium has no such call). */
    setScore(home: number, away: number, down = 0, toGo = 0) {
      this.place.score?.(home, away, down, toGo);
    }
    /** A phone that can't keep up: what is in the air goes first, then half the people. */
    override level(n: number, high: number, wide?: number) {
      super.level(n, high, wide);
      if (n >= 2) this.place.noAir?.();
      if (n >= 3) this.place.thin?.(0.55);
    }
  }
  return ParkField as unknown as T;
}
