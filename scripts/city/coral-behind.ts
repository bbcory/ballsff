/**
 * City · what one sees with one's back to the sea: the town goes on. Three rows of houses behind the end of Coral Street, a church, a crane, a water tower, green hills. It is a
 * background and must stay one: every row is paler than the one before it, windows are only a shade darker than their wall, no pattern goes on for long; after dark all of
 * it is navy with a few warm windows. The colors are given as they are seen (no sun on them), so nothing back there can become the brightest thing. In the street's own draw.
 * The same houses stand along Gull Lane where it leaves the street, and at both its ends a green hill has a tunnel: the tram comes out of one and goes into the other.
 */
import * as THREE from "three";
import { at, col, roll, type dots } from "@/components/park/courts/kit";
import type { Twin } from "./corner-kit";
import { farTown } from "./far-town";

export interface BehindKit {
  night: boolean;
  T: Twin;
  halos: Parameters<typeof dots>[0];
  sun: THREE.Vector3;
}
/** Where the first row stands (z, feet): well behind the end of the street. */
export const BEHIND_FROM = 150;
const [AIR, DARK] = [new THREE.Color(0.52, 0.66, 0.82), new THREE.Color(0.012, 0.02, 0.05)];

/** Where the tram's tunnels are (x, feet), left and right; the lane's middle (z). */
export const TUNNEL = { left: -186, right: 122, z: -83 } as const;
/** What the houses are built with, standing in a frame of their own: x along the row, z away from who looks at it. */
function kitOf(k: BehindKit, frame: THREE.Matrix4, dice: number) {
  // (Dice of its own: nobody else's street changes by it.)
  const rnd = roll(dice), room = roll(dice + 5), add = (g: THREE.BufferGeometry, c: THREE.Color, m: THREE.Matrix4, how: { dayGlow: THREE.Color; glow: THREE.Color }) => k.T.add(g, c, frame.clone().multiply(m), how), pickOf = <A>(a: readonly A[]): A => a[Math.floor(rnd() * a.length)]!;
  /** A color as it is seen through so much air by day, and what is left of it at night. */
  const seen = (c: THREE.Color, air: number, shade = 1) => ({ dayGlow: c.clone().multiplyScalar(0.72 * shade).lerp(AIR, air), glow: c.clone().multiplyScalar(0.05 * shade).lerp(DARK, 0.45 + air * 0.5) });
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, air: number, shade = 1) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), seen(c, air, shade));
  /** A flat piece on a front that looks toward the street (toward -z). */
  const flat = (x0: number, x1: number, y0: number, y1: number, z: number, c: THREE.Color, how: { dayGlow: THREE.Color; glow: THREE.Color }) => add(new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateY(Math.PI), c, at((x0 + x1) / 2, (y0 + y1) / 2, z), how);
  const WALLS = ["#e8c9ac", "#d9b7a6", "#e9ddc6", "#b9c6c4", "#d3a28c", "#c8cfd6", "#e2d2a8", "#a9bcc6"].map((c) => col(c)), ROOFS = ["#b9826a", "#8d8f96", "#a3745e", "#7f98a0"].map((c) => col(c)), WARM = new THREE.Color(1.15, 0.7, 0.3);
  const front = (x0: number, x1: number, h: number, z: number, c: THREE.Color, air: number, how: number) => {
    const pane = seen(c, air + 0.06, 0.72), w = x1 - x0;
    const lit = () => (rnd() < 0.2 ? { dayGlow: pane.dayGlow, glow: WARM.clone().multiplyScalar(0.12 + 0.36 * rnd() ** 2) } : pane);
    // After dark about a third of the windows are somebody's room: warm, some with curtains drawn partly across, here and there a TV's blue, and a little of it
    // falls on the wall below. By day none of this shows (each piece is then the color of what is behind it). Its own dice, so the houses stand as they did.
    const wall = seen(c, air), far = 1 - air * 0.55;
    const home = (a: number, b: number, y0: number, y1: number) => {
      if (room() > 0.34) return;
      const tv = room() < 0.09, warmth = 0.75 + 0.25 * room();
      const glow = (tv ? new THREE.Color(0.22, 0.46, 0.98) : new THREE.Color(0.98, 0.66, 0.3)).multiplyScalar(warmth * far);
      flat(a, b, y0, y1, z - 0.15, c, { dayGlow: pane.dayGlow, glow });
      if (!tv && room() < 0.35) {
        const drape = { dayGlow: pane.dayGlow, glow: new THREE.Color(0.55, 0.17, 0.11).multiplyScalar(warmth * far) };
        flat(a, a + (b - a) * 0.3, y0, y1, z - 0.3, c, drape);
        flat(b - (b - a) * 0.22, b, y0, y1, z - 0.3, c, drape);
      }
      for (const [down, out, much] of [[1.1, 0.7, 0.26], [2.6, 1.5, 0.1]] as const) flat(a - out, b + out, y0 - down, y0 - down + (down < 2 ? 1.1 : 1.5), z - 0.2, c, { dayGlow: wall.dayGlow, glow: wall.glow.clone().add(glow.clone().multiplyScalar(much)) });
    };
    if (how === 0) for (let y = 7; y < h - 6; y += 10) for (let n = Math.max(3, Math.round(w / 9)), i = 0; i < n; i++) flat(x0 + (w * (i + 0.3)) / n, x0 + (w * (i + 0.7)) / n, y, y + 5.4, z, c, lit()), home(x0 + (w * (i + 0.3)) / n, x0 + (w * (i + 0.7)) / n, y, y + 5.4);
    // (Tall ones, two or three to a house. Long bands. A bare wall with one row under the roof.)
    else if (how === 1) for (let n = Math.max(3, Math.round(w / 11)), i = 0; i < n; i++) {
      const [a, b] = [x0 + (w * (i + 0.34)) / n, x0 + (w * (i + 0.66)) / n];
      flat(a, b, 8, h - 5, z, c, pane);
      // (A tall one is several rooms: one over another.)
      for (let y = 9; y + 5 < h - 5; y += 8) home(a, b, y, y + 5);
    }
    else if (how === 2) for (let y = 10; y < h - 8; y += 11) {
      flat(x0 + w * 0.08, x1 - w * 0.08, y, y + 4, z, c, pane);
      // (A long band is windows side by side.)
      for (let n = Math.max(3, Math.round(w / 9)), i = 0; i < n; i++) home(x0 + w * (0.1 + (0.8 * (i + 0.12)) / n), x0 + w * (0.1 + (0.8 * (i + 0.88)) / n), y + 0.3, y + 3.7);
    }
    else for (let n = Math.max(3, Math.round(w / 10)), i = 0; i < n; i++) flat(x0 + (w * (i + 0.25)) / n, x0 + (w * (i + 0.75)) / n, h - 11, h - 5, z, c, lit()), home(x0 + (w * (i + 0.25)) / n, x0 + (w * (i + 0.75)) / n, h - 11, h - 5);
  };
  /** One row of houses: where it stands (z), from where to where, how wide and how high they are about, how much air lies before it. */
  const row = ([z, x0, x1, wide, low, high, air]: readonly [number, number, number, number, number, number, number]) => {
    for (let x = x0 + rnd() * 20, i = 0, last = -1; x < x1; i++) {
      const w = wide * (0.55 + rnd() * 0.8), h = low + (high - low) * rnd() ** 1.3, deep = w * 0.7, c = pickOf(WALLS);
      let how = Math.floor(rnd() * 4);
      if (how === last) how = (how + 1) % 4;
      last = how;
      box(x, x + w, 0, h, z, z + deep, c, air);
      front(x, x + w, h, z - 0.4, c, air, how);
      const r = pickOf(ROOFS);
      if (rnd() < 0.4) {
        // (A pitched roof, its ridge along the street.)
        const g = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1).rotateY(Math.PI / 4).scale((w + 4) / Math.SQRT2, 6 + w * 0.16, (deep + 4) / Math.SQRT2);
        add(g, r, at(x + w / 2, h + (6 + w * 0.16) / 2, z + deep / 2), seen(r, air));
      } else {
        box(x - 1, x + w + 1, h, h + 2.2, z - 1, z + deep, r, air);
        if (rnd() < 0.5) box(x + w * 0.55, x + w * 0.75, h + 2.2, h + 9, z + 6, z + 13, c, air, 0.85);
      }
      x += w + (rnd() < 0.35 ? 5 + 16 * rnd() : 0);
    }
  };
  return { rnd, add, seen, box, flat, row };
}

