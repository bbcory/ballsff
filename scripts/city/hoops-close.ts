/**
 * City · what closes the horizon where Hoops Street and Gym Street start: past z 40 there was road and bare sky. The houses go on
 * along both pavements and one stands across the far end, behind where anyone walks or the camera stands. No solids: nobody gets there.
 * Feet. `right`: how far right of the middle the street's right-hand fronts stand (30 on Hoops, 26 on Gym).
 */
import { col } from "@/components/park/courts/kit";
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
  if (right > 28) return hoopsBack(k, house);
  house([right, 0, END], [-24, 0, END], 1, L.brickPlain, L.brickBay, true);
  // On the far wall's bare brick: a roll-up garage door with a poster each side (both already on the street's sheets).
  const mid = (right - 24) / 2;
  const front = END - 0.15;
  G.wall([mid + 7, 0.5, front], [mid - 7, 0.5, front], 9.5, M.shutter, { cell: 4 });
  for (const [dx, i] of [[11.5, right > 28 ? 1 : 4], [-11.5, right > 28 ? 2 : 5]] as const) F.wall([mid + dx + 1.9, 3, front], [mid + dx - 1.9, 3, front], 5.6, L.posters[i]!, { cell: 9 });
  for (const [x, z, h] of [[-33, END + 9, 34], [4, END + 12, 38], [right + 8, END + 8, 31]] as const) palm(x, z, h, [1.5, -1], false);
}

/**
 * Behind the start of Hoops Street, where one looks back to: three houses of different heights and colours instead of one bare wall, set forward and
 * back, with cloth over their doors, lamps by them, a stair up the middle one, trees, and a basket somebody hung over the garage.
 */
function hoopsBack(k: ReturnType<typeof tools>, house: (a: V3, b: V3, floors: number, plain: Tex, bays: Tex2, real: boolean) => void): void {
  const { F, G, M, L, slab, bar, tube, ball, awning, palm, halos, paleBulb, hoop } = k;
  const [stone, iron] = [col("#d9cdb8"), col("#23302f")];
  // (Left to right as one faces them: from +x to -x.)
  house([30, 0, 73], [12, 0, 73], 2, L.coralPlain, L.coralBay, false);
  house([12, 0, 77], [-7, 0, 77], 1, L.brickPlain, L.brickBay, true);
  house([-7, 0, 74], [-24, 0, 74], 3, L.creamBay[0]!, L.creamBay, false);
  F.wall([12, 0.5, 77], [12, 0.5, 73], 24, L.coralPlain, { cell: 6 });
  F.wall([-7, 0.5, 74], [-7, 0.5, 77], 24, L.creamBay[0]!, { cell: 6 });
  G.wall([9.5, 0.5, 76.8], [-4.5, 0.5, 76.8], 9.5, M.shutter, { cell: 4 });
  slab(-5.2, 10.2, 10, 10.7, 75.6, 77, stone);
  hoop(2.5, 74.8, -1);
  awning([29, 12, 73], [14, 12, 73], [0, 0, -5], 2.6, L.awnTeal);
  awning([-8.5, 12, 74], [-22.5, 12, 74], [0, 0, -5], 2.6, L.awnTeal);
  for (const [x, z, warm] of [[21.5, 72.9, 1], [-15.5, 73.9, 0]] as const) {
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
  for (const y of [24, 34.5]) {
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
  for (const [x, z] of [[27.5, 67], [-21.5, 67]] as const) {
    tube(x, z, 0.5, 2.4, 1.5, 1.7, col("#c7674a"));
    ball(x, 4.4, z, 2.3, col("#3f8a4a"), {}, 1);
    ball(x + 0.9, 6, z + 0.4, 1.6, col("#5aa650"), {}, 1);
  }
  for (const [x, z, h] of [[-33, END + 9, 44], [3, END + 12, 38], [38, END + 8, 42]] as const) palm(x, z, h, [1.5, -1], false);
}
