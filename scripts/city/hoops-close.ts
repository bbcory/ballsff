/**
 * City · what closes the horizon where Hoops Street and Gym Street start: past z 40 there was road and bare sky. The houses go on
 * along both pavements and one stands across the far end, behind where anyone walks or the camera stands. No solids: nobody gets there.
 * Feet. `right`: how far right of the middle the street's right-hand fronts stand (30 on Hoops, 26 on Gym).
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { boards } from "./gym-front";
import { c3, type tools } from "./hoops-tools";

type V3 = [number, number, number];
type Kit = ReturnType<typeof tools>;
type Tex = Kit["L"]["brickPlain"];
type Tex2 = Kit["L"]["brickBay"];
const END = 77;

export function closeStart(k: ReturnType<typeof tools>, right: number): void {
  const { F, G, M, U, L, flats, ledge, palm } = k;
  const stone = col("#d9cdb8");
  const brick = col("#fff2ee").multiplyScalar(1.15);
  /** `a` to `b`: left to right as you face it. */
  const house = (a: V3, b: V3, floors: number, plain: typeof L.brickPlain, bays: typeof L.brickBay, real: boolean) => {
    F.wall([a[0], 0.5, a[2]], [b[0], 0.5, b[2]], 13, plain, { cell: 6 });
    flats(a, b, 13.5, floors, 10.5, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 11)), bays, 0.45, 6);
    ledge(a, b, 13.1, 13.7, 0, 0.6, stone);
    ledge(a, b, 13.5 + floors * 10.5, 14.9 + floors * 10.5, 0, 0.9, stone);
    if (!real) return;
    // A finger in front, in the kit's brick.
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const n = Math.hypot(dx, dz);
    const [ox, oz] = [(-dz / n) * 0.06, (dx / n) * 0.06];
    U.wall([a[0] + ox, 0.5, a[2] + oz], [b[0] + ox, 0.5, b[2] + oz], 12.6, "brick", brick, { cell: 4, foot: 0.5 });
  };
  house([-24, 0, END], [-24, 0, 40], 2, L.brickPlain, L.brickBay, true);
  house([right, 0, 40], [right, 0, END], 2, L.coralPlain, L.coralBay, false);
  hoopsBack(k, house, right);
}

/**
 * Behind the start of Hoops Street, where one looks back to: two houses of different heights and colours, cloth over their doors, lamps by them, a
 * stair up one, trees; and between them the way one came, open (`goesOn`).
 */