/** Half the width of the way that goes on behind the near end, house front to house front (feet). */
const WAY_ON = 13;

/** That way: its road and line, the pavements, houses that face it from both sides and get paler the further off, and trees. */
function wayOn(k: BehindKit, { box, add, seen }: Pick<ReturnType<typeof kitOf>, "box" | "add" | "seen">): void {
  const kerb = WAY_ON - 3.5;
  box(-kerb, kerb, -0.14, -0.04, 56, 760, col("#4a4a55"), 0.1);
  for (let z = 70; z < 700; z += 22) box(-0.35, 0.35, -0.04, 0.02, z, z + 9, col("#e9e1cc"), 0.1 + z / 2000);
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-WAY_ON, -kerb] : [kerb, WAY_ON];
    box(a, b, -0.1, 0.35, 56, 700, col("#b9b0a2"), 0.12);
    // (House by house from the near end, none before it: each with a roof edge, a dark foot and rows of windows that face the road.)
    const rnd = roll(3300 + side);
    for (let z = 58.6, i = 0; z < 660; i++) {
      const w = 18 + 16 * rnd(), h = 21 + 11 * rnd() + Math.min(14, z / 40), air = Math.min(0.62, 0.06 + z / 1100);
      const c = col(["#e8c9ac", "#d9b7a6", "#e9ddc6", "#b9c6c4", "#d3a28c", "#e2d2a8"][(i * 5 + (side < 0 ? 0 : 2)) % 6]!);
      const [x0, x1] = side < 0 ? [-WAY_ON - 20, -WAY_ON] : [WAY_ON, WAY_ON + 20];
      box(x0, x1, 0, h, z, z + w, c, air);
      box(x0 - 0.6, x1 + 0.6, h, h + 1.6, z - 0.4, z + w + 0.4, col("#a3745e"), air);
      const face = side * (WAY_ON - 0.12), turn = new THREE.Matrix4().makeRotationY((-side * Math.PI) / 2);
      const pane = (from: number, long: number, y: number, tall: number, hex: string, glow?: THREE.Color) => {
        const how = seen(col(hex), air + 0.06, 0.8);
        add(new THREE.PlaneGeometry(long, tall), col(hex), new THREE.Matrix4().makeTranslation(face, y + tall / 2, from + long / 2).multiply(turn), glow ? { dayGlow: how.dayGlow, glow } : how);
      };
      // (Three windows to a shop front, warm and not all alike: one long lit band was a strip light.)
      for (let n = 0; n < 3; n++) pane(z + 0.8 + (n * (w - 1.2)) / 3, (w - 1.2) / 3 - 1.1, 0.9, 5, "#5a6a74", new THREE.Color(0.85, 0.5, 0.2).multiplyScalar((0.1 + 0.4 * rnd() ** 2) * (1 - air * 0.6)));
      for (let y = 9.5; y + 5 < h - 1; y += 8)
        for (let n = Math.floor(w / 6), k2 = 0; k2 < n; k2++) pane(z + (w * (k2 + 0.3)) / n, (w * 0.4) / n, y, 4.8, "#4d6478", rnd() < 0.34 ? new THREE.Color(0.98, 0.66, 0.3).multiplyScalar(1 - air * 0.6) : undefined);
      z += w + 0.6;
    }
  }
  for (let z = 84, i = 0; z < 560; z += 46, i++) {
    for (const side of [-1, 1]) {
      const x = side * (WAY_ON - 1.8);
      box(x - 0.45, x + 0.45, 0, 6, z, z + 0.9, col("#7a5a44"), 0.1 + z / 1500);
      // (Round heads of leaves, two to a tree: square ones were green crates.)
      const leaf = col(i % 2 ? "#5f9070" : "#4f8064"), air = 0.1 + z / 1500;
      // (A lamp between each two trees: after dark they lead the eye down the way.)
      const lamp = col("#4a4f5c"), head = seen(col("#d8d2c0"), air);
      box(x - 0.15, x + 0.15, 0, 11, z + 22, z + 22.3, lamp, air);
      add(new THREE.IcosahedronGeometry(0.75, 0), col("#d8d2c0"), new THREE.Matrix4().makeTranslation(x, 11.6, z + 22.15), { dayGlow: head.dayGlow, glow: new THREE.Color(1.25, 0.9, 0.5).multiplyScalar(1 - air * 0.45) });
      for (const [dx, y, r] of [[0, 7.6, 2.9], [-side * 0.9, 9.8, 2.1]] as const) add(new THREE.IcosahedronGeometry(1, 1), leaf, new THREE.Matrix4().compose(new THREE.Vector3(x + dx, y, z + 0.4), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.95, r)), seen(leaf, air));
    }
  }
}

