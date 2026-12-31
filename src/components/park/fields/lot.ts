/**
 * Park · fields — the Lot: football on a marked-out car park at night. Blacktop with the parking bays still showing
 * through the yard lines, warm pools under six floodlights and wet between them, people right at the ropes and sitting
 * on the cars behind, a row of lit shops down each side, a road on legs across the far end and a yard with a food
 * truck behind the near one. The squad's name is sprayed in both end zones.
 *
 * Built from two numbers, the field's length between the goal lines and its width in yards, so it stands the same
 * round a short Park field as round today's hundred yards. In feet, as the courts are: sidelines x = ±wid·1.5, goal
 * lines z = 0 and z = -len·3, end lines 30 feet past each. Scenery only: it is told what happened and reads nothing.
 */
import * as THREE from "three";
import { glassOnly, repainted } from "@/components/rebuild/glass";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { coralSky } from "../../../../scripts/city/coral-sky";
import { palm } from "../courts/houses";
import { Board } from "../courts/board";
import { Sheet } from "../courts/kit";
import {
  at,
  Baker,
  canvas,
  chunk,
  col,
  cones,
  dots,
  Mass,
  mixed,
  People,
  roll,
  leaveOut,
  solid,
  star,
  TAU,
  word,
  type Keep,
  type Lamp,
  type Person,
} from "../courts/kit";
import type { FieldPieces, FieldPlace, FieldSize } from "./field-scene";
import { type House, houses } from "./lot-houses";
import { byDay, six } from "./six";

const NIGHT_HAZE = col("#2a1f52");
/** By day: the low sun (the players' shadows fall the same way), what far things fade into. */
const SUN: [number, number, number] = [-47, 32, 17];
const DAY_HAZE = col("#b4c6dc");
const EZ = 30;
/** How far past the sidelines and the end lines the painted blacktop goes. */
const APRON = 66;

/** The blacktop: slabs, bays, stains, cracks, the field sprayed over it, puddles in its see-through. */
function paint(size: FieldSize, kit: Kit | null, lite: boolean): HTMLCanvasElement {
  const [L, W] = [size.len * 3, size.wid * 3];
  const [X0, Z1] = [-W / 2 - APRON, -L - EZ - APRON];
  const long = L + 2 * EZ + 2 * APRON;
  const PX = Math.max(2, Math.min(lite ? 3 : 6, Math.floor((lite ? 1024 : 2048) / long)));
  const [cv, c] = canvas((W + 2 * APRON) * PX, long * PX);
  const px = (x: number) => (x - X0) * PX;
  const pz = (z: number) => (z - Z1) * PX;
  const box = (x0: number, z0: number, x1: number, z1: number) =>
    c.fillRect(
      px(Math.min(x0, x1)),
      pz(Math.min(z0, z1)),
      Math.abs(x1 - x0) * PX,
      Math.abs(z1 - z0) * PX,
    );
  const rnd = roll(71);
  const H = W / 2;
  // Blacktop: warm dark grey, in a few big slabs laid at different times.
  c.fillStyle = "#3b3f4c";
  c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = rnd() < 0.5 ? "rgba(150,150,170,0.07)" : "rgba(0,0,8,0.16)";
    const [x, z] = [X0 + rnd() * (W + 2 * APRON), Z1 + rnd() * long];
    box(x, z, x + 40 + rnd() * 90, z + 50 + rnd() * 120);
  }
  // The car park it is on weekdays: two rows of bays down its length, faded, and arrows up the lane between.
  c.strokeStyle = "rgba(226,214,160,0.3)";
  c.lineWidth = 0.42 * PX;
  for (const s of [-1, 1]) {
    const [a, b] = [s * H * 0.16, s * H * 0.78];
    c.beginPath();
    for (let z = 20; z > -L - 20; z -= 9) {
      c.moveTo(px(a), pz(z));
      c.lineTo(px(b), pz(z));
    }
    c.moveTo(px(b), pz(20));
    c.lineTo(px(b), pz(-L - 20));
    c.stroke();
  }
  c.fillStyle = "rgba(226,214,160,0.26)";
  for (let z = -18; z > -L + 10; z -= 54) {
    c.beginPath();
    c.moveTo(px(0), pz(z - 9));
    c.lineTo(px(3), pz(z - 3));
    c.lineTo(px(1), pz(z - 3));
    c.lineTo(px(1), pz(z + 5));
    c.lineTo(px(-1), pz(z + 5));
    c.lineTo(px(-1), pz(z - 3));
    c.lineTo(px(-3), pz(z - 3));
    c.fill();
  }
  // Oil under where engines stand, and tar poured along old cracks.
  for (let i = 0; i < 26; i++) {
    const [x, z, r] = [
      (rnd() < 0.5 ? -1 : 1) * H * (0.2 + rnd() * 0.55),
      20 - rnd() * (L + 40),
      (2 + rnd() * 3) * PX,
    ];
    const g = c.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r);
    g.addColorStop(0, "rgba(6,6,12,0.42)");
    g.addColorStop(1, "rgba(6,6,12,0)");
    c.fillStyle = g;
    c.fillRect(px(x) - r, pz(z) - r, r * 2, r * 2);
  }
  c.lineCap = c.lineJoin = "round";
  for (let i = 0; i < 7; i++) {
    let [x, z, dir] = [X0 + rnd() * (W + 2 * APRON), Z1 + rnd() * long, rnd() * TAU];
    c.strokeStyle = "rgba(10,10,16,0.6)";
    c.lineWidth = (0.3 + rnd() * 0.3) * PX;
    c.beginPath();
    c.moveTo(px(x), pz(z));
    for (let d = 0; d < 40 + rnd() * 50; d += 5) {
      dir += (rnd() - 0.5) * 0.7;
      x += Math.cos(dir) * 5;
      z += Math.sin(dir) * 5;
      c.lineTo(px(x), pz(z));
    }
    c.stroke();
  }

  // The field, sprayed on: end zones in the two squads' colors with their names, fat lines, numbers every ten yards.
  // (The numbers stand the way the game camera looks, up the field, so they are read while playing.)
  const zone = (z0: number, ink: string, name: string, far: boolean) => {
    c.save();
    c.globalAlpha = 0.62;
    c.fillStyle = ink;
    box(-H, z0, H, z0 + EZ);
    c.globalAlpha = 0.12;
    c.fillStyle = "#ffffff";
    for (let x = -H; x < H; x += 12) {
      c.beginPath();
      c.moveTo(px(x), pz(z0 + EZ));
      c.lineTo(px(x + 6), pz(z0 + EZ));
      c.lineTo(px(x + 18), pz(z0));
      c.lineTo(px(x + 12), pz(z0));
      c.fill();
    }
    c.globalAlpha = 0.92;
    c.translate(px(0), pz(z0 + EZ / 2));
    if (!far) c.rotate(Math.PI);
    word(c, name.toUpperCase(), 0, 0, 15 * PX, "#f4f1e6", {
      max: (W - 16) * PX,
      out: "#16151c",
      outW: 0.14,
    });
    c.restore();
  };
  zone(-L - EZ, kit?.ez ?? "#8a2a3a", kit?.ezName ?? "Visitors", true);
  zone(0, kit?.own?.c ?? kit?.oc ?? "#2a4a8a", kit?.own?.name ?? "Home", false);
  // The field's own paint between the goal lines: deep blue in bands five yards wide, and a fat gold edge.
  for (let y = 0; y < size.len; y += 5) {
    // (Thin, so it reads as paint on blacktop and not as a blue floor.)
    c.globalAlpha = (y / 5) % 2 ? 0.44 : 0.3;
    c.fillStyle = "#1f6cae";
    box(-H, -y * 3, H, -(y + 5) * 3);
  }
  c.globalAlpha = 0.9;
  c.strokeStyle = "#e0a03a";
  c.lineWidth = 2.2 * PX;
  c.strokeRect(px(-H - 1.6), pz(-L - EZ - 1.6), (W + 3.2) * PX, (L + 2 * EZ + 3.2) * PX);
  c.globalAlpha = 1;
  c.strokeStyle = "#f4f1e6";
  c.fillStyle = "#f4f1e6";
  c.lineCap = "butt";
  c.lineWidth = 1 * PX;
  c.strokeRect(px(-H), pz(-L - EZ), W * PX, (L + 2 * EZ) * PX);
  for (let y = 0; y <= size.len; y += 5) {
    const z = -y * 3;
    c.globalAlpha = y % 10 === 0 || y === size.len ? 0.95 : 0.7;
    c.lineWidth = (y === 0 || y === size.len ? 1.3 : y % 10 === 0 ? 0.8 : 0.5) * PX;
    c.beginPath();
    c.moveTo(px(-H), pz(z));
    c.lineTo(px(H), pz(z));
    c.stroke();
  }
  c.globalAlpha = 0.85;
  for (let y = 1; y < size.len; y++)
    if (y % 5)
      for (const x of [-H + 1, -H * 0.3, H * 0.3 - 2, H - 3])
        box(x, -y * 3 - 0.25, x + 2, -y * 3 + 0.25);
  for (let y = 10; y < size.len; y += 10) {
    const n = String(Math.min(y, size.len - y));
    for (const s of [-1, 1]) {
      c.save();
      c.translate(px(s * H * 0.66), pz(-y * 3));
      word(c, n, 0, 0, 9 * PX, "#f4f1e6", { lean: 0 });
      c.restore();
    }
  }
  // Where posts would stand if the format has kicks: a painted square at the back of each end zone. (No posts yet.)
  c.globalAlpha = 0.5;
  c.lineWidth = 0.4 * PX;
  for (const z of [EZ - 2, -L - EZ + 2]) c.strokeRect(px(-2), pz(z) - 2 * PX, 4 * PX, 4 * PX);
  star(c, px(0), pz(-L / 2), 7 * PX, "rgba(244,241,230,0.5)");
  c.globalAlpha = 1;

  // Worn: tires and shoes have taken the paint off in flecks and scuffs, most where the plays are run.
  for (let i = 0; i < (lite ? 1800 : 6000); i++) {
    const x = -H - 2 + rnd() * (W + 4);
    const z = EZ + 2 - rnd() * (L + 2 * EZ + 4);
    c.fillStyle = `rgba(60,66,82,${0.2 + rnd() * 0.35})`;
    box(x, z, x + 0.25 + rnd() * 0.7, z + 0.2 + rnd() * 0.5);
  }
  c.strokeStyle = "rgba(20,20,24,0.16)";
  for (let i = 0; i < 40; i++) {
    const [x, z, r] = [(rnd() - 0.5) * W * 0.8, -rnd() * L, 3 + rnd() * 8];
    c.lineWidth = (0.4 + rnd() * 0.8) * PX;
    c.beginPath();
    c.arc(px(x), pz(z), r * PX, rnd() * TAU, rnd() * TAU);
    c.stroke();
  }

  // Rain earlier: everything a little wet, and puddles where the lot dips (the ground reads the see-through as wet).
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "rgba(0,0,0,0.06)";
  c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 9; i++) {
    const [x, z, r] = [X0 + rnd() * (W + 2 * APRON), Z1 + rnd() * long, 5 + rnd() * 9];
    c.beginPath();
    for (let k = 0; k <= 14; k++) {
      const a = (k / 14) * TAU;
      const rr = r * (0.7 + rnd() * 0.5) * PX;
      const [X, Z] = [px(x) + Math.cos(a) * rr * 1.5, pz(z) + Math.sin(a) * rr];
      if (k) c.lineTo(X, Z);
      else c.moveTo(X, Z);
    }
    c.closePath();
    c.filter = `blur(${0.6 * PX}px)`;
    c.fillStyle = "rgba(0,0,0,0.4)";
    c.fill();
    c.filter = "none";
  }
  c.globalCompositeOperation = "source-over";
  return cv;
}