function hoopsBack(k: ReturnType<typeof tools>, house: (a: V3, b: V3, floors: number, plain: Tex, bays: Tex2, real: boolean) => void, right: number): void {
  const gym = right < 28;
  const { F, L, slab, bar, tube, ball, awning, palm, halos, paleBulb } = k;
  const [stone, iron] = [col("#d9cdb8"), col("#23302f")];
  // (Left to right as one faces them: from +x to -x.)
  if (gym) house([right, 0, 73], [12, 0, 73], 3, L.creamBay[0]!, L.creamBay, false);
  else house([right, 0, 73], [12, 0, 73], 2, L.coralPlain, L.coralBay, false);
  if (gym) house([-7, 0, 74], [-24, 0, 74], 2, L.coralPlain, L.coralBay, false);
  else house([-7, 0, 74], [-24, 0, 74], 3, L.creamBay[0]!, L.creamBay, false);
  F.wall([12, 0.5, 78], [12, 0.5, 73], 24, gym ? L.creamBay[0]! : L.coralPlain, { cell: 6 });
  F.wall([-7, 0.5, 74], [-7, 0.5, 78], 24, gym ? L.coralPlain : L.creamBay[0]!, { cell: 6 });
  goesOn(k, house, gym);
  awning([right - 1, 12, 73], [gym ? 13 : 14, 12, 73], [0, 0, -5], 2.6, L.awnTeal);
  awning([-8.5, 12, 74], [-22.5, 12, 74], [0, 0, -5], 2.6, L.awnTeal);
  for (const [x, z, warm] of [[gym ? 19.2 : 21.5, 72.9, 1], [-15.5, 73.9, 0]] as const) {
    // A door between two windows, light behind them.
    slab(x - 1.8, x + 1.8, 0.5, 8.4, z - 0.25, z, iron);
    slab(x - 1.4, x + 1.4, 3.2, 7.8, z - 0.32, z - 0.2, col("#8fb7c4"), { glow: c3(3.4, 2.3, 1.1), dayGlow: c3(0.34, 0.5, 0.56) });
    for (const s of [-1, 1]) {
      slab(x + s * 2.6, x + s * 6.4, 2, 8.6, z - 0.2, z, stone);
      slab(x + s * 2.9, x + s * 6.1, 2.4, 8.2, z - 0.28, z - 0.18, col("#7fa9b8"), { glow: warm ? c3(3.2, 2.1, 0.95) : c3(2.6, 2.1, 1.4), dayGlow: c3(0.3, 0.46, 0.53) });
      slab(x + s * 2.5, x + s * 6.5, 1.5, 2, z - 0.9, z, stone);
      for (let i = 0; i < 3; i++) ball(x + s * (3.3 + i * 1.2), 2.35, z - 0.5, 0.5, col(i === 1 ? "#e8735a" : "#3f8a4a"), {}, 0);
    }
  }
  // Iron stairs up the tall one, a landing at each floor.
  for (const y of gym ? [24] : [24, 34.5]) {
    slab(-21, -11, y - 0.25, y, 70.6, 74, iron);
    for (const h of [1.4, 2.8]) bar([-21, y + h, 70.6], [-11, y + h, 70.6], 0.07, iron);
    for (let x = -21; x <= -11; x += 2.5) slab(x - 0.05, x + 0.05, y, y + 2.8, 70.55, 70.65, iron);
    bar([-12, y - 0.2, 71.6], [-19, y - 10.4, 71.6], 0.14, iron);
    bar([-12, y - 0.2, 72.8], [-19, y - 10.4, 72.8], 0.14, iron);
  }
  for (const x of [11.2, -6.2]) {
    bar([x, 9.6, 73.4], [x, 10.6, 71.6], 0.1, iron);
    ball(x, 9.9, 71.4, 0.5, paleBulb, { glow: c3(6, 4.2, 2), dayGlow: paleBulb }, 1);
    halos.push({ at: [x, 9.9, 71.2], size: 13, kind: 0, c: c3(0.62, 0.4, 0.17) });
  }
  for (const [x, z] of [[right - 2.5, 67], [-21.5, 67]] as const) {
    tube(x, z, 0.5, 2.4, 1.5, 1.7, col("#c7674a"));
    ball(x, 4.4, z, 2.3, col("#3f8a4a"), {}, 1);
    ball(x + 0.9, 6, z + 0.4, 1.6, col("#5aa650"), {}, 1);
  }
  for (const [x, z, h] of [[-33, END + 9, 44], [3, END + 12, 38], [38, END + 8, 42]] as const) palm(x, z, h, [1.5, -1], false);
}

/**
 * The way back, between those two houses: a gate that says which street is next, the road going on under it between more houses, and at its end what one
 * knows that street by. Coral Street: palms, the sea, the towers. Hoops Street (from Gym Street): the arena's roof. (It was a garage door: one ran at a wall.)
 */