export function behind(k: BehindKit): void {
  const { rnd, add, seen, box, flat, row } = kitOf(k, new THREE.Matrix4(), 7719);
  // The road goes on between them, so every row is broken in the middle: one house square across it read as a painted set.
  for (const side of [-1, 1]) {
    const span = (near: number, far: number) => (side < 0 ? [-far, -near] : [near, far]) as [number, number];
    row([BEHIND_FROM, ...span(WAY_ON + 34, 330), 44, 20, 44, 0.17]);
    row([270, ...span(WAY_ON + 40, 560), 58, 34, 80, 0.4]);
    row([430, ...span(WAY_ON + 46, 860), 84, 50, 124, 0.6]);
  }
  wayOn(k, { box, add, seen });
  // Hedges and a few round trees at the foot of the first row: the ground does not end in a line.
  box(-900, 900, -1.2, -0.15, 60, 1250, col("#7f9a80"), 0.2);
  for (const [a, b] of [[-420, -WAY_ON - 6], [WAY_ON + 6, 420]] as const) box(a, b, 0, 6.5, BEHIND_FROM - 9, BEHIND_FROM - 5, col("#5d8a68"), 0.12);
  for (let x = -300, i = 0; x < 300; x += 38 + 22 * rnd(), i++) {
    const [r, c] = [6 + 4 * rnd(), col(i % 2 ? "#5f9070" : "#4f8064")];
    if (Math.abs(x) < WAY_ON + 14) continue;
    add(new THREE.IcosahedronGeometry(1, 1), c, new THREE.Matrix4().compose(new THREE.Vector3(x, r * 1.5, BEHIND_FROM - 8), new THREE.Quaternion(), new THREE.Vector3(r, r * 1.1, r * 0.8)), seen(c, 0.14));
  }
  // A church over the roofs, left of the street's middle; a crane where they are still building.
  {
    const [x, z, c, r] = [-96, 330, col("#efe3cf"), col("#7f98a0")], air = 0.5;
    box(x - 11, x + 11, 0, 104, z, z + 22, c, air);
    flat(x - 3, x + 3, 74, 92, z - 0.4, c, seen(c, air + 0.06, 0.66));
    add(new THREE.ConeGeometry(16.5, 46, 4).rotateY(Math.PI / 4), r, at(x, 127, z + 11), seen(r, air));
    const [cx, cz, y, steel] = [232, 400, 148, col("#e0b070")];
    box(cx - 2, cx + 2, 0, y + 14, cz, cz + 4, steel, 0.56);
    box(cx - 34, cx + 92, y, y + 3, cz, cz + 3, steel, 0.56);
    box(cx - 34, cx - 24, y - 9, y, cz, cz + 4, col("#8d8f96"), 0.56);
    box(cx + 69.6, cx + 70.4, y - 44, y, cz + 1, cz + 1.8, col("#8d8f96"), 0.56);
    if (k.night) k.halos.push({ at: [cx, y + 17, cz], size: 8, kind: 2, c: new THREE.Color(0.9, 0.12, 0.08) });
  }
  const hill = (x: number, z: number, w: number, h: number, c: string) => add(new THREE.IcosahedronGeometry(1, 3), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, -10, z), new THREE.Quaternion(), new THREE.Vector3(w, h, w * 0.4)), seen(col(c), 0.72));
  hill(-700, 1300, 900, 250, "#3f7358");
  hill(420, 1450, 1100, 320, "#3a6a5a");
  hill(1500, 1200, 800, 210, "#467a58");
  hill(-1800, 1350, 900, 240, "#3a6a50");
  // The water tower, the thing one finds one's way by from this side.
  const [tx, tz, ty, air] = [150, 640, 150, 0.56];
  for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]] as const) box(tx + dx - 1, tx + dx + 1, 0, ty, tz + dz - 1, tz + dz + 1, col("#8f959c"), air);
  const [tank, band, lid] = [col("#d98a74"), col("#efe3cf"), col("#7f98a0")];
  add(new THREE.CylinderGeometry(17, 17, 26, 16), tank, at(tx, ty + 13, tz), seen(tank, air));
  add(new THREE.CylinderGeometry(17.2, 17.2, 7, 16), band, at(tx, ty + 13, tz), seen(band, air));
  add(new THREE.ConeGeometry(19, 11, 16), lid, at(tx, ty + 31.5, tz), seen(lid, air));
  if (k.night) k.halos.push({ at: [tx, ty + 40, tz], size: 9, kind: 2, c: new THREE.Color(0.9, 0.12, 0.08) });
}