/** The stones in the blacktop: grey noise that tiles, 0.5 = leave the color as it is. */
function grain(): HTMLCanvasElement {
  const [cv, c] = canvas(256, 256);
  const rnd = roll(5);
  c.fillStyle = "#808080";
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const [x, y, r] = [rnd() * 256, rnd() * 256, 0.8 + rnd() * rnd() * 3];
    const v = rnd() < 0.55 ? 40 + rnd() * 60 : 150 + rnd() * 90;
    c.fillStyle = `rgb(${v},${v},${v})`;
    // (Drawn again across the edges, so no seam shows.)
    for (const dx of [0, x < 4 ? 256 : x > 252 ? -256 : 0])
      for (const dy of [0, y < 4 ? 256 : y > 252 ? -256 : 0]) c.fillRect(x + dx, y + dy, r, r);
  }
  return cv;
}

const SHEET = [1024, 512] as const;
const shopUv = (i: number): [number, number, number, number] => {
  const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 192];
  return [
    (x + 2) / SHEET[0],
    1 - (y + 190) / SHEET[1],
    (x + 510) / SHEET[0],
    1 - (y + 2) / SHEET[1],
  ];
};
const wallUv: [number, number, number, number] = [
  2 / SHEET[0],
  1 - 510 / SHEET[1],
  1022 / SHEET[0],
  1 - 386 / SHEET[1],
];
const FRONTS: { name: string; ink: string; wall: string; awn: string; in: number }[] = [
  { name: "TIRES & BRAKES", ink: "#ffb52e", wall: "#3a2a36", awn: "#b23a48", in: 1 },
  { name: "NOODLES", ink: "#ff4fa8", wall: "#2c3350", awn: "#e0a03a", in: 2 },
  { name: "CORNER STORE", ink: "#3ff0e0", wall: "#40283c", awn: "#2f6f8a", in: 0 },
  { name: "KEYS CUT", ink: "#5dff7a", wall: "#2a2748", awn: "#3f7f6a", in: 3 },
];
/** Four shop fronts and the long wall behind the end lines, on one sheet. Every name is made up. */
function paintFronts(lite: boolean): HTMLCanvasElement {
  const k = lite ? 0.5 : 1;
  const [cv, c] = canvas(SHEET[0] * k, SHEET[1] * k);
  c.scale(k, k);
  const rnd = roll(23);
  const glow = (text: string, x: number, y: number, h: number, ink: string, max: number) => {
    c.save();
    c.shadowColor = ink;
    c.shadowBlur = h * 0.7;
    word(c, text, x, y, h, ink, { max, lean: 0.1 });
    word(c, text, x, y, h, ink, { max, lean: 0.1 });
    c.shadowBlur = 0;
    c.globalAlpha = 0.6;
    word(c, text, x, y, h * 0.96, "#ffffff", { max: max * 0.99, lean: 0.1 });
    c.restore();
  };
  FRONTS.forEach((sh, i) => {
    const [x0, y0] = [(i % 2) * 512, Math.floor(i / 2) * 192];
    c.fillStyle = sh.wall;
    c.fillRect(x0, y0, 512, 192);
    c.fillStyle = "#15122c";
    c.fillRect(x0 + 26, y0 + 6, 460, 52);
    glow(sh.name, x0 + 256, y0 + 33, 34, sh.ink, 420);
    const ag = c.createLinearGradient(0, y0 + 62, 0, y0 + 86);
    ag.addColorStop(0, sh.awn);
    ag.addColorStop(1, "#1a1626");
    c.fillStyle = ag;
    c.fillRect(x0 + 14, y0 + 62, 484, 22);
    const [wx, wy] = [x0 + 34, y0 + 92];
    const lit = c.createLinearGradient(0, wy, 0, wy + 88);
    lit.addColorStop(0, "#fff0c4");
    lit.addColorStop(1, "#f0a850");
    c.fillStyle = lit;
    c.fillRect(wx, wy, 318, 88);
    c.fillStyle = "rgba(60,26,40,0.62)";
    if (sh.in === 0)
      for (let r = 0; r < 3; r++)
        for (let j = 0; j < 12; j++)
          c.fillRect(wx + 8 + j * 26, wy + 12 + r * 26 + (rnd() < 0.5 ? 4 : 0), 18, 18);
    else if (sh.in === 1)
      for (let j = 0; j < 5; j++) {
        c.beginPath();
        c.arc(wx + 36 + j * 62, wy + 50, 26, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(255,240,200,0.7)";
        c.beginPath();
        c.arc(wx + 36 + j * 62, wy + 50, 11, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(60,26,40,0.62)";
      }
    else if (sh.in === 2) {
      c.fillRect(wx, wy + 62, 318, 26);
      for (let j = 0; j < 5; j++) {
        const x = wx + 30 + j * 62 + rnd() * 14;
        c.beginPath();
        c.ellipse(x, wy + 46, 13, 22, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.arc(x, wy + 18, 10, 0, TAU);
        c.fill();
      }
    } else
      for (let r = 0; r < 4; r++)
        for (let j = 0; j < 14; j++) c.fillRect(wx + 8 + j * 22, wy + 8 + r * 20, 4, 14);
    c.fillStyle = "rgba(20,14,44,0.9)";
    for (const x of [wx - 5, wx + 104, wx + 212, wx + 318]) c.fillRect(x, wy - 4, 6, 96);
    c.fillStyle = "#1b1838";
    c.fillRect(x0 + 380, y0 + 92, 96, 100);
    c.fillStyle = "#f6c878";
    c.fillRect(x0 + 392, y0 + 102, 72, 58);
  });
  // The wall: the lot's name from end to end in fat letters, arrows and shapes in loud paint over old brick.
  const [y0, h] = [386, 124];
  c.fillStyle = "#3a2c3a";
  c.fillRect(0, y0, 1024, h);
  const inks = ["#3ff0e0", "#ff4fa8", "#ffb52e", "#7d6bff", "#f2f0e6", "#5dff7a"];
  for (let i = 0; i < 26; i++) {
    c.fillStyle = inks[i % 6]!;
    c.globalAlpha = 0.8;
    c.beginPath();
    const x = (i * 41 + 13) % 1024;
    if (i % 3 === 0) c.arc(x, y0 + 20 + ((i * 37) % 84), 10 + (i % 4) * 5, 0, TAU);
    else if (i % 3 === 1) c.rect(x, y0 + 8 + ((i * 53) % 96), 46, 12);
    else {
      c.moveTo(x, y0 + 110);
      c.lineTo(x + 22, y0 + 60);
      c.lineTo(x + 44, y0 + 110);
    }
    c.fill();
  }
  c.globalAlpha = 1;
  for (const [text, x, ink] of [
    ["THE LOT", 190, "#ffb52e"],
    ["RUN IT BACK", 512, "#f2f0e6"],
    ["THE LOT", 834, "#3ff0e0"],
  ] as const)
    word(c, text, x, y0 + h / 2, 70, ink, {
      max: 300,
      out: "#120f33",
      outW: 0.24,
      drop: "#120f33",
    });
  return cv;
}

/**
 * Where the Lot's two playable pieces are, in the game's own yards (x across from the middle of the field, z from the
 * near goal line, going down the field as a negative number; sizes in yards). The rules can read these: the fence is in
 * play at both sidelines from end line to end line, and one car is parked in each half, by the fence on opposite sides.
 */
export function lotPieces(size: FieldSize) {
  const half = size.wid / 2;
  return {
    fence: { x: half + 0.5, from: 10, to: -size.len - 10, high: 4 },
    cars: [
      { x: -(half - 2.4), z: -size.len * 0.3, wide: 2.1, long: 5, high: 1.6 },
      { x: half - 2.4, z: -size.len * 0.7, wide: 2.1, long: 5, high: 1.6 },
    ],
  };
}

export function make(
  g: THREE.Group,
  keep: Keep,
  t: { value: number },
  size: FieldSize,
  lite: boolean,
  pieces: FieldPieces = {},
): FieldPlace {
  const [L, W] = [size.len * 3, size.wid * 3];
  const H = W / 2;
  /** Round 6: pools of light with cool night between them, neon on the ground, faces at the fence. Off: every number as it was. */
  const S = six();
  /** By day: the same shapes and pictures in the sun, with the left row of houses' shadow over part of the field. */
  const D = byDay();
  const where = lotPieces(size);
  const [fenceOn, carsOn] = [pieces.fence !== false, !!pieces.cars];
  /** The fence stands right at the sideline; the people have their fingers in it; the cars are nosed in behind them. */
  const FENCE = where.fence.x * 3;
  const FH = where.fence.high * 3;
  const [ROPE, CARS, WALK, SHOP] = [FENCE, H + 22, H + 38, H + 56];
  const [NEAR, FAR] = [EZ + 26, -L - EZ - 26];
  const floods: [number, number, number][] = [];
  for (const s of [-1, 1]) for (const z of [4, -L / 2, -L - 4]) floods.push([s * (H + 7), 21, z]);
  const lamps: Lamp[] = floods.map((f) => ({
    at: f,
    c: col("#ffe3b8").multiplyScalar(S ? 1.25 : 0.7),
    r: 34,
  }));
  for (const s of [-1, 1])
    for (let z = 40; z > -L - 70; z -= 60)
      lamps.push({ at: [s * (SHOP - 6), 7, z], c: col("#ffb060").multiplyScalar(S ? 0.85 : 0.4), r: 22 });
  const haze = D ? DAY_HAZE : NIGHT_HAZE.clone().multiplyScalar(0.5);
  /** How tall the house is that stands between the sun and a spot, less how high the light comes over there: above 0 = in its shadow. */
  const under = (p: { x: number; y: number; z: number }) => {
    const far = p.x + SHOP;
    if (far <= 0) return -1;
    const i = Math.round((NEAR + 40 - (p.z + far * (SUN[2] / -SUN[0]))) / 60);
    return 44 + ((((i * 7) % 4) + 4) % 4) * 15 - (p.y + far * (SUN[1] / -SUN[0]));
  };
  const night = new Baker({
    shade: col(S ? "#1b2042" : "#14121f"),
    top: col(S ? "#141a3a" : "#0d0c18"),
    lamps,
    haze,
    thick: 0.002,
    clear: 260,
    mid: [0, -L / 2],
  });
  const air0 = { shade: col("#66789f"), top: col("#5f7090"), haze, thick: 0.0016, clear: 240, mid: [0, -L / 2] as [number, number] };
  const [shady, sunny] = [new Baker(air0), new Baker({ ...air0, sun: { from: SUN, c: col("#ffbf6c").multiplyScalar(2.6) } })];
  const bk: Pick<Baker, "lit" | "at"> = !D
    ? night
    : {
        lit: (base, k = 1) => {
          const [a, b] = [sunny.lit(base, k), shady.lit(base, k)];
          return (p, n, out) => (under(p) > 0 ? b : a)(p, n, out);
        },
        at: (base, x, y, z, nx, ny, nz, k = 1) => (under({ x, y, z }) > 0 ? shady : sunny).at(base, x, y, z, nx, ny, nz, k),
      };
  /** A color that is another one by day (walls painted for the night are nearly black). */
  const by = (dark: string, light: string) => col(D ? light : dark);
  const box = (
    m: Mass,
    w: number,
    h: number,
    d: number,
    c: THREE.Color,
    x: number,
    y: number,
    z: number,
    o: { r?: number; glow?: boolean } = {},
  ) =>
    // (What only glows is a plain box: nobody sees its corners.)
    void m.add(
      o.glow ? new THREE.BoxGeometry(w, h, d) : chunk(w, h, d, o.r ?? 0.2),
      o.glow ? (D ? mixed(c, col("#38506a"), 0.8) : c) : bk.lit(c),
      at(x, y, z),
    );
  const hard = new Mass();
  const lamp = new Mass();
  const heads = new Mass();
  const rnd = roll(17);
  const steel = col("#59607e");
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ── the ground ──
  const u = {
    uLamp: { value: floods.map((f) => new THREE.Vector3(...f)) },
    uSize: { value: new THREE.Vector3(H, L, WALK) },
    uFire: { value: 0 },
    uDip: { value: 0 },
    uTd: { value: 0 },
    uT: t,
    /** Where the play is (across, along), and the blacktop's grain. */
    uPlay: { value: new THREE.Vector2(0, -20) },
    uGrain: { value: null as THREE.Texture | null },
  };
  const stones = keep(new THREE.CanvasTexture(grain()));
  stones.wrapS = stones.wrapT = THREE.RepeatWrapping;
  stones.anisotropy = lite ? 2 : 8;
  u.uGrain.value = stones;
  const tex = keep(glassOnly(new THREE.CanvasTexture(paint(size, null, lite))));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = lite ? 2 : 8;
  const gm = keep(new THREE.MeshLambertMaterial({ map: tex, fog: false }));
  gm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFl; varying vec3 vEye;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFl = position; vEye = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vFl; varying vec3 vEye; uniform vec3 uLamp[6]; uniform vec3 uSize; uniform float uFire; uniform float uDip; uniform float uTd; uniform float uT; uniform vec2 uPlay; uniform sampler2D uGrain;",
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          // The stones, at two sizes so no tile is seen to repeat.
          float stone = texture2D(uGrain, vFl.xz * 0.11).r + texture2D(uGrain, vFl.zx * 0.031 + 0.37).r - 1.0;
          vec3 paint = diffuseColor.rgb * clamp(1.0 + stone * ${S ? "0.95, 0.5, 1.6" : "0.62, 0.65, 1.4"});
          float wet = clamp((1.0 - diffuseColor.a) * 2.0, 0.0, 1.0);
          float sun = getShadowMask();
          vec3 v = normalize(vEye);
          // Six floodlights: a warm pool under each, running together down the middle, and dark between and beyond.
          float pools = 0.0;
          ${lite ? "" : "float streak = 0.0; vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0)); r.y = max(r.y, 0.03);"}
          for (int i = 0; i < 6; i++) {
            // (Aimed in over the field, long along it: the lamps' pools run nearly into one another.)
            vec2 dd = (vFl.xz - vec2(uLamp[i].x * 0.52, uLamp[i].z)) * vec2(1.0, 0.82);
            ${S ? "float far2 = dot(dd, dd) / (uSize.x * uSize.x * 0.16); pools += 1.0 / (1.0 + far2 * far2 * far2);" : "pools += exp(-dot(dd, dd) / (uSize.x * uSize.x * 0.12));"}
            ${lite ? "" : "vec3 d = normalize(uLamp[i] - vFl); streak += pow(max(dot(r, d), 0.0), 110.0) + 0.12 * pow(max(dot(r, d), 0.0), 12.0);"}
          }
          ${S ? `// (Where the floods of both sides cross, in the middle of the field between two pairs of them: that is where the plays are run.)
          for (int i = 0; i < 2; i++) {
            vec2 mid = (vFl.xz - vec2(0.0, -uSize.y * (float(i) * 0.5 + 0.25))) * vec2(0.8, 1.0);
            float m2 = dot(mid, mid) / (uSize.x * uSize.x * 0.14);
            pools = max(pools, 0.22 / (1.0 + m2 * m2 * m2));
          }` : ""}
          vec2 near = (vFl.xz - uPlay) * vec2(1.0, 0.75);
          float spot = exp(-dot(near, near) / 900.0);
          float wash = ${S ? "0.1" : "0.48"} * (1.0 - smoothstep(uSize.x * 0.6, uSize.x + 4.0, abs(vFl.x)));
          float on = clamp(wash + spot * ${S ? "0.38" : "0.6"}, 0.0, 1.3) * (1.0 - uDip * 0.3);
          vec3 shade = ${S ? "vec3(0.1, 0.17, 0.52)" : "vec3(0.13, 0.17, 0.36)"};
          float ember = uFire * (0.75 + 0.25 * sin(uT * 5.0));
          vec3 lit = shade + mix(${S ? "vec3(0.72, 0.92, 1.42)" : "vec3(1.3, 1.02, 0.7)"}, vec3(1.55, 0.58, 0.26), ember * 0.6) * on;
          outgoingLight = paint * mix(shade * 0.75 + lit * 0.12, lit, sun);
          // Under each lamp a pool of its own, warmer than the rest of the light, so it is seen to be the lamp's.
          float under = min(pools, ${S ? "0.95" : "1.15"}) * (1.0 - uDip * 0.3) * (0.25 + 0.75 * sun);
          outgoingLight += (paint + ${S ? "0.036" : "0.022"}) * ${S ? "vec3(2.75, 1.6, 0.52)" : "vec3(1.85, 1.15, 0.45)"} * under;
          // The painted lines and numbers come up clean white where a lamp stands over them.
          float chalk = smoothstep(0.42, 0.68, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
          outgoingLight = mix(outgoingLight, max(outgoingLight, vec3(1.02, 1.0, 0.96)), chalk * clamp(under${S ? " * 0.7" : ""} + spot * 0.6, 0.0, 1.0));
          // The shops' light lying across the pavement and out onto the lot's edge.
          float edge = exp(-max(uSize.z + 14.0 - abs(vFl.x), 0.0) * ${S ? "0.042" : "0.07"});
          vec3 neon = mix(vec3(1.0, 0.62, 0.22), mix(vec3(0.3, 0.95, 0.9), vec3(1.0, 0.32, 0.62), step(0.5, fract(vFl.z / 120.0))), step(0.5, fract(vFl.z / 60.0 + 0.25)));
          outgoingLight += (paint + 0.03) * neon * edge * ${S ? "1.7" : "0.9"};
          float beam = step(uSize.x - 4.0, abs(vFl.x)) * step(abs(vFl.x), uSize.x + 16.0) * step(-uSize.y - 30.0, vFl.z) * step(vFl.z, 30.0);
          float pair = pow(0.5 + 0.5 * cos((vFl.z - 30.0) * 6.2831853 / 11.5), 6.0) * step(0.3, fract(floor((vFl.z - 30.0) / -11.5 + 0.5) * 0.37));
          outgoingLight += (paint + 0.05) * vec3(1.3, 1.15, 0.85) * beam * pair * smoothstep(uSize.x - 4.0, uSize.x + 12.0, abs(vFl.x)) * 1.3;
          // Behind each end line: headlights across the ground, and the wall's lamps.
          float past = max(-(vFl.z + uSize.y + 30.0), vFl.z - 30.0);
          float ends = step(0.0, past) * exp(-past * 0.035) * smoothstep(uSize.x + 70.0, uSize.x + 10.0, abs(vFl.x));
          outgoingLight += (paint + 0.03) * vec3(1.15, 0.98, 0.72) * ends * 0.45;
          float fr = 0.14 + 0.5 * pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
          ${
            lite
              ? ""
              : `// Wet: the lamps drawn out toward whoever is looking, and the shop signs lying long in it.
          float run = (sign(r.x) * (uSize.z + 18.0) - vFl.x) / (abs(r.x) < 0.02 ? 0.02 : r.x);
          vec2 hit = vec2(vFl.z + r.z * run, r.y * run);
          float rip = 0.55 + 0.45 * sin(vFl.z * 0.6 + sin(vFl.x * 0.23) * 2.0);
          vec3 tube = mix(vec3(0.25, 0.94, 0.88), vec3(1.0, 0.3, 0.6), 0.5 + 0.5 * sin(hit.x * 0.05));
          // (Held down: from low and flat, as the touchdown shot is, six lamps would wash the whole lot white.)
          vec3 sheen = vec3(1.0, 0.9, 0.7) * min(streak, 0.5) * 0.7;
          sheen += (vec3(1.0, 0.72, 0.36) * smoothstep(0.5, 3.0, hit.y) * smoothstep(10.0, 5.0, hit.y) * 0.7 + tube * smoothstep(9.0, 12.0, hit.y) * smoothstep(17.0, 13.0, hit.y) * 0.8) * rip * step(0.0, run);
          outgoingLight += sheen * fr * (0.04 + 0.7 * wet) * (0.45 + 0.55 * sun);`
          }
          float out2 = max(length(vFl.xz - vec2(0.0, -uSize.y * 0.5)) - uSize.y * 0.5 - 150.0, 0.0);
          outgoingLight = mix(outgoingLight, vec3(${(NIGHT_HAZE.r * 0.5).toFixed(3)}, ${(NIGHT_HAZE.g * 0.5).toFixed(3)}, ${(NIGHT_HAZE.b * 0.5).toFixed(3)}), 1.0 - exp(-out2 * 0.004));
          ${D ? `// By day: the sun over the left row of houses, their shadow across part of the field, cool in it and warm beside it.
          float away = vFl.x + ${SHOP.toFixed(1)}, hs = floor((${(NEAR + 40).toFixed(1)} - vFl.z - away * ${(SUN[2] / -SUN[0]).toFixed(4)}) / 60.0 + 0.5);
          float over = 44.0 + mod(hs * 7.0, 4.0) * 15.0 - away * ${(SUN[1] / -SUN[0]).toFixed(4)};
          float shut = away > 0.0 ? clamp(over * 0.6 + 0.5, 0.0, 1.0) : 0.0;
          vec3 warm = vec3(2.75, 1.95, 0.98) * sun + vec3(0.36, 0.46, 0.72) * (1.0 - 0.25 * (1.0 - sun)), cool = vec3(0.46, 0.62, 1.02) * (0.6 + 0.4 * sun);
          // (Wear: tires and feet have rubbed the field's paint thin in long patches.)
          float rub = smoothstep(0.52, 0.72, texture2D(uGrain, vFl.xz * vec2(0.006, 0.0022) + 0.2).r + stone * 0.12);
          vec3 tar = mix(paint, vec3(dot(paint, vec3(0.3, 0.5, 0.2))) * vec3(1.12, 1.04, 0.95) + 0.02, 0.18 + rub * 0.3 * (1.0 - chalk));
          float gold = sun * (1.0 - shut) * (1.0 - chalk);
          // (A strong color, a squad's end zone, keeps being that color.)
          float strong = smoothstep(0.12, 0.34, max(tar.r, max(tar.g, tar.b)) - min(tar.r, min(tar.g, tar.b)));
          // (Blue paint in yellow light goes gray: where the sun lies on it the stones themselves show warm.)
          tar = mix(tar, dot(tar, vec3(0.3, 0.45, 0.25)) * vec3(1.42, 1.02, 0.62), gold * 0.5 * (1.0 - 0.9 * strong));
          outgoingLight = min(tar * mix(mix(warm, vec3(1.9, 1.7, 1.5) * sun + vec3(0.36, 0.46, 0.72), strong * 0.8), cool, shut) + vec3(0.09, 0.045, 0.0) * gold * (1.0 - 0.8 * strong), vec3(1.0, 0.94, 0.8)) + vec3(0.5, 0.62, 0.8) * fr * wet * 0.35;
          outgoingLight = mix(outgoingLight, vec3(${DAY_HAZE.r.toFixed(3)}, ${DAY_HAZE.g.toFixed(3)}, ${DAY_HAZE.b.toFixed(3)}), 1.0 - exp(-out2 * 0.003));` : ""}
          // On fire: the whole ground goes to embers and breathes, whatever is painted on it (a warm light on green
          // or on wet tar hardly showed).
          outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.7, 0.6, 0.26) + vec3(0.3, 0.085, 0.02), ember * 0.8);
          // A touchdown: every flood flares, and the whole lot is gold for as long as it lasts.
          outgoingLight += (paint + 0.04) * vec3(1.25, 0.98, 0.5) * uTd * ${D ? "0.3 * " : ""} (0.35 + 0.65 * on);
          diffuseColor.a = 1.0;
        }
        #include <opaque_fragment>`,
      );
  };
  gm.customProgramCacheKey = () => `park-lot-ground${lite ? "-lite" : ""}${S ? "-6" : ""}${D ? "-day" : ""}`;
  // The sheet: its middle is the paint; past the paint its edge color carries on to the shops and far beyond.
  const [x0, x1, z0, z1] = [-H - APRON, H + APRON, EZ + APRON, -L - EZ - APRON];
  const far = 900;
  const geo = keep(new THREE.BufferGeometry());
  const corner = (x: number, z: number) => [x, 0, z, (x - x0) / (x1 - x0), (z0 - z) / (z0 - z1)];
  const quad = [corner(-far, far), corner(far, far), corner(far, z1 - far), corner(-far, z1 - far)];
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [0, 1, 2, 0, 2, 3].flatMap((i) => quad[i]!.slice(0, 3)),
      3,
    ),
  );
  geo.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      [0, 1, 2, 0, 2, 3].flatMap((i) => quad[i]!.slice(3)),
      2,
    ),
  );
  geo.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0]).flat(), 3),
  );
  const ground = new THREE.Mesh(geo, gm);
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  g.add(ground);

  // ── what stands on it ──
  const paints = S ? ["#c9ced8", "#c23b3b", "#2f9e8f", "#4a64d8", "#8a90a8", "#e0a03a", "#5a6078"] : ["#a6adc2", "#86293a", "#22605f", "#353d78", "#5d627a", "#264f80", "#3c3f50"];
  /** Where somebody sits on a car: the spot, and which way he faces. */
  const seats: [number, number, number, number][] = [];
  const pics = new Sheet();
  /** With the arcade's look the houses are real ones (lot-houses.ts); without it, the blocks they were. */
  const row: House[] = [];
  for (const s of [-1, 1]) {
    // A chain-link fence right at the sideline, in play (posts and rails here, the link further down); with the fence
    // left out, a rope on short posts. Cars nosed in behind the people; then the pavement, the shops, flats above.
    if (fenceOn) {
      for (let z = EZ; z >= -L - EZ; z -= 12) box(hard, 0.4, FH, 0.4, steel, s * FENCE, FH / 2, z);
      for (const y of [FH, 0.5])
        box(hard, 0.3, 0.3, L + 2 * EZ, steel, s * FENCE, y, -L / 2, { r: 0.08 });
    } else {
      for (let z = EZ + 6; z >= -L - EZ - 6; z -= 14)
        box(hard, 0.4, 3.6, 0.4, col("#c9c4b4"), s * ROPE, 1.8, z);
      for (const y of [3.4, 1.9])
        box(hard, 0.18, 0.18, L + 2 * EZ + 12, col("#e0a03a"), s * ROPE, y, -L / 2, { r: 0.05 });
    }
    for (let z = EZ, i = 0; z > -L - EZ; z -= 11.5, i++) {
      if (i % 4 === 3) continue;
      const cx = s * CARS;
      const body = col(paints[(i + (s > 0 ? 3 : 0)) % paints.length]!);
      const van = i % 5 === 1;
      box(hard, 15, van ? 4.6 : 2.6, 6.4, body, cx, van ? 3.3 : 2.3, z, { r: 0.7 });
      if (!van)
        box(hard, 7.6, 2.1, 5.8, mixed(body, col("#ffffff"), 0.08), cx + s * 1, 4.5, z, { r: 0.7 });
      box(hard, 15.4, 0.6, 6.6, col("#141428"), cx, 1.15, z, { r: 0.25 });
      for (const dz of [-2.3, 2.3]) {
        box(heads, 0.16, 0.6, 1.2, col("#fff4d8"), cx - s * 7.6, 2.6, z + dz, { glow: true });
        box(lamp, 0.16, 0.5, 1.1, col("#ff3a30"), cx + s * 7.6, 2.9, z + dz, { glow: true });
      }
      if (S) {
        // Glass in the cabin and four wheels under the body (they were bare blocks). Flat panes and short drums: all in the one shape.
        const glass = by("#22304e", "#9cc8e6");
        /** A pane that looks along (nx, nz), its middle at (x, z), `half` to each side, from y0 up to y1. */
        const pane = (x: number, z2: number, nx: number, nz: number, half: number, y0: number, y1: number) =>
          hard.quad(V(x - nz * half, y0, z2 + nx * half), V(x + nz * half, y0, z2 - nx * half), V(x + nz * half, y1, z2 - nx * half), V(x - nz * half, y1, z2 + nx * half), bk.at(glass, x, y1, z2, nx, 0.3, nz));
        if (van) {
          pane(cx - s * 7.52, z, -s, 0, 2.6, 3.4, 5.1);
          for (const e of [-1, 1]) pane(cx - s * 5, z + e * 3.22, 0, e, 1.7, 3.5, 5.0);
        } else {
          pane(cx - s * 2.82, z, -s, 0, 2.5, 3.8, 5.25);
          pane(cx + s * 4.82, z, s, 0, 2.5, 3.8, 5.25);
          for (const e of [-1, 1]) for (const d of [-1.75, 1.75]) pane(cx + s * 1 + d, z + e * 2.92, 0, e, 1.55, 3.85, 5.2);
        }
        // A bumper at each end, a mirror each side and the line of the doors, so a car up close is not one slab.
        const chrome = bk.lit(col("#b9c0cc")), dark = bk.lit(col("#15151c"));
        for (const d of [-1, 1]) box(hard, 0.7, 0.55, 6.7, col("#b9c0cc"), cx + d * 7.55, 1.6, z);
        for (const e of [-1, 1]) {
          hard.add(new THREE.BoxGeometry(0.45, 0.6, 0.9), chrome, at(cx - s * 2.9, 3.85, z + e * 3.6));
          for (const d of [-2.6, 1.2, 5]) hard.add(new THREE.BoxGeometry(0.09, 2, 0.06), dark, at(cx + s * (d - 1), 2.35, z + e * 3.23));
          hard.add(new THREE.BoxGeometry(14.6, 0.12, 0.06), chrome, at(cx, 2.75, z + e * 3.23));
        }
        for (const e of [-1, 1])
          for (const d of [-4.8, 4.8]) {
            hard.add(new THREE.CylinderGeometry(1.25, 1.25, 0.7, 10, 1, true).rotateX(Math.PI / 2), bk.lit(col("#15151c")), at(cx + d, 1.25, z + e * 3.1));
            hard.add(new THREE.CircleGeometry(1.25, 10).rotateY(e > 0 ? 0 : Math.PI), bk.lit(col("#15151c")), at(cx + d, 1.25, z + e * 3.45));
            hard.add(new THREE.CircleGeometry(0.6, 8).rotateY(e > 0 ? 0 : Math.PI), bk.lit(col("#b9c0cc")), at(cx + d, 1.25, z + e * 3.47));
          }
      }
      // Somebody on the hood, somebody on the roof.
      seats.push([cx - s * 5.2, van ? 3.9 : 2.0, z + (rnd() - 0.5) * 2, -s * (Math.PI / 2)]);
      if (rnd() < 0.6)
        seats.push([cx + s * 0.6, van ? 4.1 : 4.05, z + (rnd() - 0.5) * 2, -s * (Math.PI / 2)]);
    }
    hard.quad(
      V(s * WALK, 0.05, NEAR + 60),
      V(s * (SHOP + 1), 0.05, NEAR + 60),
      V(s * (SHOP + 1), 0.05, FAR - 60),
      V(s * WALK, 0.05, FAR - 60),
      bk.at(by("#3a3a48", "#8d8a86"), s * WALK, 0, -L / 2, 0, 1, 0),
    );
    for (let i = 0, z = NEAR + 40; z > FAR - 70; z -= 60, i++) {
      const tall = 44 + ((i * 7 + (s > 0 ? 3 : 0)) % 4) * 15;
      const wall = col(["#3b2a36", "#2d2f44", "#44313a", "#2a2a3e"][(i + (s > 0 ? 1 : 0)) % 4]!);
      if (S) row.push({ i, x: s * SHOP, z, turn: s > 0 ? 0 : Math.PI, tall });
      if (S) {
        // Behind the row, pale with distance, a second one (its floors as bands), and a palm on the pavement between two houses, where no sign stands out.
        const back = 74 + ((i * 29) % 5) * 9;
        box(hard, 40, back, 66, by("#1d1a3a", "#a9bdd4"), s * (SHOP + 130), back / 2, z - 30, { r: 0.4 });
        const band = bk.at(by("#2b2850", "#8aa0c0"), s * (SHOP + 110), back / 2, z - 30, -s, 0, 0), [bx, z0, z1] = [s * (SHOP + 109.8), z - 30 - s * 29, z - 30 + s * 29];
        for (let y = 18; y < back - 6; y += 11) hard.quad(V(bx, y - 1.7, z0), V(bx, y - 1.7, z1), V(bx, y + 1.7, z1), V(bx, y + 1.7, z0), band);
        if (i % 2 === (s > 0 ? 1 : 0)) palm(hard, bk, roll(900 + i * 2 + s), s * (WALK + 6), z + 30, 34 + ((i * 3) % 4) * 3, -s * 0.35);
      }
      else box(hard, 64, tall, 58, D ? col(["#b7805f", "#8c9fb4", "#cfae86", "#a3705f"][(i + (s > 0 ? 1 : 0)) % 4]!) : wall, s * (SHOP + 32), tall / 2, z, { r: 0.4 });
      const face = s * (SHOP - 0.4);
      // Its front: a lit window with what is inside, a door, its name in neon.
      pics.put(
        [face, 0, z + (s > 0 ? -23 : 23)],
        [face, 0, z + (s > 0 ? 23 : -23)],
        15,
        shopUv((i + (s > 0 ? 2 : 0)) % 4),
        col("#ffffff"),
      );
      box(
        hard,
        3.6,
        0.4,
        46,
        col(["#b23a48", "#2f6f8a", "#e0a03a", "#3f7f6a"][i % 4]!),
        face - s * 1.8,
        10.2,
        z,
      );
      for (let f = 0; !S && f < Math.floor((tall - 18) / 11); f++)
        for (let w = 0; w < 5; w++)
          if (rnd() < 0.34)
            box(
              lamp,
              0.3,
              5,
              5.4,
              col(rnd() < 0.7 ? "#f0c070" : "#8fc8f0").multiplyScalar(0.8),
              face,
              22 + f * 11,
              z - 22 + w * 11,
              { glow: true },
            );
    }
  }
  for (const f of floods) {
    const s = Math.sign(f[0]);
    box(hard, 0.9, f[1], 0.9, steel, f[0], f[1] / 2, f[2], { r: 0.25 });
    box(hard, 3.2, 0.5, 0.5, steel, f[0] - s * 1.6, f[1], f[2], { r: 0.1 });
    box(hard, 3, 1.3, 2.6, col("#8a90a8"), f[0] - s * 3.6, f[1], f[2], { r: 0.5 });
    box(lamp, 2.6, 0.55, 2.2, col("#fff2d6"), f[0] - s * 3.6, f[1] - 0.85, f[2], { glow: true });
  }
  // Phones held up here and there along the front, lit.
  for (const s of [-1, 1])
    for (let z = EZ - 3; z > -L - EZ; z -= 9 + rnd() * 16)
      box(lamp, 0.16, 0.62, 0.44, col("#cfe4ff").multiplyScalar(0.8), s * (ROPE + 1.1), 5.6 + rnd() * 0.8, z, {
        glow: true,
      });
  // The far end: a road on legs across it and the town behind. The near end (the touchdown shot turns and looks at
  // it): a yard wall with the lot's name on it in bulbs, a food truck with its hatch lit, a few more fronts.
  for (let x = -H - 200; x <= H + 200; x += 62)
    box(hard, 3, 34, 3, by("#2c3050", "#7d879c"), x, 17, FAR - 46, { r: 0.5 });
  box(hard, W + 520, 5, 34, by("#4a4f7c", "#98a2b4"), 0, 36, FAR - 46);
  for (let x = -H - 200; x <= H + 200; x += 40)
    box(lamp, 1.2, 1.2, 1.2, col("#ffb060"), x, 44, FAR - 30, { glow: true });
  for (let i = 0; i < 22; i++) {
    const x = -560 + i * 52 + ((i * 37) % 21);
    const tall = 90 + ((i * 53) % 9) * 26;
    const z = FAR - 240 - ((i * 29) % 5) * 60;
    box(hard, 44, tall, 44, by("#1d1a3a", ["#8fa3bd", "#a9a6b0", "#7f95b2"][i % 3]!), x, tall / 2, z, { r: 0.3 });
    for (let k = 0; k < 9; k++)
      if (rnd() < 0.6)
        box(
          lamp,
          4,
          3,
          0.3,
          col(rnd() < 0.7 ? "#f0c070" : "#8fc8f0").multiplyScalar(0.5),
          x - 14 + (k % 3) * 14,
          tall * (0.3 + 0.2 * Math.floor(k / 3)),
          z + 22.4,
          { glow: true },
        );
  }
  box(hard, W + 260, 9, 2, by("#4a3a40", "#a87b62"), 0, 4.5, NEAR + 34);
  for (let x = -H; x <= H; x += 7)
    box(
      lamp,
      0.7,
      0.7,
      0.7,
      col(Math.round(x / 7) % 2 ? "#ffd28a" : "#ff7a5c"),
      x,
      9.6,
      NEAR + 34,
      { glow: true },
    );
  box(hard, 22, 9, 8, col("#d8d2c2"), -H * 0.5, 5.6, NEAR + 18, { r: 0.6 });
  box(lamp, 12, 3.4, 0.3, col("#ffe2a8"), -H * 0.5, 6.4, NEAR + 13.9, { glow: true });
  box(hard, 13, 0.3, 3.6, col("#b23a48"), -H * 0.5, 8.6, NEAR + 12.4);
  if (S) for (let i = 0; i < 7; i++) row.push({ i: i * 2 + 1 + (i % 2), x: -180 + i * 60, z: NEAR + 71, turn: -Math.PI / 2, tall: 55 + ((i * 5) % 4) * 11 });
  const signs = S ? houses(row, { hard, lamp, bk, day: D, lite, keep }) : null;
  if (signs) g.add(signs);
  for (let i = 0; !S && i < 5; i++) {
    box(hard, 74, 44 + (i % 3) * 14, 50, by("#2d2f44", "#9aa6b6"), -150 + i * 76, 27, NEAR + 96, { r: 0.4 });
    box(lamp, 42, 8, 0.3, col("#ffd28a").multiplyScalar(0.8), -150 + i * 76, 5.4, NEAR + 70.6, {
      glow: true,
    });
  }
  // The board's legs and back (the board itself is made further down).
  for (const [bx, bz] of [
    [H * 0.2 + 17, FAR - 13.6],
    [-H * 0.2 - 17, NEAR + 13.6],
  ] as const) {
    for (const dx of [-13, 13])
      hard.add(chunk(0.8, 18.5, 0.8, 0.2), bk.lit(steel), at(bx + dx, 9.25, bz));
    hard.add(chunk(35.4, 11.8, 0.6, 0.4), bk.lit(col("#1a1826")), at(bx, 23.8, bz));
  }
  // Behind both end lines, where the eye goes: a wall painted from end to end and washed with light, and in front
  // of it trucks and cars facing the field with their lights on, people on them and three deep in front of them.
  const steady: [number, number, number][] = [];
  for (const [zl, out, turn] of [
    [-L - EZ, -1, 0],
    [EZ, 1, Math.PI],
  ] as const) {
    const wz = zl + out * 40;
    box(hard, W + 150, 17, 2, by("#3a3040", "#94705f"), 0, 8.5, wz + out * 1.2);
    pics.put(
      [(out < 0 ? -1 : 1) * (W / 2 + 74), 0.4, wz],
      [(out < 0 ? 1 : -1) * (W / 2 + 74), 0.4, wz],
      16.4,
      wallUv,
      // (Paint on brick under a few lamps, not a lit sign: held well under the players.)
      D ? col("#ffdcaa").multiplyScalar(1.5) : col("#ffffff").multiplyScalar(0.56),
    );
    for (let x = -W / 2 - 60; x <= W / 2 + 60; x += 30)
      box(lamp, 3, 0.5, 1.4, col("#ffe2b0"), x, 17.4, wz - out * 1.4, { glow: true });
    for (let x = -H * 1.05, i = 0; x <= H * 1.05; x += 12.5, i++) {
      const big = i % 3 === 1;
      const vz = zl + out * 24;
      const body = col(paints[(i + (out > 0 ? 2 : 5)) % paints.length]!);
      box(hard, big ? 7.4 : 6.4, big ? 6.6 : 2.6, big ? 20 : 15, body, x, big ? 4.3 : 2.3, vz, {
        r: 0.7,
      });
      if (!big)
        box(hard, 5.8, 2.1, 7.6, mixed(body, col("#ffffff"), 0.08), x, 4.5, vz + out * 1, {
          r: 0.7,
        });
      box(hard, 6.6, 0.6, (big ? 20 : 15) + 0.4, col("#141428"), x, 1.15, vz, { r: 0.25 });
      const nose = vz - out * (big ? 10 : 7.5);
      for (const dx of [-2.2, 2.2]) {
        box(lamp, 1.1, 0.6, 0.16, col("#fff0c8"), x + dx, big ? 3 : 2.6, nose - out * 0.1, {
          glow: true,
        });
        box(heads, 1.3, 0.8, 0.16, col("#fff4d8"), x + dx, big ? 3 : 2.6, nose - out * 0.2, {
          glow: true,
        });
        steady.push([x + dx, big ? 3 : 2.6, nose - out * 0.4]);
      }
      seats.push([x + (rnd() - 0.5) * 2, big ? 6.2 : 2.0, nose + out * (big ? 3 : 2.4), turn]);
      if (rnd() < 0.7) seats.push([x + (rnd() - 0.5) * 2, big ? 6.2 : 4.05, vz + out * 1.5, turn]);
    }
  }
  // The two cars parked on the field itself, one in each half by the fence, for a runner to go up and over.
  if (carsOn)
    for (const [i, c] of where.cars.entries()) {
      const [cx, cz] = [c.x * 3, c.z * 3];
      const body = col(i ? "#b23a48" : "#2f6f6a");
      box(hard, c.wide * 3, 2.7, c.long * 3, body, cx, 2.3, cz, { r: 0.7 });
      box(
        hard,
        c.wide * 3 - 0.6,
        c.high * 3 - 3.6,
        c.long * 1.5,
        mixed(body, col("#ffffff"), 0.08),
        cx,
        c.high * 1.5 + 1.8,
        cz + 0.8,
        { r: 0.7 },
      );
      box(hard, c.wide * 3 + 0.2, 0.6, c.long * 3 + 0.4, col("#141428"), cx, 1.15, cz, { r: 0.25 });
      for (const dx of [-2.2, 2.2])
        box(lamp, 1.1, 0.5, 0.16, col("#ff3a30"), cx + dx, 2.9, cz + c.long * 1.5 + 0.1, {
          glow: true,
        });
    }
  // On defense near a goal line the game's camera stands behind that end line, where the people, the trucks and the
  // wall are. Whatever is behind the end line it has gone behind is left out (the gym does the same with its end wall).
  const leave = { value: new THREE.Vector4(-1e9, 1e9, 1e9, 1e9) };
  const hardMesh = solid(hard, keep);
  g.add(hardMesh);
  const sheet = keep(glassOnly(new THREE.CanvasTexture(paintFronts(lite))));
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = lite ? 2 : 4;
  const picM = keep(
    new THREE.MeshBasicMaterial({
      map: sheet,
      vertexColors: true,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  picM.color.setScalar(D ? 0.8 : 1.25);
  const picMesh = new THREE.Mesh(keep(pics.build()), picM);
  picMesh.frustumCulled = false;
  g.add(picMesh);
  const glow = solid(lamp, keep);
  const glowM = glow.material as THREE.MeshBasicMaterial;
  /** How bright whatever glows is: by day it is only glass. */
  const GLOW = D ? 1 : 1.8;
  glowM.color.setScalar(GLOW);
  const headM = keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const headMesh = new THREE.Mesh(keep(heads.build()), headM);
  headMesh.frustumCulled = false;
  headM.color.setScalar(0.12);
  g.add(glow, headMesh);
  for (const m of [hardMesh, picMesh, glow, headMesh, ...(signs ? [signs] : [])]) leaveOut(m.material as THREE.Material, leave);
  const air: THREE.Object3D[] = [];
  if (!lite && !D) {
    air.push(
      cones(
        floods.map((f) => ({
          from: [f[0] - Math.sign(f[0]) * 3.6, f[1] - 1, f[2]] as [number, number, number],
          to: [f[0] * 0.82, 0, f[2]] as [number, number, number],
          r0: 1.2,
          r1: 11,
          c: col("#ffd9a0"),
        })),
        keep,
        t,
        0.26,
      ),
    );
    const list: Parameters<typeof dots>[0] = floods.map((f) => ({
      at: [f[0] - Math.sign(f[0]) * 3.6, f[1] - 1, f[2]] as [number, number, number],
      size: 11,
      kind: 0 as const,
      c: col("#ffe6c0").multiplyScalar(0.7),
    }));
    for (const [x, z] of [
      [-WALK - 4, -L * 0.3],
      [WALK + 6, -L * 0.7],
      [-H * 0.4, FAR - 12],
    ] as const)
      for (let i = 0; i < 10; i++)
        list.push({
          at: [x, 1, z],
          size: 16,
          kind: 1,
          c: col("#8a7ab8").multiplyScalar(0.45),
          rise: 36,
        });
    for (const h of steady)
      list.push({ at: h, size: 5, kind: 0, c: col("#fff0c8").multiplyScalar(0.55) });
    air.push(dots(list, keep, t));
    g.add(...air);
  }

  // ── the fence's link: fat diamonds, in small pieces so it can ring where it is hit; not drawn close to the lens ──
  const shake = { uShake: { value: 0 }, uHit: { value: new THREE.Vector2(0, 0) }, uT: t };
  if (fenceOn) {
    const [lc, l] = canvas(128, 128);
    l.strokeStyle = "#c2c8e4";
    l.lineWidth = 9;
    l.lineCap = "round";
    l.beginPath();
    for (const [a, b, d, e] of [
      [-10, 54, 54, -10],
      [-10, 118, 118, -10],
      [10, 138, 138, 10],
      [74, 138, 138, 74],
      [-10, 74, 54, 138],
      [-10, 10, 118, 138],
      [10, -10, 138, 118],
      [74, -10, 138, 54],
    ] as const) {
      l.moveTo(a, b);
      l.lineTo(d, e);
    }
    l.stroke();
    const lt = keep(new THREE.CanvasTexture(lc));
    lt.colorSpace = THREE.SRGBColorSpace;
    lt.wrapS = lt.wrapT = THREE.RepeatWrapping;
    lt.anisotropy = lite ? 2 : 4;
    const link = new Sheet();
    const [za, zb] = [EZ, -L - EZ];
    const n = Math.ceil((za - zb) / 6);
    const H3 = (FH - 0.5) / 3;
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const [p, q] = [za + ((zb - za) * i) / n, za + ((zb - za) * (i + 1)) / n];
        const tone = bk.at(col("#8a90b0"), s * FENCE, 6, (p + q) / 2, -s, 0.3, 0, 1.6);
        for (let r = 0; r < 3; r++)
          link.put(
            [s * FENCE, 0.5 + r * H3, s > 0 ? q : p],
            [s * FENCE, 0.5 + r * H3, s > 0 ? p : q],
            H3,
            [(za - p) / 1.5, (r * H3) / 1.5, (za - q) / 1.5, ((r + 1) * H3) / 1.5],
            tone.clone().multiplyScalar((S ? 0.6 : 0.42) + r * 0.04),
            tone.clone().multiplyScalar((S ? 0.66 : 0.46) + r * 0.04),
          );
      }
    const lm = keep(
      new THREE.MeshBasicMaterial({
        map: lt,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    );
    lm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, shake);
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float vNear; uniform float uShake; uniform vec2 uHit; uniform float uT;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          {
            // Hit: it rings out from where it was struck, most in the middle of its height, and dies away.
            float d = distance(position.xz, uHit);
            float ring = uShake * exp(-d * 0.03) * smoothstep(0.5, 5.0, position.y) * (1.0 - 0.5 * smoothstep(8.0, 12.0, position.y));
          // (Out and back across the line, and a shiver along it, so it shows from in front as well as from the end.)
          transformed.x += ring * sin(uT * 34.0 - d * 0.8) * 1.5;
          transformed.z += ring * sin(uT * 41.0 - d * 1.3) * 0.5;
          }`,
        )
        .replace("#include <project_vertex>", "#include <project_vertex>\nvNear = -mvPosition.z;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vNear;")
        .replace(
          "#include <opaque_fragment>",
          "diffuseColor.a *= smoothstep(2.5, 9.0, vNear);\n#include <opaque_fragment>",
        );
    };
    lm.customProgramCacheKey = () => "park-lot-fence";
    const lmesh = new THREE.Mesh(keep(link.build()), lm);
    lmesh.frustumCulled = false;
    lmesh.renderOrder = 3;
    g.add(lmesh);
  }

  // ── the board: far end, right of the middle, and its twin at the near end for when the camera looks the other way ──
  const board = new Board(
    {
      title: "THE LOT",
      band: [col("#e0a03a"), col("#a8642a")],
      letter: col("#1c1626"),
      dark: "#17131f",
      home: "#ffb52e",
      away: "#f2f0e6",
      star: col("#3ff0e0"),
    },
    [
      { a: [H * 0.2, 18.5, FAR - 13], b: [H * 0.2 + 34, 18.5, FAR - 13], h: 10.6 },
      { a: [-H * 0.2, 18.5, NEAR + 13], b: [-H * 0.2 - 34, 18.5, NEAR + 13], h: 10.6 },
    ],
    keep,
    1.2,
  );
  g.add(board.mesh);
  leaveOut(board.mesh.material as THREE.Material, leave);

  // ── people: at the ropes down both sides, on the cars behind, and a knot behind each end line ──
  // (A longer field has more people along it: the ones drawn in detail are spread thinner, so the cost stays put.)
  const near = Math.max(13, Math.round(size.len / 3.5));
  const all: Person[] = [];
  const add = (x: number, y: number, z: number, turn: number, pose: 0 | 1 | 2, farOne: boolean, front = false) => {
    // (A few strong colors, held dim, in little bunches: shapes a player stands out from, not a brown mix.)
    const shirt = (front && rnd() < (S ? 0.9 : 0.62)) || (S && !front && (Math.floor(Math.abs(x * 7 + z * 3)) % 5) < 2)
      ? col(FRONT[Math.floor(rnd() * FRONT.length)]!)
      : col(CROWD[Math.floor(Math.abs(z) / 9 + Math.abs(x) / 11 + (rnd() < 0.2 ? rnd() * 6 : 0)) % CROWD.length]!);
    const legs2 = col("#171826");
    all.push({
      x,
      y,
      z,
      turn: turn + (rnd() - 0.5) * 0.5,
      shirt,
      legs: legs2,
      k: (front ? 0.9 + rnd() * 0.5 : 0.45 + rnd() * 0.55) * (S ? 1.25 : 1),
      pose,
      size: 0.88 + rnd() * 0.24,
      far: farOne,
    });
  };
  for (const s of [-1, 1]) {
    let z = EZ + 4;
    let i = 0;
    while (z > -L - EZ - 4) {
      const n = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < n && z > -L - EZ - 4; k++, z -= 2.1, i++)
        add(
          s * (ROPE + 1.7 + rnd() * 0.5),
          0,
          z,
          -s * (Math.PI / 2),
          fenceOn && rnd() < 0.7 ? 2 : 0,
          i % near !== 0,
          true,
        );
      z -= 0.8 + rnd() * 2.2;
    }
    for (let zz = EZ; zz > -L - EZ; zz -= 6.5)
      if (rnd() < 0.2) add(s * (ROPE + 5 + rnd() * 3), 0, zz, -s * (Math.PI / 2), 0, true);
  }
  for (const [x, y, z, turn] of seats) add(x, y, z, turn, 1, rnd() < 0.93);
  // Three deep behind the far end line (the picture people will remember), two deep behind the near one.
  for (const [zl, out, turn, deep] of [
    [-L - EZ, -1, 0, 3],
    [EZ, 1, Math.PI, 2],
  ] as const)
    for (let r = 0; r < deep; r++)
      for (let x = -H * 1.1; x <= H * 1.1; x += 2.5)
        // (Thinner behind the near end line: the camera looks that way only on defense and after a score.)
        // (The back rows are thinner: they are heads over shoulders.)
        if (rnd() < (out < 0 ? (r ? 0.5 : 0.9) : 0.45))
          add(
            x + (rnd() - 0.5) * 0.6,
            0,
            zl + out * (5 + r * 3.4),
            turn,
            0,
            r > 0 || Math.round(x / 2.5) % 7 !== 0,
            r === 0,
          );
  const people = new People(
    lite ? all.filter((_, i) => i % 2 === 0) : all,
    {
      key: D ? new THREE.Vector4(...SUN, 0) : new THREE.Vector4(0, 16, -6, 1),
      // (Round 6: the floods' warm light reaches the fence, so one sees faces there; the night between them is blue, not black.)
      keyC: D ? col("#ffbf6c").multiplyScalar(1.7) : S ? col("#ffd9a8").multiplyScalar(1.5) : col("#cfd6ff").multiplyScalar(0.78),
      reach: S ? 58 : 34,
      shade: col(D ? "#7486b4" : S ? "#2c376e" : "#171a38"),
      rim: D ? col("#ffe6c0").multiplyScalar(0.25) : S ? col("#8fd8ff").multiplyScalar(0.5) : col("#7f9cff").multiplyScalar(0.34),
      haze,
      thick: D ? 0.003 : 0.012,
      fade: [3.5, 10],
      mid: [0, 0, 60],
    },
    keep,
    5,
    lite,
  );
  g.add(people.group);
  g.add(
    coralSky(
      {
        low: by("#3a2452", "#ffd9a6"),
        mid: by("#1d1946", "#8cc4ee"),
        high: by("#090920", "#2f6cc0"),
        orb: D ? SUN : [0.5, 0.42, -0.72],
        orbC: D ? col("#ffe2ac") : col("#cfd6ff").multiplyScalar(0.9),
        lit: by("#2a2c50", "#fff2dc"),
        belly: by("#12142c", "#a8b8d8"),
        much: 0.45,
      },
      t,
      keep,
      { value: D ? 1 : 0 },
      { value: 0.9996 },
      3,
    ),
  );

  // ── what it is told, and its three answers: a touchdown, a big hit, a squad on fire ──
  let [td, hit, fire, heat, was] = [0, 0, 0, 0, 0];
  let kitKey = "";
  let rattle = 0;
  return {
    people,
    ownGround: true,
    // Lower than the hour's, so every man throws a shadow long enough to see.
    sun: D ? SUN : [-34, 42, 26],
    dust: D ? 0xe6cfa6 : 0x8a8894,
    play(x, z) {
      u.uPlay.value.set(x, z);
      // (The people's heads follow the ball.)
      people.watch(x, z);
    },
    setKit(kit) {
      const key = `${kit.ez}|${kit.ezName}|${kit.own?.c}|${kit.own?.name}|${kit.oc}`;
      if (key === kitKey) return;
      kitKey = key;
      repainted(tex, paint(size, kit, lite));
    },
    celebrate(text, color) {
      // (The game's own red is for what went against the offense.)
      board.shout(text, color !== "#e33d3d");
    },
    score(home, away, down, toGo) {
      // (With no down it is the practice's score, or the moment after a touchdown: the number jumps.)
      board.setScore(home, away, !down);
      board.title = down
        ? `${["1ST", "2ND", "3RD", "4TH"][down - 1] ?? down} & ${toGo > 0 ? toGo : "GOAL"}`
        : "THE LOT";
    },
    event(ev, at) {
      // A touchdown: every car's headlights and the floods. A big hit: the lights jolt and everybody starts. On fire:
      // the pools of light go to embers for as long as it is hot (ten seconds a time; the game says when it starts).
      if (ev === "td" || ev === "sack" || ev === "truck" || ev.startsWith("ko:")) people.react(ev === "td" ? 1 : ev === "sack" ? 3 : 2);
      if (ev === "td") td = 3.2;
      else if (ev === "sack" || ev === "truck" || ev.startsWith("ko:")) {
        hit = 1;
        // (The fence takes it where it happened: hardest when it was by a sideline.)
        if (at) shake.uHit.value.set(Math.sign(at[0] || 1) * FENCE, at[1]);
        rattle = at ? 0.35 + 0.65 * Math.min(1, Math.abs(at[0]) / H) : 0.5;
      } else if (ev.startsWith("fire:")) fire = 10;
    },
    tick(clock, hype) {
      const dt = Math.min(0.1, Math.max(0, clock - was));
      was = clock;
      td = Math.max(0, td - dt);
      hit = Math.max(0, hit - dt * 1.4);
      fire = Math.max(0, fire - dt);
      heat += (Math.min(1, fire) - heat) * Math.min(1, dt * 2.5);
      const flash = td > 0 ? 0.5 + 0.5 * Math.sin(clock * 16) : 0;
      headM.color.setScalar(0.12 + flash * 2.4);
      const jolt = hit * hit * (0.5 + 0.5 * Math.sin(clock * 31));
      glowM.color.setScalar(GLOW * (1 - jolt * 0.4) * (1 + flash * 1.1)).lerp(EMBER, heat * 0.75);
      u.uTd.value = td > 0 ? Math.min(1, td * 2) * (0.55 + 0.45 * flash) : 0;
      u.uDip.value = jolt;
      rattle = Math.max(0, rattle - dt * 0.8);
      shake.uShake.value = rattle * rattle;
      u.uFire.value = heat;
      board.tick(dt);
      people.tick(clock, Math.min(1, hype + (td > 0 ? 0.9 : 0) + hit * 0.95), 0);
    },
    seen(eye) {
      // (A few feet past the line before anything goes, so that a camera right on it changes nothing.)
      const [near, far] = [eye.z > EZ + 4, eye.z < -L - EZ - 4];
      leave.value.set(far ? -L - EZ - 3 : -1e9, near ? EZ + 3 : 1e9, 1e9, 1e9);
      people.between(far ? -L - EZ - 3 : -1e9, near ? EZ + 3 : 1e9);
    },
    noAir() {
      for (const o of air) o.visible = false;
    },
    thin(part) {
      people.thin(part);
    },
  };
}
const EMBER = new THREE.Color(2.4, 0.9, 0.35);
/** What the people watching wear: navy, wine, pale, teal, near-black, royal. */
const FRONT = ["#c23b3b", "#e0a03a", "#2f9e8f", "#d8d4cc", "#4a74d8", "#b8559a"];
const CROWD = ["#24346e", "#7a1f30", "#9a98a6", "#14605c", "#20202c", "#2f4fa0", "#20202c"];