function goesOn(k: ReturnType<typeof tools>, house: (a: V3, b: V3, floors: number, plain: Tex, bays: Tex2, real: boolean) => void, gym: boolean): void {
  const { L, T, slab, bar, ball, palm, post, halos, paleBulb } = k, [mid, z] = [2.5, 72.4];
  const [coral, cream, teal, iron] = [col("#e8633a"), col("#f3e6cc"), col("#1f8f95"), col("#23302f")];
  // The gate.
  for (const s of [-1, 1]) {
    const x = mid + s * 8;
    slab(x - 1.1, x + 1.1, 0.3, 15, z - 1.1, z + 1.1, coral, { dayGlow: c3(0.8, 0.3, 0.17), glow: c3(0.34, 0.12, 0.06) });
    slab(x - 1.4, x + 1.4, 0.3, 2.2, z - 1.4, z + 1.4, cream, { dayGlow: c3(0.72, 0.68, 0.58) });
    for (const y of [5.4, 8.6, 11.8]) slab(x - 1.16, x + 1.16, y, y + 0.35, z - 1.16, z + 1.16, cream, { dayGlow: c3(0.8, 0.76, 0.66) });
    ball(x, 10.2, z - 1.7, 0.42, paleBulb, { glow: c3(6, 4.2, 2), dayGlow: paleBulb }, 1);
    halos.push({ at: [x, 10.2, z - 2], size: 11, kind: 0, c: c3(0.55, 0.36, 0.15) });
  }
  slab(mid - 10, mid + 10, 15, 15.9, z - 1.4, z + 1.4, cream, { dayGlow: c3(0.86, 0.82, 0.71) });
  slab(mid - 10.4, mid + 10.4, 15.9, 17, z - 1.7, z + 1.7, coral, { dayGlow: c3(0.88, 0.34, 0.18), glow: c3(0.4, 0.14, 0.07) });
  slab(mid - 6.9, mid + 6.9, 11.3, 15, z - 0.3, z + 0.3, teal, { dayGlow: teal.clone().multiplyScalar(0.95), glow: c3(0.05, 0.26, 0.28) });
  boards(k, gym ? "HOOPS ST" : "CORAL ST", mid, 12.2, z - 0.45, 1.75, cream, c3(4.4, 3.4, 1.9), c3(1.15, 1.05, 0.86), Math.PI);
  // The road under it, its pavements, the houses along it, a lamp, a line of lights.
  slab(-5, 10, -0.3, -0.02, z + 2, z + 120, col("#6b615c"));
  slab(mid - 0.25, mid + 0.25, -0.02, 0.03, z + 6, z + 110, col("#e2dac8"));
  slab(-8, -5, -0.3, 0.45, z + 5, z + 120, col("#c4baa8"));
  slab(10, 13, -0.3, 0.45, z + 5, z + 120, col("#c4baa8"));
  const [a, b] = gym ? [L.brickPlain, L.brickBay] : [L.coralPlain, L.coralBay], [c, d] = gym ? [L.coralPlain, L.coralBay] : [L.brickPlain, L.brickBay];
  house([-8, 0, 124], [-8, 0, 78], 1, a, b, false);
  house([13, 0, 78], [13, 0, 124], 2, c, d, false);
  post(-6.4, z + 24, 1);
  for (const [x, zz, h, lean] of [[-5.6, 42, 17, 1.2], [10.6, 58, 21, -1.2]] as const) palm(x, z + zz, h, [lean, -1], false);
  bar([-8, 17, z + 34], [13, 16, z + 34], 0.05, iron);
  for (let i = 0; i < 6; i++) {
    ball(-6 + i * 3.4, 16.4 - Math.sin((Math.PI * (i + 0.5)) / 6) * 0.5, z + 34, 0.2, paleBulb, { glow: c3(6, 4.2, 2), dayGlow: paleBulb }, 0);
  }
  if (gym) {
    // The arena, from its side: walls with the light on, the big round roof over them.
    const far = z + 330;
    slab(mid - 74, mid + 74, 0, 34, far, far + 40, cream, { dayGlow: c3(0.78, 0.76, 0.72), glow: c3(0.75, 0.5, 0.22) });
    for (let i = 0; i < 11; i++) slab(mid - 68 + i * 13, mid - 62 + i * 13, 6, 26, far - 1, far, teal, { dayGlow: c3(0.3, 0.58, 0.64), glow: c3(1.8, 1.25, 0.55) });
    const roof = new THREE.SphereGeometry(1, 24, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    T.add(roof, coral, new THREE.Matrix4().makeTranslation(mid, 34, far + 30).multiply(new THREE.Matrix4().makeScale(84, 40, 60)), { dayGlow: c3(0.9, 0.5, 0.27), glow: c3(0.62, 0.27, 0.1) });
    slab(mid - 85, mid + 85, 32, 37, far - 3, far + 40, cream, { dayGlow: c3(0.9, 0.86, 0.76), glow: c3(1.5, 1, 0.45) });
    slab(-120, 124, -0.4, 0, z + 120, far + 40, col("#a9a08f"));
    return;
  }
  // Sand, the sea, the towers across it.
  slab(-120, 124, -0.4, 0.05, z + 120, z + 170, col("#e8d3a2"));
  slab(-700, 700, -0.4, 0.2, z + 170, z + 900, col("#2f8fa8"), { dayGlow: c3(0.1, 0.42, 0.56), glow: c3(0.012, 0.03, 0.05) });
  for (const [x, w, h] of [[-46, 26, 120], [-16, 22, 190], [10, 28, 150], [40, 24, 226], [70, 30, 110]] as const) {
    slab(x, x + w, 0, h, z + 900, z + 930, col("#5b86b4"), { dayGlow: c3(0.33, 0.54, 0.76), glow: c3(0.03, 0.045, 0.09) });
    for (let i = 0; i < 9; i++) if ((i * 7 + w) % 4) slab(x + 3 + ((i * 11) % (w - 8)), x + 6 + ((i * 11) % (w - 8)), 14 + (i * (h - 24)) / 9, 18 + (i * (h - 24)) / 9, z + 899, z + 900, cream, { dayGlow: c3(0.42, 0.62, 0.82), glow: c3(2.2, 1.7, 0.9) });
  }
}