/** Gull Lane beyond the street: rails, houses on both sides, a hill at each end with the tram's tunnel in it. */
export function laneEnds(k: BehindKit): void {
  const about = (turn: number, x: number, z: number) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z), rail = col("#9ba3aa"), bed = col("#55575a");
  const ground = kitOf(k, new THREE.Matrix4(), 1);
  for (const [x0, x1] of [[TUNNEL.left - 6, -64], [64, TUNNEL.right + 6]] as const) {
    ground.box(x0, x1, -0.4, 0.02, TUNNEL.z - 11, TUNNEL.z + 11, bed, 0.06, 0.62);
    for (const z of [-85.35, -80.65]) ground.box(x0, x1, 0, 0.09, z - 0.13, z + 0.13, rail, 0.06);
  }
  // Left: a street of houses to the hill. Right: only the land side has them, the other side is the beach.
  kitOf(k, about(0, 0, 0), 4021).row([TUNNEL.z + 25, TUNNEL.left + 8, -70, 30, 22, 38, 0.08]);
  kitOf(k, about(Math.PI, 0, 0), 4027).row([-(TUNNEL.z - 25), 70, -(TUNNEL.left + 8), 30, 22, 38, 0.08]);
  kitOf(k, about(0, 0, 0), 4031).row([TUNNEL.z + 25, 74, TUNNEL.right - 4, 24, 20, 32, 0.08]);
  for (const [turn, far] of [[-Math.PI / 2, -TUNNEL.left], [Math.PI / 2, TUNNEL.right]] as const) {
    const { add, seen, box, flat, row } = kitOf(k, about(turn, 0, TUNNEL.z), turn < 0 ? 5003 : 5011), [stone, dark, lamp] = [col("#cfc3ae"), col("#20262e"), col("#ffd9a0")];
    // The mouth: a stone front, a round arch, dark inside.
    box(-26, -9.5, 0, 25, far, far + 3, stone, 0.1);
    box(9.5, 26, 0, 25, far, far + 3, stone, 0.1);
    box(-9.5, 9.5, 20.5, 25, far, far + 3, stone, 0.1);
    box(-27.5, 27.5, 25, 27, far - 0.8, far + 3, stone, 0.1, 0.9);
    // (Courses of stone, a darker foot: not one blank sheet.)
    for (const [a, b] of [[-26, -9.5], [9.5, 26]] as const) {
      for (const y of [4, 9.4, 14.8, 20.2]) box(a - 0.2, b + 0.2, y, y + 0.55, far - 0.35, far + 3.2, stone, 0.1, 0.72);
      box(a - 0.5, b + 0.5, 0, 2.6, far - 0.7, far + 3.4, stone, 0.1, 0.6);
    }
    flat(-9.5, 9.5, 0, 20.5, far + 2.6, dark, { dayGlow: new THREE.Color(0.02, 0.025, 0.035), glow: new THREE.Color(0.004, 0.006, 0.012) });
    // (Its head rounded in steps, so it is a mouth and not a black box.)
    for (const s of [-1, 1])
      for (const [wide, y] of [[1.3, 14], [2.6, 17], [4.8, 19]] as const) box(Math.min(s * 9.5, s * (9.5 - wide)), Math.max(s * 9.5, s * (9.5 - wide)), y, 20.5, far + 0.4, far + 2.5, stone, 0.1, 0.82);
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 8), lamp, at(s * 12.5, 17, far - 1), { dayGlow: seen(lamp, 0.1).dayGlow, glow: new THREE.Color(2.2, 1.35, 0.55) });
    // The hill over it: soft at its edge, lit from the sun's side, a lane winding up, trees, a few houses, a paler one behind. (The tram drives into the hill itself: whatever of it is past
    // the mouth is under the ground.) In a frame that looks back at the street: z toward it, x to the land's side at the right end.
    const back = about(turn + Math.PI, 0, TUNNEL.z), t = farTown(k, turn < 0 ? 6101 : 6107, back), side = turn < 0 ? -1 : 1;
    const main = t.hill(0, -(far + 80), 98, 56, 80, "#6fa06f", 0.1), land = t.hill(side * 74, -(far + 100), 92, 47, 80, "#649566", 0.14);
    if (turn < 0) t.hill(78, -(far + 104), 96, 50, 80, "#699a69", 0.16);
    t.hill(side * 10, -(far + 250), 150, 92, 110, "#6b9a80", 0.42, 5);
    t.hill(side * 250, -(far + 330), 240, 104, 120, "#6b9a80", 0.56, 5);
    const up = (x: number, z: number) => Math.max(main(x, z), land(x, z));
    // The lane: three bends, laid on the slope.
    {
      const [p, ix]: [number[], number[]] = [[], []], steps = 42;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, x = -side * (44 + 30 * Math.sin(u * 8.4 + 0.5) * (1 - u * 0.55)), z = -(far + 24 + u * 58);
        for (const d of [-1.7, 1.7]) p.push(x, up(x, z + d) + 1.7, z + d);
        if (i < steps) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)), g.setIndex(ix), g.computeVertexNormals();
      t.put(g, col("#e3d3ad"), new THREE.Matrix4(), 0.1);
    }
    // Either side of the tunnel's mouth a house of the lane, built against its stone, with a hedge and a bush before it: whoever waits for the tram looks at a street's end, not at two slabs.
    for (const [s, x, w, h, c, size] of [[-side, side > 0 ? -30 : 11, 19, 34, "#d98a6c", 0], [side, side > 0 ? 11 : -30, 19, 30, "#ead2ae", 1]] as const) {
      t.house(x, -(far - 1.2), w, h, col(c), 0.05, size, true);
      t.box(x + 0.5, x + w - 6.5, 0, 2.4, -(far - 6.2), -(far - 4), col("#4f8a5c"), 0.05);
      t.tree(x + (s < 0 ? 2.6 : w - 2.6), -(far - 7.5), -0.4, 2.7, 0.05, "#5c9661", 1);
    }
    // Houses with roofs one sees, each with a wall round its terrace.
    for (const [x, z, w, wall, roof] of [[-58, 46, 14, "#f0dcc0", "#b9654a"], [-26, 50, 13, "#e9b79c", "#8f5a48"], [-44, 74, 15, "#f3e8d2", "#a8604a"]] as const) {
      const [hx, hz] = [side * x, -(far + z)], y = up(hx, hz + 5) - 1.5, h = 9;
      t.box(hx - w / 2 - 3, hx + w / 2 + 3, y - 6, y + 0.8, hz - 6, hz + 8, col("#d8ccb4"), 0.1);
      t.box(hx - w / 2, hx + w / 2, y, y + h, hz - 6, hz + 4, col(wall), 0.08);
      t.put(new THREE.CylinderGeometry(0.02, 1, 1, 4, 1).rotateY(Math.PI / 4).scale((w + 3) / Math.SQRT2, 5, 13 / Math.SQRT2), col(roof), at(hx, y + h + 2.5, hz - 1), 0.08);
      for (let i = 0; i < 3; i++) t.flat(hx + ((i - 1) * w) / 3.2 - 1.2, hx + ((i - 1) * w) / 3.2 + 1.2, y + 3, y + 6.6, hz + 4.15, col("#3d5872"), 0.08, { glow: i === 1 ? new THREE.Color(1.5, 0.95, 0.42) : new THREE.Color(0.5, 0.33, 0.16) });
    }
    for (let i = 0; i < 20; i++) {
      const [x, z] = [side * (-78 + 132 * ((i * 0.618) % 1)), -(far + 10 + 62 * t.rnd())], y = up(x, z);
      // (Not before a house.)
      if (y > 7 && ![[-58, 46], [-26, 50], [-44, 74]].some(([a, b]) => Math.abs(side * a! - x) < 10 && -z - far < b! + 2 && -z - far > b! - 26)) t.tree(x, z, y - 0.6, 2.6 + 2.4 * t.rnd(), 0.1, ["#4f8a5c", "#5c9661", "#457a55"][i % 3]!, i % 3 ? 1 : 0);
    }
    // Trees along the top of the hill: its edge is broken, no smooth green dome.
    for (let i = 0; i < 13; i++) {
      const [x, z] = [-78 + i * 13 + 5 * t.rnd(), -(far + 80 - 14 * t.rnd())], y = up(x, z);
      if (y > 20) t.tree(x, z, y - 1.2, 3.4 + 3.2 * t.rnd(), 0.14, ["#4f8a5c", "#457a55", "#5c9661"][i % 3]!, 0);
    }
    if (turn < 0) row([far + 170, -260, 260, 56, 60, 108, 0.45]);
  }
}
